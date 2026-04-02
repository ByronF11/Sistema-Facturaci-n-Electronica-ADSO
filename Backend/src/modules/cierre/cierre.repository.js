/**
 * @file cierre.repository.js
 * @description Capa de acceso a datos para la gestión de cierres contables.
 * Realiza cálculos financieros complejos, consolidación de KPIs y gestión
 * transaccional para asegurar la integridad de los periodos contables.
 */

const db = require("../../config/database");
const { ConflictError } = require("../../utils/AppError");

/**
 * Calcula el rango de fechas (primer y último día) para un mes y año dados.
 * @param {number|string} anio - Año.
 * @param {number|string} mes - Mes.
 * @returns {{ desde: string, hasta: string }} Rango de fechas en formato YYYY-MM-DD.
 */
function getMonthRange(anio, mes) {
  const safeMonth = String(mes).padStart(2, "0");
  const desde = `${anio}-${safeMonth}-01`;
  const lastDay = new Date(Number(anio), Number(mes), 0).getDate();
  const hasta = `${anio}-${safeMonth}-${String(lastDay).padStart(2, "0")}`;
  return { desde, hasta };
}

/**
 * Extrae el año y mes de un objeto Date o string de fecha.
 * @param {Date|string} [value=new Date()] - Fecha a procesar.
 * @returns {{ anio: number, mes: number }}
 */
function getPeriodPartsFromDate(value = new Date()) {
  const date = value instanceof Date ? value : new Date(value);
  return {
    anio: date.getFullYear(),
    mes: date.getMonth() + 1,
  };
}

/**
 * Convierte un valor a una cadena JSON segura (arreglo vacío por defecto).
 * @param {any} value - Valor a serializar.
 * @returns {string}
 */
function toSafeJson(value) {
  return JSON.stringify(value || []);
}

/**
 * Verifica si existe algún registro (Cerrado o Anulado) para un periodo.
 * @param {number} anio - Año.
 * @param {number} mes - Mes.
 * @param {import('mysql2/promise').Connection} [connection=db.pool] - Conexión transaccional opcional.
 * @returns {Promise<boolean>}
 */
async function hasAnyClosure(anio, mes, connection = db.pool) {
  const [rows] = await connection.execute("SELECT COUNT(*) AS total FROM cierre_mensual WHERE anio = ? AND mes = ?", [
    anio,
    mes,
  ]);
  return Number(rows[0]?.total || 0) > 0;
}

/**
 * Determina si un periodo contable está cerrado definitivamente.
 * @param {number} anio - Año.
 * @param {number} mes - Mes.
 * @param {import('mysql2/promise').Connection} [connection=db.pool] - Conexión transaccional opcional.
 * @returns {Promise<boolean>}
 */
async function isPeriodoCerrado(anio, mes, connection = db.pool) {
  const [rows] = await connection.execute(
    "SELECT COUNT(*) AS cerrado FROM cierre_mensual WHERE anio = ? AND mes = ? AND estado = 'CERRADO'",
    [anio, mes],
  );
  return Number(rows[0]?.cerrado || 0) > 0;
}

/**
 * Validador preventivo: Lanza error si se intenta operar sobre una fecha que pertenece a un periodo cerrado.
 * @param {Date|string} [value=new Date()] - Fecha de la operación.
 * @param {import('mysql2/promise').Connection} [connection=db.pool] - Conexión opcional.
 * @throws {ConflictError} Si el periodo está bloqueado.
 */
async function ensurePeriodoAbiertoByDate(value = new Date(), connection = db.pool) {
  const { anio, mes } = getPeriodPartsFromDate(value);
  const cerrado = await isPeriodoCerrado(anio, mes, connection);
  if (cerrado) {
    throw new ConflictError(
      `El periodo contable ${anio}-${String(mes).padStart(
        2,
        "0",
      )} ya se encuentra cerrado y no se permiten nuevas transacciones.`,
    );
  }
}

/**
 * Obtiene datos básicos de una factura para validación de periodos.
 * @param {number|string} facturaId - ID de la factura.
 * @param {import('mysql2/promise').Connection} [connection=db.pool] - Conexión opcional.
 * @returns {Promise<Object|null>}
 */
