/**
 * @file pagos.repository.js
 * @description Repositorio de pagos y cartera.
 */

const db = require("../../config/database");
const { ConflictError, NotFoundError } = require("../../utils/AppError");
const { ensureFacturaPeriodoAbiertoById, ensurePagoPeriodoAbiertoById } = require("../cierre/cierre.repository");

/** Normaliza valores monetarios antes de compararlos o persistirlos. */
function roundMoney(value) {
  return Math.round((Number(value || 0) + Number.EPSILON) * 100) / 100;
}

/** Construye filtros dinámicos para el tablero de cartera. */
function buildDashboardFilters(filters = {}) {
  const conditions = ["f.estado <> 'ANULADA'"];
  const params = [];

  if (filters.view === "CON_SALDO") {
    conditions.push(`(
      f.total
      - COALESCE((SELECT SUM(p.monto) FROM pago p WHERE p.factura_id = f.id AND p.estado = 'ACTIVO'), 0)
      - COALESCE((SELECT SUM(nc.total) FROM nota_credito nc WHERE nc.factura_id = f.id AND nc.estado = 'ACTIVA'), 0)
    ) > 0`);
  } else if (filters.view === "PAGADAS") {
    conditions.push(`(
      f.total
      - COALESCE((SELECT SUM(p.monto) FROM pago p WHERE p.factura_id = f.id AND p.estado = 'ACTIVO'), 0)
      - COALESCE((SELECT SUM(nc.total) FROM nota_credito nc WHERE nc.factura_id = f.id AND nc.estado = 'ACTIVA'), 0)
    ) <= 0`);
  }

  if (filters.search) {
    conditions.push(`(
      f.numero LIKE ?
      OR c.nombre LIKE ?
      OR c.numero_documento LIKE ?
    )`);
    params.push(`%${filters.search}%`, `%${filters.search}%`, `%${filters.search}%`);
  }

  return {
    where: conditions.length ? `WHERE ${conditions.join(" AND ")}` : "",
    params,
  };
}

/** Obtiene la factura objetivo bajo bloqueo transaccional para registrar recaudos seguros. */
async function findFacturaForPayment(connection, facturaId) {
  const [rows] = await connection.execute(
    `SELECT f.id, f.numero, f.total, f.estado, f.fecha_emision,
            c.id AS cliente_id, c.nombre AS cliente_nombre, c.email AS cliente_email, c.telefono AS cliente_telefono
     FROM factura f
     JOIN cliente c ON c.id = f.cliente_id
     WHERE f.id = ?
     FOR UPDATE`,
    [facturaId],
  );
  return rows[0] || null;
}

/** Calcula el balance vigente de la factura antes de aplicar un nuevo pago. */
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
 * Registra un pago de forma transaccional y recalcula el estado de la factura.
 * @param {Object} params - Contexto del pago.
 * @returns {Promise<Object>} Resguardo finalizado.
 */
