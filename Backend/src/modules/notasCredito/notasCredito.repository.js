/**
 * @file notasCredito.repository.js
 * @description Repositorio ultra-transaccional para Notas de Crédito.
 * Controla el algoritmo duro de Devoluciones (cruce factura orig. vs devoluciones pre-hechas),
 * control estricto de Periodos Financieros Cerrados y generación automática de saldos a favor (wallet cliente).
 */

const db = require("../../config/database");
const { ConflictError, NotFoundError } = require("../../utils/AppError");
const { ensureFacturaPeriodoAbiertoById, ensureNotaCreditoPeriodoAbiertoById } = require("../cierre/cierre.repository");

/**
 * Sanejamiento para flotantes. Fija el monto comercial a dos decimales y evita desbordamientos algoritmicos.
 * @param {number|string} value - Monto parcial.
 * @returns {number} Monto estandarizado monetario.
 */
function roundMoney(value) {
  return Math.round((Number(value || 0) + Number.EPSILON) * 100) / 100;
}

/**
 * Traduce el código corto en un glosario inteligible contable.
 */
function motivoLabel(motivo) {
  return (
    {
      DEVOLUCION: "Devolución de mercancía",
      ANULACION_ERROR: "Anulación por error",
      DESCUENTO_CONCEDIDO: "Descuento concedido",
    }[motivo] || motivo
  );
}

/**
 * (PRIVADO) Lectura pesada con LOCK `FOR UPDATE`. Evita que dos notas de crédito se hagan simultánemente sobre la misma factura.
 */
async function findFacturaForCredit(connection, facturaId) {
  const [rows] = await connection.execute(
    `SELECT f.*, c.id AS cliente_id, c.nombre AS cliente_nombre, c.email AS cliente_email, c.telefono AS cliente_telefono
     FROM factura f
     JOIN cliente c ON c.id = f.cliente_id
     WHERE f.id = ?
     FOR UPDATE`,
    [facturaId],
  );
  return rows[0] || null;
}

/** Extrae superficie inicial vía número de impreso */
async function findFacturaByNumero(numero) {
  const [rows] = await db.pool.execute(
    `SELECT f.id, f.numero, f.fecha_emision, f.total, f.estado, f.es_pos, f.tiene_nota_credito,
            c.nombre AS cliente_nombre, c.numero_documento AS cliente_documento
     FROM factura f
     JOIN cliente c ON c.id = f.cliente_id
     WHERE f.numero = ?
     LIMIT 1`,
    [numero],
  );
  return rows[0] || null;
}

/** Localiza y empaqueta metadatos de los ítems orígen a devolver. */
async function findFacturaDetallesForCredit(facturaId) {
  const [rows] = await db.pool.execute(
    `SELECT df.id, df.factura_id, df.producto_id, df.almacen_id, df.cantidad, df.precio_unitario, df.impuesto_porcentaje, df.total_linea,
            p.nombre AS producto_nombre, p.sku AS producto_sku, a.nombre AS almacen_nombre
     FROM detalle_factura df
     JOIN producto p ON p.id = df.producto_id
     JOIN almacen a ON a.id = df.almacen_id
     WHERE df.factura_id = ?
     ORDER BY df.id ASC`,
    [facturaId],
  );
  return rows;
}

/**
 * (PRIVADO) Mapea lo que ya ha sido retornado anteriormente sobre la factura en curso.
 * Garantiza la imposibilidad de devolución superior al 100% histórico.
 */
async function getReturnedMap(connection, facturaId) {
  const [rows] = await connection.execute(
    `SELECT dnc.producto_id, dnc.almacen_id, SUM(dnc.cantidad) AS cantidad_devuelta
     FROM detalle_nota_credito dnc
     JOIN nota_credito nc ON nc.id = dnc.nota_credito_id
     WHERE nc.factura_id = ? AND nc.estado = 'ACTIVA'
     GROUP BY dnc.producto_id, dnc.almacen_id`,
    [facturaId],
  );

  const map = new Map();
  rows.forEach((row) => {
    map.set(`${row.producto_id}-${row.almacen_id}`, Number(row.cantidad_devuelta || 0));
  });
  return map;
}