async function getFacturaPeriodoById(facturaId, connection = db.pool) {
  const [rows] = await connection.execute("SELECT id, numero, fecha_emision FROM factura WHERE id = ? LIMIT 1", [
    facturaId,
  ]);
  return rows[0] || null;
}

/**
 * Asegura que la factura pertenezca a un periodo contable que aún permite ediciones.
 * @param {number|string} facturaId - ID de la factura.
 * @param {import('mysql2/promise').Connection} [connection=db.pool] - Conexión opcional.
 * @returns {Promise<Object|null>}
 */
async function ensureFacturaPeriodoAbiertoById(facturaId, connection = db.pool) {
  const factura = await getFacturaPeriodoById(facturaId, connection);
  if (!factura) return null;
  await ensurePeriodoAbiertoByDate(factura.fecha_emision, connection);
  return factura;
}

/**
 * Asegura que un pago pertenezca a un periodo abierto.
 * @param {number|string} pagoId - ID del pago.
 * @param {import('mysql2/promise').Connection} [connection=db.pool] - Conexión opcional.
 * @returns {Promise<Object|null>}
 */
async function ensurePagoPeriodoAbiertoById(pagoId, connection = db.pool) {
  const [rows] = await connection.execute(
    `SELECT p.id, f.fecha_emision
     FROM pago p
     JOIN factura f ON f.id = p.factura_id
     WHERE p.id = ?
     LIMIT 1`,
    [pagoId],
  );
  if (!rows[0]) return null;
  await ensurePeriodoAbiertoByDate(rows[0].fecha_emision, connection);
  return rows[0];
}

/**
 * Asegura que una nota crédito pertenezca a un periodo abierto.
 * @param {number|string} notaCreditoId - ID de la nota.
 * @param {import('mysql2/promise').Connection} [connection=db.pool] - Conexión opcional.
 * @returns {Promise<Object|null>}
 */
async function ensureNotaCreditoPeriodoAbiertoById(notaCreditoId, connection = db.pool) {
  const [rows] = await connection.execute(
    `SELECT nc.id, f.fecha_emision
     FROM nota_credito nc
     JOIN factura f ON f.id = nc.factura_id
     WHERE nc.id = ?
     LIMIT 1`,
    [notaCreditoId],
  );
  if (!rows[0]) return null;
  await ensurePeriodoAbiertoByDate(rows[0].fecha_emision, connection);
  return rows[0];
}

/**
 * Realiza un cálculo masivo de todas las métricas financieras (Ventas, Costos, Utilidad, Impuestos)
 * para un periodo específico mediante consultas SQL optimizadas.
 * @param {number} anio - Año.
 * @param {number} mes - Mes.
 * @param {import('mysql2/promise').Connection} [connection=db.pool] - Conexión opcional.
 * @returns {Promise<Object>} Objeto completo con KPIs del periodo.
 */