async function registrarPagoTransaccional(params) {
  const connection = await db.getConnection();

  try {
    await connection.beginTransaction();
    await ensureFacturaPeriodoAbiertoById(params.factura_id, connection);

    const factura = await findFacturaForPayment(connection, params.factura_id);
    if (!factura) {
      throw new NotFoundError("La factura indicada no existe o no está disponible para recaudo.");
    }
    if (factura.estado === "ANULADA") {
      throw new ConflictError("No es posible registrar pagos sobre una factura anulada.");
    }

    const balance = await getFacturaBalance(connection, params.factura_id);
    const totalPagado = roundMoney(balance.total_pagado);
    const totalNotas = roundMoney(balance.total_notas);
    const saldoPendiente = roundMoney(factura.total - totalPagado - totalNotas);
    const montoAbono = roundMoney(params.monto);

    if (saldoPendiente <= 0) {
      throw new ConflictError("La factura seleccionada no tiene saldo pendiente por recaudar.");
    }
    if (montoAbono > saldoPendiente) {
      throw new ConflictError(`El abono supera el saldo pendiente disponible (${saldoPendiente.toFixed(2)}).`);
    }

    const [insertResult] = await connection.execute(
      `INSERT INTO pago (factura_id, monto, metodo_pago, usuario_id, estado, created_at)
       VALUES (?, ?, ?, ?, 'ACTIVO', NOW())`,
      [params.factura_id, montoAbono, params.metodo_pago, params.usuario_id],
    );

    const nuevoSaldo = roundMoney(saldoPendiente - montoAbono);
    // Una vez el saldo llega a cero, la factura se marca como pagada.
    const nuevoEstado = nuevoSaldo <= 0 ? "PAGADA" : factura.estado === "BORRADOR" ? "CONFIRMADA" : factura.estado;

    await connection.execute("UPDATE factura SET estado = ? WHERE id = ?", [nuevoEstado, params.factura_id]);

    await connection.commit();

    return {
      pago_id: insertResult.insertId,
      factura_id: factura.id,
      factura_numero: factura.numero,
      cliente_id: factura.cliente_id,
      cliente_nombre: factura.cliente_nombre,
      cliente_email: factura.cliente_email,
      cliente_telefono: factura.cliente_telefono,
      fecha_emision: factura.fecha_emision,
      monto: montoAbono,
      metodo_pago: params.metodo_pago,
      total_factura: roundMoney(factura.total),
      total_pagado: roundMoney(totalPagado + montoAbono),
      saldo_pendiente: nuevoSaldo,
      estado_factura: nuevoEstado,
      fecha_pago: new Date(),
    };
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

/**
 * Resume indicadores de cartera y recaudo para el panel ejecutivo.
 */
async function getDashboardSummary({ plazoDias = 30 } = {}) {
  const safePlazo = Number.isFinite(Number(plazoDias)) ? Number(plazoDias) : 30;
  const [rows] = await db.pool.execute(
    `SELECT
       COALESCE((
         SELECT SUM(GREATEST(
           f.total
           - COALESCE((SELECT SUM(p.monto) FROM pago p WHERE p.factura_id = f.id AND p.estado = 'ACTIVO'), 0)
           - COALESCE((SELECT SUM(nc.total) FROM nota_credito nc WHERE nc.factura_id = f.id AND nc.estado = 'ACTIVA'), 0),
           0
         ))
         FROM factura f
         WHERE f.estado <> 'ANULADA'
       ), 0) AS total_cartera,
       COALESCE((
         SELECT SUM(p.monto)
         FROM pago p
         WHERE p.estado = 'ACTIVO' AND DATE(p.created_at) = CURDATE()
       ), 0) AS recaudado_hoy,
       COALESCE((
         SELECT COUNT(*)
         FROM factura f
         WHERE f.estado <> 'ANULADA'
           AND DATE_ADD(f.fecha_emision, INTERVAL ? DAY) < CURDATE()
           AND GREATEST(
             f.total
             - COALESCE((SELECT SUM(p2.monto) FROM pago p2 WHERE p2.factura_id = f.id AND p2.estado = 'ACTIVO'), 0)
             - COALESCE((SELECT SUM(nc2.total) FROM nota_credito nc2 WHERE nc2.factura_id = f.id AND nc2.estado = 'ACTIVA'), 0),
             0
           ) > 0
       ), 0) AS vencidas`,
    [safePlazo],
  );

  return rows[0] || { total_cartera: 0, recaudado_hoy: 0, vencidas: 0 };
}

/**
 * Genera el listado ordenado de deudas basándose directamente en 
 * su cruce con fechas de vencimiento impuestas por parametrización.
 */
async function findDashboardRows({ view = "CON_SALDO", search = "", page = 1, limit = 20, plazoDias = 30 }) {
  const safePage = Math.max(1, parseInt(page, 10) || 1);
  const safeLimit = Math.max(1, parseInt(limit, 10) || 20);
  const offset = (safePage - 1) * safeLimit;
  const safePlazo = Number.isFinite(Number(plazoDias)) ? Number(plazoDias) : 30;
  const { where, params } = buildDashboardFilters({ view, search });

  const [rows] = await db.pool.query(
    `SELECT
       f.id, f.numero, f.fecha_emision, DATE_ADD(f.fecha_emision, INTERVAL ? DAY) AS fecha_vencimiento,
       f.total, f.estado, f.es_pos,
       c.nombre AS cliente_nombre, c.numero_documento AS cliente_documento, c.email AS cliente_email, c.telefono AS cliente_telefono,
       COALESCE((SELECT SUM(p.monto) FROM pago p WHERE p.factura_id = f.id AND p.estado = 'ACTIVO'), 0) AS total_pagado,
       COALESCE((SELECT SUM(nc.total) FROM nota_credito nc WHERE nc.factura_id = f.id AND nc.estado = 'ACTIVA'), 0) AS total_notas,
       GREATEST(
         f.total
         - COALESCE((SELECT SUM(p.monto) FROM pago p WHERE p.factura_id = f.id AND p.estado = 'ACTIVO'), 0)
         - COALESCE((SELECT SUM(nc.total) FROM nota_credito nc WHERE nc.factura_id = f.id AND nc.estado = 'ACTIVA'), 0),
         0
       ) AS saldo_pendiente
     FROM factura f
     JOIN cliente c ON c.id = f.cliente_id
     ${where}
     ORDER BY
       CASE WHEN DATE_ADD(f.fecha_emision, INTERVAL ? DAY) < CURDATE() AND (
         f.total
         - COALESCE((SELECT SUM(p.monto) FROM pago p WHERE p.factura_id = f.id AND p.estado = 'ACTIVO'), 0)
         - COALESCE((SELECT SUM(nc.total) FROM nota_credito nc WHERE nc.factura_id = f.id AND nc.estado = 'ACTIVA'), 0)
       ) > 0 THEN 0 ELSE 1 END,
       f.fecha_emision DESC, f.id DESC
     LIMIT ? OFFSET ?`,
    [safePlazo, ...params, safePlazo, safeLimit, offset],
  );
  return rows;
}

/** Cuentas numéricas totales para el visualizador del panel de mandos */
async function countDashboardRows({ view = "CON_SALDO", search = "" }) {
  const { where, params } = buildDashboardFilters({ view, search });
  const [rows] = await db.pool.query(
    `SELECT COUNT(*) AS total FROM factura f JOIN cliente c ON c.id = f.cliente_id ${where}`,
    params,
  );
  return Number(rows[0]?.total || 0);
}

/** Lectura general inmodificada */
async function findAll() {
  const [rows] = await db.pool.execute(
    `SELECT p.*, u.nombre AS usuario_nombre, f.numero AS factura_numero, c.nombre AS cliente_nombre
     FROM pago p
     JOIN usuario u ON p.usuario_id = u.id
     JOIN factura f ON f.id = p.factura_id
     JOIN cliente c ON c.id = f.cliente_id
     WHERE p.estado = 'ACTIVO'
     ORDER BY p.created_at DESC`,
  );
  return rows;
}

/** Lectura pormenorizada por ID de transacción */
async function findById(id) {
  const [rows] = await db.pool.execute(
    `SELECT p.*, u.nombre AS usuario_nombre, f.numero AS factura_numero, f.fecha_emision, f.total AS total_factura,
            c.nombre AS cliente_nombre, c.email AS cliente_email, c.telefono AS cliente_telefono
     FROM pago p
     JOIN usuario u ON p.usuario_id = u.id
     JOIN factura f ON f.id = p.factura_id
     JOIN cliente c ON c.id = f.cliente_id
     WHERE p.id = ? LIMIT 1`,
    [id],
  );
  return rows[0] || null;
}

/** Recopilador histórico centrado sobre cobro general cruzado en la Factura. */
async function findByFacturaId(facturaId) {
  const [rows] = await db.pool.execute(
    `SELECT p.*, u.nombre AS usuario_nombre
     FROM pago p
     JOIN usuario u ON p.usuario_id = u.id
     WHERE p.factura_id = ? AND p.estado = 'ACTIVO'
     ORDER BY p.created_at ASC`,
    [facturaId],
  );
  return rows;
}

/** Sumatorias transitorias que validan remanentes a amortizar. */
async function getSaldoFactura(facturaId) {
  const [rows] = await db.pool.execute(
    `SELECT f.id, f.numero, f.total AS total_factura,
       COALESCE((SELECT SUM(monto) FROM pago WHERE factura_id = f.id AND estado = 'ACTIVO'), 0) AS total_pagado,
       COALESCE((SELECT SUM(total) FROM nota_credito WHERE factura_id = f.id AND estado = 'ACTIVA'), 0) AS total_notas,
       f.total 
         - COALESCE((SELECT SUM(monto) FROM pago WHERE factura_id = f.id AND estado = 'ACTIVO'), 0) 
         - COALESCE((SELECT SUM(total) FROM nota_credito WHERE factura_id = f.id AND estado = 'ACTIVA'), 0) AS saldo_pendiente,
       f.estado
     FROM factura f
     WHERE f.id = ?`,
    [facturaId],
  );
  return rows[0] || null;
}

/** Inválida (Soft-Delete) bloque de cobro fallido. Revitalizando la deuda original. */
async function anular(id) {
  await ensurePagoPeriodoAbiertoById(id);
  const [result] = await db.pool.execute("UPDATE pago SET estado = 'ANULADO' WHERE id = ?", [id]);
  return result.affectedRows > 0;
}

module.exports = {
  registrarPagoTransaccional,
  getDashboardSummary,
  findDashboardRows,
  countDashboardRows,
  findAll,
  findById,
  findByFacturaId,
  getSaldoFactura,
  anular,
};