/** (PRIVADO) Obtención instantánea del libro mayor de caja afectando una factura. */
async function getFacturaBalance(connection, facturaId) {
  const [rows] = await connection.execute(
    `SELECT
       COALESCE((SELECT SUM(p.monto) FROM pago p WHERE p.factura_id = ? AND p.estado = 'ACTIVO'), 0) AS total_pagado,
       COALESCE((SELECT SUM(nc.total) FROM nota_credito nc WHERE nc.factura_id = ? AND nc.estado = 'ACTIVA'), 0) AS total_notas`,
    [facturaId, facturaId],
  );
  return rows[0] || { total_pagado: 0, total_notas: 0 };
}

/**
 * Mecanismo Atómico Superior: Crea una nota de crédito e indexa las varianzas sobre:
 * - Movimientos de Inventario (KARDEX IN).
 * - Restablecimiento de stock físico.
 * - Validación Cierres Contables.
 * - Generación automática de Billetera Virtual (Saldo Favor) si la factura estaba Pagada.
 * - Auto-resolución de estado financiero (Cambia a Pagada si la NC cruza deudas muertas).
 * @param {Object} data - Contexto procesal de devolución.
 * @returns {Promise<Object>} Resumen del evento.
 */
async function createNotaCredito(data) {
  const connection = await db.getConnection();

  try {
    await connection.beginTransaction();
    await ensureFacturaPeriodoAbiertoById(data.factura_id, connection);

    const factura = await findFacturaForCredit(connection, data.factura_id);
    if (!factura) throw new NotFoundError("Factura no encontrada en Base de Datos.");
    if (factura.estado === "ANULADA")
      throw new ConflictError("Inversión negada: Facturas ya anuladas no admiten notas de crédito superpuestas.");

    const detallesFactura = await findFacturaDetallesForCredit(data.factura_id);
    if (!detallesFactura.length)
      throw new ConflictError("Desajuste operacional: La transacción referida carece de detalles facturables.");

    const returnedMap = await getReturnedMap(connection, data.factura_id);
    const invoiceMap = new Map();
    detallesFactura.forEach((detail) => {
      invoiceMap.set(`${detail.producto_id}-${detail.almacen_id}`, detail);
    });

    let subtotal = 0;
    let impuestoTotal = 0;
    const detailRows = [];

    // Algoritmo de acoplamiento de devolución por fila
    for (const detalle of data.detalles) {
      const key = `${detalle.producto_id}-${detalle.almacen_id}`;
      const source = invoiceMap.get(key);
      if (!source) {
        throw new ConflictError(`Incongruencia: El ítem ${detalle.producto_id} jamás se vendió en tal documento matriz.`);
      }

      const qtySold = Number(source.cantidad || 0);
      const qtyReturned = Number(returnedMap.get(key) || 0);
      const qtyRequested = Number(detalle.cantidad || 0);
      const qtyAvailable = qtySold - qtyReturned;

      if (qtyRequested <= 0) {
        throw new ConflictError("Reglamentación estricta de devolución en métrica positiva ignorada.");
      }
      if (qtyRequested > qtyAvailable) {
        throw new ConflictError(`Bloqueo Anti-fraude: Intento de devolver ${qtyRequested} siendo límite ${qtyAvailable} para el SKU ${source.producto_nombre}`);
      }

      const lineSubtotal = roundMoney(qtyRequested * Number(source.precio_unitario || 0));
      const lineTax = roundMoney(lineSubtotal * (Number(source.impuesto_porcentaje || 0) / 100));
      const lineTotal = roundMoney(lineSubtotal + lineTax);

      subtotal += lineSubtotal;
      impuestoTotal += lineTax;

      detailRows.push({
        producto_id: source.producto_id,
        almacen_id: source.almacen_id,
        cantidad: qtyRequested,
        precio_unitario: Number(source.precio_unitario || 0),
        impuesto_porcentaje: Number(source.impuesto_porcentaje || 0),
        total_linea: lineTotal,
        producto_nombre: source.producto_nombre,
      });
    }

    subtotal = roundMoney(subtotal);
    impuestoTotal = roundMoney(impuestoTotal);
    const total = roundMoney(subtotal + impuestoTotal);

    // Persistir el Cabezote Legal.
    const [notaResult] = await connection.execute(
      `INSERT INTO nota_credito (factura_id, usuario_id, motivo, monto, total, estado, fecha)
       VALUES (?, ?, ?, ?, ?, 'ACTIVA', NOW())`,
      [data.factura_id, data.usuario_id, motivoLabel(data.motivo), total, total],
    );

    const notaCreditoId = notaResult.insertId;

    // Procesar afectaciones secundarias al catálogo lógico en BD.
    for (const detalle of detailRows) {
      await connection.execute(
        `INSERT INTO detalle_nota_credito (nota_credito_id, producto_id, almacen_id, cantidad, precio_unitario, impuesto_porcentaje, total_linea, creado_en)
         VALUES (?, ?, ?, ?, ?, ?, ?, NOW())`,
        [notaCreditoId, detalle.producto_id, detalle.almacen_id, detalle.cantidad, detalle.precio_unitario, detalle.impuesto_porcentaje, detalle.total_linea],
      );

      // Regresar físicamente los artículos al almacenamiento de bodega.
      await connection.execute(
        `INSERT INTO producto_stock (producto_id, almacen_id, cantidad)
         VALUES (?, ?, ?)
         ON DUPLICATE KEY UPDATE cantidad = cantidad + VALUES(cantidad)`,
        [detalle.producto_id, detalle.almacen_id, detalle.cantidad],
      );

      // Trazo logístico KARDEX.
      await connection.execute(
        `INSERT INTO movimiento_inventario (producto_id, almacen_id, usuario_id, tipo, tipo_movimiento, cantidad, motivo, referencia)
         VALUES (?, ?, ?, 'ENTRADA', 'NOTA_CREDITO', ?, ?, ?)`,
        [detalle.producto_id, detalle.almacen_id, data.usuario_id, detalle.cantidad, `DEVOLUCION ${factura.numero}`, `NC-${notaCreditoId}`],
      );
    }

    // Cálculos de Tesorería General (Saldos a favor o deducciones de deuda).
    const balance = await getFacturaBalance(connection, data.factura_id);
    const totalPagado = roundMoney(balance.total_pagado);
    const totalNotasPrevias = roundMoney(balance.total_notas);
    const saldoPrevio = roundMoney(factura.total - totalPagado - totalNotasPrevias);
    const saldoNuevo = roundMoney(factura.total - totalPagado - (totalNotasPrevias + total));

    let nuevoEstadoFactura = factura.estado;
    let saldoFavor = 0;

    if (factura.estado === "PAGADA") {
      saldoFavor = total;
      // Generación automática del crédito contable para el consumidor (Billetera Dinámica).
      await connection.execute(
        `INSERT INTO cliente_saldo_favor (cliente_id, factura_id, nota_credito_id, monto, saldo_disponible, estado)
         VALUES (?, ?, ?, ?, ?, 'ACTIVO')`,
        [factura.cliente_id, factura.id, notaCreditoId, total, total],
      );
    } else if (saldoNuevo <= 0) {
      nuevoEstadoFactura = "PAGADA"; // Pago enlazado cruzado a 0.
    } else if (factura.estado === "BORRADOR") {
      nuevoEstadoFactura = "CONFIRMADA";
    }

    await connection.execute("UPDATE factura SET estado = ?, tiene_nota_credito = 1 WHERE id = ?", [
      nuevoEstadoFactura,
      data.factura_id,
    ]);

    await connection.commit();

    return {
      nota_credito_id: notaCreditoId,
      factura_id: factura.id,
      factura_numero: factura.numero,
      cliente_id: factura.cliente_id,
      cliente_nombre: factura.cliente_nombre,
      subtotal,
      impuesto_total: impuestoTotal,
      total,
      saldo_anterior: saldoPrevio,
      saldo_nuevo: saldoNuevo,
      saldo_a_favor: saldoFavor,
      estado_factura: nuevoEstadoFactura,
      motivo: motivoLabel(data.motivo),
      detalles: detailRows,
    };
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

/** Consolidación total listada de eventos */
async function findAll() {
  const [rows] = await db.pool.execute(
    `SELECT nc.*, f.numero AS factura_numero, f.estado AS factura_estado, c.nombre AS cliente_nombre, u.nombre AS usuario_nombre
     FROM nota_credito nc
     JOIN factura f ON f.id = nc.factura_id
     JOIN cliente c ON c.id = f.cliente_id
     JOIN usuario u ON u.id = nc.usuario_id
     ORDER BY nc.fecha DESC, nc.id DESC`,
  );
  return rows;
}

/** Retorno de métricas puntuales de una NC determinada buscando su saldo virtual remanente */
async function findById(id) {
  const [rows] = await db.pool.execute(
    `SELECT nc.*, f.numero AS factura_numero, f.estado AS factura_estado, c.nombre AS cliente_nombre, c.numero_documento AS cliente_documento,
            u.nombre AS usuario_nombre
     FROM nota_credito nc
     JOIN factura f ON f.id = nc.factura_id
     JOIN cliente c ON c.id = f.cliente_id
     JOIN usuario u ON u.id = nc.usuario_id
     WHERE nc.id = ?`,
    [id],
  );
  if (!rows.length) return null;

  const [detalles] = await db.pool.execute(
    `SELECT dnc.*, p.nombre AS producto_nombre, p.sku AS producto_sku, a.nombre AS almacen_nombre
     FROM detalle_nota_credito dnc
     JOIN producto p ON p.id = dnc.producto_id
     JOIN almacen a ON a.id = dnc.almacen_id
     WHERE dnc.nota_credito_id = ?`,
    [id],
  );

  const [saldoRows] = await db.pool.execute(
    `SELECT id, monto, saldo_disponible, estado, creado_en
     FROM cliente_saldo_favor
     WHERE nota_credito_id = ?
     ORDER BY creado_en DESC, id DESC
     LIMIT 1`,
    [id],
  );

  return {
    ...rows[0],
    detalles,
    saldo_favor: saldoRows[0]
      ? {
        ...saldoRows[0],
        monto: Number(saldoRows[0].monto || 0),
        saldo_disponible: Number(saldoRows[0].saldo_disponible || 0),
      }
      : null,
  };
}

/** Rastreo segmentado según su documento comercial genitor */
async function findByFacturaId(facturaId) {
  const [rows] = await db.pool.execute(
    `SELECT nc.*, u.nombre AS usuario_nombre
     FROM nota_credito nc
     JOIN usuario u ON u.id = nc.usuario_id
     WHERE nc.factura_id = ?
     ORDER BY nc.fecha DESC, nc.id DESC`,
    [facturaId],
  );

  const [devoluciones] = await db.pool.execute(
    `SELECT dnc.producto_id, dnc.almacen_id, SUM(dnc.cantidad) AS cantidad_devuelta
     FROM detalle_nota_credito dnc
     JOIN nota_credito nc ON nc.id = dnc.nota_credito_id
     WHERE nc.factura_id = ? AND nc.estado = 'ACTIVA'
     GROUP BY dnc.producto_id, dnc.almacen_id`,
    [facturaId],
  );

  return { notas: rows, devoluciones };
}

/** Cambio de perfil transaccional sobre periodo válido. */
async function anular(id) {
  await ensureNotaCreditoPeriodoAbiertoById(id);
  const [result] = await db.pool.execute("UPDATE nota_credito SET estado = 'ANULADA' WHERE id = ?", [id]);
  return result.affectedRows > 0;
}

module.exports = {
  createNotaCredito,
  findFacturaByNumero,
  findFacturaDetallesForCredit,
  findAll,
  findById,
  findByFacturaId,
  anular,
};