async function getPeriodoResumen(anio, mes, connection = db.pool) {
  const { desde, hasta } = getMonthRange(anio, mes);

  // 1. Resumen de Ventas Brutas
  const [ventasRows] = await connection.execute(
    `SELECT
       COUNT(*) AS total_facturas,
       COALESCE(SUM(f.total), 0) AS total_facturado
     FROM factura f
     WHERE f.estado <> 'ANULADA'
       AND DATE(f.fecha_emision) BETWEEN ? AND ?`,
    [desde, hasta],
  );

  // 2. Resumen de Notas Crédito (Devoluciones)
  const [notasRows] = await connection.execute(
    `SELECT
       COUNT(*) AS total_notas_credito,
       COALESCE(SUM(nc.total), 0) AS total_notas_credito
     FROM nota_credito nc
     WHERE nc.estado = 'ACTIVA'
       AND DATE(nc.fecha) BETWEEN ? AND ?`,
    [desde, hasta],
  );

  // 3. Recaudos Reales (Ingresos a Caja/Bancos)
  const [pagosRows] = await connection.execute(
    `SELECT
       COALESCE(SUM(p.monto), 0) AS ingresos_reales,
       COUNT(*) AS total_pagos
     FROM pago p
     WHERE p.estado = 'ACTIVO'
       AND DATE(p.created_at) BETWEEN ? AND ?`,
    [desde, hasta],
  );

  // 4. Cálculo de Costos de Mercancía Vendida (CMV)
  const [costosRows] = await connection.execute(
    `SELECT
       COALESCE(SUM(df.cantidad * COALESCE(p.precio_compra, 0)), 0) AS total_costos
     FROM detalle_factura df
     JOIN factura f ON f.id = df.factura_id
     JOIN producto p ON p.id = df.producto_id
     WHERE f.estado <> 'ANULADA'
       AND DATE(f.fecha_emision) BETWEEN ? AND ?`,
    [desde, hasta],
  );

  // 5. Análisis de Cartera (Saldos Pendientes)
  const [pendientesRows] = await connection.execute(
    `SELECT
       COUNT(*) AS total_pendientes_con_saldo,
       COALESCE(SUM(GREATEST(
         f.total
         - COALESCE((SELECT SUM(p.monto) FROM pago p WHERE p.factura_id = f.id AND p.estado = 'ACTIVO'), 0)
         - COALESCE((SELECT SUM(nc.total) FROM nota_credito nc WHERE nc.factura_id = f.id AND nc.estado = 'ACTIVA'), 0),
         0
       )), 0) AS saldo_pendiente_total
     FROM factura f
     WHERE f.estado <> 'ANULADA'
       AND DATE(f.fecha_emision) BETWEEN ? AND ?
       AND GREATEST(
         f.total
         - COALESCE((SELECT SUM(p.monto) FROM pago p WHERE p.factura_id = f.id AND p.estado = 'ACTIVO'), 0)
         - COALESCE((SELECT SUM(nc.total) FROM nota_credito nc WHERE nc.factura_id = f.id AND nc.estado = 'ACTIVA'), 0),
         0
       ) > 0`,
    [desde, hasta],
  );

  // 6. Conteo por estados (Identificación de bloqueantes de cierre)
  const [estadoPendientesRows] = await connection.execute(
    `SELECT
       COALESCE(SUM(CASE WHEN f.estado = 'BORRADOR' THEN 1 ELSE 0 END), 0) AS borradores,
       COALESCE(SUM(CASE WHEN f.estado IN ('EMITIDA', 'CONFIRMADA') THEN 1 ELSE 0 END), 0) AS pendientes,
       COALESCE(SUM(CASE WHEN f.estado = 'PAGADA' THEN 1 ELSE 0 END), 0) AS pagadas
     FROM factura f
     WHERE f.estado <> 'ANULADA'
       AND DATE(f.fecha_emision) BETWEEN ? AND ?`,
    [desde, hasta],
  );

  // 7. Desglose detallado de Impuestos por Categoría de Producto
  const [impuestosCategoriaRows] = await connection.execute(
    `SELECT
       COALESCE(p.categoria, 'Sin categoria') AS categoria,
       ROUND(COALESCE(SUM(df.cantidad * df.precio_unitario), 0), 2) AS base_gravable,
       ROUND(COALESCE(SUM(df.cantidad * df.precio_unitario * (df.impuesto_porcentaje / 100)), 0), 2) AS iva_generado
     FROM detalle_factura df
     JOIN factura f ON f.id = df.factura_id
     JOIN producto p ON p.id = df.producto_id
     WHERE f.estado <> 'ANULADA'
       AND DATE(f.fecha_emision) BETWEEN ? AND ?
     GROUP BY COALESCE(p.categoria, 'Sin categoria')
     ORDER BY iva_generado DESC, categoria ASC`,
    [desde, hasta],
  );

  // 8. Verificar si ya existe registro de cierre oficial
  const [estadoRows] = await connection.execute(
    `SELECT id, estado, creado_en, total_ventas, total_costos, total_impuestos, utilidad_bruta, cerrado_por
     FROM cierre_mensual
     WHERE anio = ? AND mes = ?
     ORDER BY id DESC
     LIMIT 1`,
    [anio, mes],
  );

  // 9. Consultar historial de registros anteriores del mismo periodo
  const [historialRows] = await connection.execute(
    `SELECT
       hc.id,
       hc.cierre_mensual_id,
       hc.ingresos_reales,
       hc.ventas_totales,
       hc.total_facturado,
       hc.total_notas_credito,
       hc.impuestos_recaudados,
       hc.impuestos_detalle,
       hc.pendientes_borrador,
       hc.pendientes_pendiente,
       hc.total_facturas,
       hc.creado_en
     FROM historial_cierres hc
     WHERE hc.anio = ? AND hc.mes = ?
     ORDER BY hc.id DESC
     LIMIT 1`,
    [anio, mes],
  );

  // --- Consolidación Final de Datos ---
  const totalFacturado = Number(ventasRows[0]?.total_facturado || 0);
  const totalNotasCredito = Number(notasRows[0]?.total_notas_credito || 0);
  const totalVentas = totalFacturado - totalNotasCredito;
  const totalCostos = Number(costosRows[0]?.total_costos || 0);
  const totalImpuestos = impuestosCategoriaRows.reduce((acc, row) => acc + Number(row.iva_generado || 0), 0);
  const ingresosReales = Number(pagosRows[0]?.ingresos_reales || 0);
  const pendientesEstado = estadoPendientesRows[0] || {};

  return {
    anio: Number(anio),
    mes: Number(mes),
    rango: { desde, hasta },
    total_facturas: Number(ventasRows[0]?.total_facturas || 0),
    total_facturado: totalFacturado,
    total_notas_credito: totalNotasCredito,
    total_ventas: totalVentas,
    ingresos_reales: ingresosReales,
    total_pagos: Number(pagosRows[0]?.total_pagos || 0),
    total_costos: totalCostos,
    total_impuestos: totalImpuestos,
    utilidad_bruta: totalVentas - totalCostos,
    pendientes: {
      total_pendientes_con_saldo: Number(pendientesRows[0]?.total_pendientes_con_saldo || 0),
      saldo_pendiente_total: Number(pendientesRows[0]?.saldo_pendiente_total || 0),
      total_borradores: Number(pendientesEstado.borradores || 0),
      total_pendientes: Number(pendientesEstado.pendientes || 0),
      total_bloqueantes: Number(pendientesEstado.borradores || 0) + Number(pendientesEstado.pendientes || 0),
    },
    estados_factura: {
      borradores: Number(pendientesEstado.borradores || 0),
      pendientes: Number(pendientesEstado.pendientes || 0),
      pagadas: Number(pendientesEstado.pagadas || 0),
    },
    impuestos_por_categoria: impuestosCategoriaRows.map((row) => ({
      categoria: row.categoria,
      base_gravable: Number(row.base_gravable || 0),
      iva_generado: Number(row.iva_generado || 0),
    })),
    cierre_existente: estadoRows[0] || null,
    historial_existente: historialRows[0]
      ? {
        ...historialRows[0],
        ingresos_reales: Number(historialRows[0].ingresos_reales || 0),
        ventas_totales: Number(historialRows[0].ventas_totales || 0),
        total_facturado: Number(historialRows[0].total_facturado || 0),
        total_notas_credito: Number(historialRows[0].total_notas_credito || 0),
        impuestos_recaudados: Number(historialRows[0].impuestos_recaudados || 0),
        pendientes_borrador: Number(historialRows[0].pendientes_borrador || 0),
        pendientes_pendiente: Number(historialRows[0].pendientes_pendiente || 0),
        total_facturas: Number(historialRows[0].total_facturas || 0),
        impuestos_detalle: (() => {
          try {
            return JSON.parse(historialRows[0].impuestos_detalle || "[]");
          } catch {
            return [];
          }
        })(),
      }
      : null,
  };
}

