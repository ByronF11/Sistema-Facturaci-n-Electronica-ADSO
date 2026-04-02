/**
 * @file ventas.repository.js
 * @description Repositorio ultra-crítico para facturación en la nube (Retail POS).
 * Integra el núcleo transaccional duro que atomiza la inserción de cabeceras, detalles 
 * de stock y asientos de caja dentro del bloque transaccional InnoDB.
 */

const db = require('../../config/database');
const { buildFacturaNumero } = require('../factura/factura.repository');
const { ensurePeriodoAbiertoByDate } = require('../cierre/cierre.repository');

/**
 * Rastrea silenciosamente si la unidad de caja actual se encuentra sin corte de cierre operativo.
 * Evita la facturación huérfana de asientos contables.
 *
 * @param {number|string} userId - Cédula / Token del Cajero.
 * @returns {Promise<object | null>} Puntero único de la Sesión en curso o vacío.
 */
async function findActiveSession(userId) {
  const [rows] = await db.pool.execute(
    `SELECT * FROM sesion_caja WHERE usuario_id = ? AND estado = 'ABIERTA' ORDER BY id DESC LIMIT 1`,
    [userId]
  );
  return rows[0] || null;
}

/**
 * Levanta la cortina (Turno Operativo).
 * Impulsa la carga de la caja chica o fondo de recaudo para contabilidad de devueltos.
 *
 * @param {{ usuario_id: number|string, monto_apertura: number }} data - Carga física con la que arranca el cajero.
 * @returns {Promise<number>} ID de la bitácora registral de la Sesión diaria.
 */
async function abrirSesion(data) {
  const [result] = await db.pool.execute(
    `INSERT INTO sesion_caja (usuario_id, monto_apertura, estado, fecha_apertura)
     VALUES (?, ?, 'ABIERTA', NOW())`,
    [data.usuario_id, data.monto_apertura]
  );
  return result.insertId;
}

/**
 * Algoritmo ciego de arqueo. Contrapone lo facturado a lo declarado físicamente por el recaudador (Cajero).
 * Bloquea anulaciones cruzadas para entregar la diferencia o Cuadre de Caja puro.
 *
 * @param {number|string} sesionId - Bloque transaccional.
 * @param {{ monto_cierre: number, notas?: string }} data - Fajo final en efectivo/vouchers declarado.
 * @returns {Promise<{ sesion_id: number|string, monto_ventas_esperado: number }>} El resultado del análisis contable.
 */
async function cerrarSesion(sesionId, data) {
  const [ventasRows] = await db.pool.execute(
    `SELECT COALESCE(SUM(total), 0) as total_ventas FROM factura WHERE sesion_caja_id = ? AND estado <> 'ANULADA'`,
    [sesionId]
  );
  const totalVentas = parseFloat(ventasRows[0].total_ventas);

  await db.pool.execute(
    `UPDATE sesion_caja SET monto_cierre = ?, monto_ventas_esperado = ?, estado = 'CERRADA', fecha_cierre = NOW(), notas = ?
     WHERE id = ?`,
    [data.monto_cierre, totalVentas, data.notas || null, sesionId]
  );

  return { sesion_id: sesionId, monto_ventas_esperado: totalVentas };
}

/**
 * NÚCLEO DURO (ACID Transaction) de Facturación Ágil [Punto de Venta].
 *
 * Dispara una cascada protegida que:
 * 1. Valida el cierre de mes/periodo fiscal (`ensurePeriodoAbiertoByDate`).
 * 2. Neutraliza el disparo automático de triggers de stock (`@skip_detalle_factura_stock`).
 * 3. Garantiza un turno laboral de caja válido.
 * 4. Extiende el Ticket virtual (Factura Pila).
 * 5. Secuestra por fracciones de segundo el `producto_stock` exacto para evitar carreras (FOR UPDATE).
 * 6. Rebaja físicamente el almacén dejando trazabilidad auditable (`movimiento_inventario`).
 * 7. Levanta el bloque Tributario del IVA (19%).
 * 8. Cruza el Subtotal VS el Recaudo (Monto de pago) para dejar Estado = 'PAGADA' o 'CONFIRMADA'.
 *
 * Toda caída en los pasos previos revertirá integral y brutalmente toda la venta al vacío absoluto (ROLLBACK).
 *
 * @param {{
 *   usuario_id: number|string,
 *   cliente_id: number|string,
 *   monto_pago?: number|string,
 *   metodo_pago?: string,
 *   detalles: Array<{
 *     producto_id: number|string,
 *     almacen_id: number|string,
 *     cantidad: number|string,
 *     precio_unitario: number|string
 *   }>
 * }} params
 * @returns {Promise<object>} Espectro confirmatorio de Venta POS generada.
 */