/**
 * Actualiza o inserta los indicadores clave de rendimiento (KPI) para un mes.
 * @param {import('mysql2/promise').Connection} connection - Conexión de DB.
 * @param {Object} resumen - Datos del resumen.
 * @returns {Promise<number>} ID del registro KPis.
 */
async function upsertKpiMensual(connection, resumen) {
  const [existingRows] = await connection.execute("SELECT id FROM kpi_mensual WHERE anio = ? AND mes = ? LIMIT 1", [
    resumen.anio,
    resumen.mes,
  ]);

  if (existingRows[0]?.id) {
    await connection.execute(
      `UPDATE kpi_mensual
       SET total_facturas = ?, ingresos_brutos = ?, impuestos_recaudados = ?, ingresos_netos = ?, utilidad_real = ?
       WHERE id = ?`,
      [
        resumen.total_facturas,
        resumen.total_ventas,
        resumen.total_impuestos,
        resumen.total_ventas - resumen.total_impuestos,
        resumen.utilidad_bruta,
        existingRows[0].id,
      ],
    );
    return existingRows[0].id;
  }

  const [result] = await connection.execute(
    `INSERT INTO kpi_mensual (anio, mes, total_facturas, ingresos_brutos, impuestos_recaudados, ingresos_netos, utilidad_real)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      resumen.anio,
      resumen.mes,
      resumen.total_facturas,
      resumen.total_ventas,
      resumen.total_impuestos,
      resumen.total_ventas - resumen.total_impuestos,
      resumen.utilidad_bruta,
    ],
  );
  return result.insertId;
}

/**
 * Procedimiento atómico para realizar un cierre mensual.
 * Incluye validaciones de negocio, persistencia en historial y actualización de KPIs bajo una única transacción.
 * @param {Object} params - Datos para el cierre (anio, mes, usuario_id).
 * @returns {Promise<Object>} Resultado consolidado del cierre exitoso.
 */
async function cerrarMesTransaccional(params) {
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();

    const resumen = await getPeriodoResumen(params.anio, params.mes, connection);

    // Regla de Negocio: No permitir duplicados operativos.
    if (await hasAnyClosure(params.anio, params.mes, connection)) {
      throw new ConflictError("Este periodo ya cuenta con un cierre contable oficial registrado.");
    }

    // Regla de Negocio: No se permite cerrar el mes si hay documentos en estado temporal (borradores/pendientes).
    if (resumen.pendientes.total_bloqueantes > 0) {
      throw new ConflictError(
        `Imposible cerrar periodo: Existen ${resumen.pendientes.total_bloqueantes} documentos en estado crítico (BORRADOR o PENDIENTE). Por favor, procéselos o anúlelos antes de reintentar.`,
      );
    }

    // 1. Insertar el estado maestro del cierre
    const [insertResult] = await connection.execute(
      `INSERT INTO cierre_mensual (anio, mes, total_ventas, total_costos, total_impuestos, utilidad_bruta, cerrado_por, estado)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'CERRADO')`,
      [
        params.anio,
        params.mes,
        resumen.total_ventas,
        resumen.total_costos,
        resumen.total_impuestos,
        resumen.utilidad_bruta,
        params.usuario_id,
      ],
    );

    // 2. Persistir captura histórica detallada (Snapshot contable)
    const [historialResult] = await connection.execute(
      `INSERT INTO historial_cierres (
         cierre_mensual_id, anio, mes, periodo_desde, periodo_hasta, ingresos_reales, ventas_totales,
         total_facturado, total_notas_credito, impuestos_recaudados, impuestos_detalle,
         pendientes_borrador, pendientes_pendiente, total_facturas, cerrado_por
       )
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        insertResult.insertId,
        params.anio,
        params.mes,
        resumen.rango.desde,
        resumen.rango.hasta,
        resumen.ingresos_reales,
        resumen.total_ventas,
        resumen.total_facturado,
        resumen.total_notas_credito,
        resumen.total_impuestos,
        toSafeJson(resumen.impuestos_por_categoria),
        resumen.pendientes.total_borradores,
        resumen.pendientes.total_pendientes,
        resumen.total_facturas,
        params.usuario_id,
      ],
    );

    // 3. Consolidar KPIs operativos para tableros de control
    await upsertKpiMensual(connection, resumen);

    await connection.commit();

    return {
      cierre_id: insertResult.insertId,
      historial_id: historialResult.insertId,
      ...resumen,
      estado: "CERRADO",
    };
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

/**
 * Recupera toda la información vinculada a un cierre de periodo oficial.
 * @param {number} anio - Año.
 * @param {number} mes - Mes.
 * @returns {Promise<Object|null>}
 */
async function findByPeriodo(anio, mes) {
  const [cierre] = await db.pool.execute(
    `SELECT cm.*, u.nombre AS cerrado_por_nombre
     FROM cierre_mensual cm
     JOIN usuario u ON cm.cerrado_por = u.id
     WHERE cm.anio = ? AND cm.mes = ?
     ORDER BY cm.id DESC
     LIMIT 1`,
    [anio, mes],
  );

  if (cierre.length === 0) return null;

  const [kpi] = await db.pool.execute("SELECT * FROM kpi_mensual WHERE anio = ? AND mes = ? LIMIT 1", [anio, mes]);

  const [historial] = await db.pool.execute(
    `SELECT hc.*, u.nombre AS cerrado_por_nombre
     FROM historial_cierres hc
     JOIN usuario u ON hc.cerrado_por = u.id
     WHERE hc.anio = ? AND hc.mes = ?
     ORDER BY hc.id DESC
     LIMIT 1`,
    [anio, mes],
  );

  return {
    cierre: cierre[0],
    kpis: kpi[0] || null,
    historial: historial[0]
      ? {
        ...historial[0],
        ingresos_reales: Number(historial[0].ingresos_reales || 0),
        ventas_totales: Number(historial[0].ventas_totales || 0),
        total_facturado: Number(historial[0].total_facturado || 0),
        total_notas_credito: Number(historial[0].total_notas_credito || 0),
        impuestos_recaudados: Number(historial[0].impuestos_recaudados || 0),
        pendientes_borrador: Number(historial[0].pendientes_borrador || 0),
        pendientes_pendiente: Number(historial[0].pendientes_pendiente || 0),
        total_facturas: Number(historial[0].total_facturas || 0),
        impuestos_detalle: (() => {
          try {
            return JSON.parse(historial[0].impuestos_detalle || "[]");
          } catch {
            return [];
          }
        })(),
      }
      : null,
  };
}