async function crearVentaTransaccional(params) {
  const connection = await db.pool.getConnection();
  await connection.beginTransaction();

  try {
    await ensurePeriodoAbiertoByDate(new Date(), connection);

    // El flujo POS descuenta stock manualmente dentro de la transacción;
    // este flag evita duplicar el ajuste desde triggers de detalle.
    await connection.execute("SET @skip_detalle_factura_stock = 1");

    if (!params.detalles || params.detalles.length === 0) {
      throw new Error("La venta debe tener al menos un producto.");
    }

    // Toda venta POS debe quedar asociada a una caja abierta.
    const [sesionRows] = await connection.execute(
      `SELECT id FROM sesion_caja WHERE usuario_id = ? AND estado = 'ABIERTA' LIMIT 1`,
      [params.usuario_id]
    );
    if (sesionRows.length === 0) {
      throw new Error("No tienes una sesión de caja abierta. Por favor, abre caja antes de vender.");
    }
    const sesionCajaId = sesionRows[0].id;

    const [headerResult] = await connection.execute(
      `INSERT INTO factura (numero, cliente_id, usuario_id, sesion_caja_id, estado, es_pos, subtotal, impuesto_total, total, creado_en)
       VALUES (?, ?, ?, ?, 'BORRADOR', 1, 0, 0, 0, NOW())`,
      [`TMP-${Date.now()}-${Math.round(Math.random() * 1000000)}`, params.cliente_id, params.usuario_id, sesionCajaId]
    );
    const facturaId = headerResult.insertId;
    const numeroFactura = await buildFacturaNumero(facturaId, connection);

    await connection.execute(
      'UPDATE factura SET numero = ? WHERE id = ?',
      [numeroFactura, facturaId]
    );

    let acumuladoSubtotal = 0;

    for (const d of params.detalles) {
      const requestedQty = parseFloat(d.cantidad);
      const precioUnitario = parseFloat(d.precio_unitario);
      const almacenId = parseInt(d.almacen_id, 10);
      const productoId = parseInt(d.producto_id, 10);

      // El bloqueo de stock evita sobreventa bajo concurrencia.
      const [stockRows] = await connection.execute(
        `SELECT id, cantidad FROM producto_stock WHERE producto_id = ? AND almacen_id = ? FOR UPDATE`,
        [productoId, almacenId]
      );

      if (stockRows.length === 0 || parseFloat(stockRows[0].cantidad) < requestedQty) {
        const disponible = stockRows.length > 0 ? stockRows[0].cantidad : 0;
        throw new Error(`Stock insuficiente para el producto ID ${productoId}. Solicitado: ${requestedQty}, Disponible: ${disponible}.`);
      }

      await connection.execute(
        `UPDATE producto_stock SET cantidad = cantidad - ? WHERE id = ?`,
        [requestedQty, stockRows[0].id]
      );

      await connection.execute(
        `INSERT INTO movimiento_inventario (producto_id, almacen_id, usuario_id, tipo, tipo_movimiento, cantidad, stock_anterior, stock_nuevo, motivo, referencia)
         VALUES (?, ?, ?, 'SALIDA', 'VENTA', ?, ?, ?, ?, ?)`,
        [
          productoId,
          almacenId,
          params.usuario_id,
          requestedQty,
          stockRows[0].cantidad,
          parseFloat(stockRows[0].cantidad) - requestedQty,
          `VENTA POS ${numeroFactura}`,
          `POS-${facturaId}`
        ]
      );

      const totalLinea = requestedQty * precioUnitario;
      const impuestoPorcentaje = 19.00;
      await connection.execute(
        `INSERT INTO detalle_factura (factura_id, producto_id, almacen_id, cantidad, precio_unitario, impuesto_porcentaje, total_linea)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [facturaId, productoId, almacenId, requestedQty, precioUnitario, impuestoPorcentaje, totalLinea]
      );

      acumuladoSubtotal += totalLinea;
    }

    const impuesto_total = acumuladoSubtotal * 0.19;
    const total = acumuladoSubtotal + impuesto_total;
    const monto_pago = parseFloat(params.monto_pago) || 0;

    let estadoFinal = "CONFIRMADA";
    if (monto_pago >= total) {
      estadoFinal = "PAGADA";
    }

    if (monto_pago > 0) {
      await connection.execute(
        `INSERT INTO pago (factura_id, monto, metodo_pago, usuario_id, created_at) VALUES (?, ?, ?, ?, NOW())`,
        [facturaId, monto_pago, params.metodo_pago || "EFECTIVO", params.usuario_id]
      );
    }

    await connection.execute(
      `UPDATE factura SET subtotal = ?, impuesto_total = ?, total = ?, estado = ? WHERE id = ?`,
      [acumuladoSubtotal, impuesto_total, total, estadoFinal, facturaId]
    );

    await connection.execute("SET @skip_detalle_factura_stock = 0");
    await connection.commit();
    connection.release();

    return {
      factura_id: facturaId,
      numero_factura: numeroFactura,
      estado: estadoFinal,
      subtotal: acumuladoSubtotal,
      impuesto_total,
      total,
      monto_pago: monto_pago >= total ? total : monto_pago
    };

  } catch (error) {
    if (connection) {
      await connection.execute("SET @skip_detalle_factura_stock = 0");
      await connection.rollback();
      connection.release();
    }
    throw error;
  }
}

module.exports = { findActiveSession, abrirSesion, cerrarSesion, crearVentaTransaccional };