/**
 * Recupera un listado de cierres con información consolidada para vistas administrativas.
 * @param {Object} filters - Filtros de búsqueda (anio, paginación).
 * @returns {Promise<Array>} Lista de registros de cierre.
 */
async function findAll(filters) {
  let query = `SELECT cm.*, u.nombre AS cerrado_por_nombre,
                      hc.ingresos_reales, hc.total_facturado, hc.total_notas_credito
               FROM cierre_mensual cm
               JOIN usuario u ON cm.cerrado_por = u.id
               LEFT JOIN historial_cierres hc ON hc.cierre_mensual_id = cm.id`;
  const params = [];

  if (filters.anio) {
    query += " WHERE cm.anio = ?";
    params.push(filters.anio);
  }

  query += " ORDER BY cm.anio DESC, cm.mes DESC, cm.id DESC";

  const page = Number(filters.page) || 1;
  const limit = Math.min(Number(filters.limit) || 25, 100);
  const offset = (page - 1) * limit;
  query += ` LIMIT ${limit} OFFSET ${offset}`;

  const [rows] = await db.pool.execute(query, params);
  return rows;
}

/**
 * Cambia el estado de un cierre a ANULADO, liberando el periodo contable para correcciones.
 * @param {number} anio - Año.
 * @param {number} mes - Mes.
 * @returns {Promise<boolean>}
 */
async function anular(anio, mes) {
  const [result] = await db.pool.execute(
    "UPDATE cierre_mensual SET estado = 'ANULADO' WHERE anio = ? AND mes = ? AND estado = 'CERRADO'",
    [anio, mes],
  );
  return result.affectedRows > 0;
}

module.exports = {
  getMonthRange,
  getPeriodoResumen,
  cerrarMesTransaccional,
  findByPeriodo,
  isPeriodoCerrado,
  ensurePeriodoAbiertoByDate,
  ensureFacturaPeriodoAbiertoById,
  ensurePagoPeriodoAbiertoById,
  ensureNotaCreditoPeriodoAbiertoById,
  findAll,
  anular,
};
