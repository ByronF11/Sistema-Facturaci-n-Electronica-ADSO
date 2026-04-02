/**
 * @file factura.repository.js
 * @description Repositorio de base de datos para Facturas.
 * Implementa consultas optimizadas, llamados a procedimientos almacenados
 * para reglas de negocio complejas, y validaciones de Periodos Contables.
 */

const db = require("../../config/database");
const { ensurePeriodoAbiertoByDate, ensureFacturaPeriodoAbiertoById } = require("../cierre/cierre.repository");
const DEFAULT_PREFIX = "FAC";

/**
 * Mapeo de columnas permitidas para protección contra inyección en ORDER BY.
 */
const SORT_MAP = {
  id: "f.id",
  estado: "f.estado",
  total: "f.total",
  created_at: "f.creado_en",
  creado_en: "f.creado_en",
};

/**
 * Extrae la configuración principal de facturación desde la BD.
 * @param {import('mysql2/promise').Connection} connection - Conexión de pool.
 * @returns {Promise<{prefijo_factura: string, numero_inicial: number}>} Config general.
 */
async function getFacturaNumberSettings(connection = db.pool) {
  try {
    const [rows] = await connection.execute(
      "SELECT prefijo_factura, numero_inicial FROM configuracion_sistema WHERE id = 1 LIMIT 1",
    );
    return {
      prefijo_factura: rows[0]?.prefijo_factura || DEFAULT_PREFIX,
      numero_inicial: Number(rows[0]?.numero_inicial || 1),
    };
  } catch {
    return {
      prefijo_factura: DEFAULT_PREFIX,
      numero_inicial: 1,
    };
  }
}

/**
 * Genera el consecutivo lógico definitivo en base a configuración de sistema.
 * @param {number} id - Autoincremental real para sincronización lógica.
 * @param {import('mysql2/promise').Connection} connection - Conexión.
 * @returns {Promise<string>} Identificador final (ej. FAC-0004).
 */
async function buildFacturaNumero(id, connection = db.pool) {
  const settings = await getFacturaNumberSettings(connection);
  const serial = Math.max(1, Number(settings.numero_inicial || 1)) + Number(id || 0) - 1;
  return `${settings.prefijo_factura}-${String(serial).padStart(4, "0")}`;
}

/**
 * Genera un número temporal para no ocupar consecutivos en borradores descartados.
 * @returns {string} String temporal.
 */
function buildTempFacturaNumero() {
  return `TMP-${Date.now()}-${Math.round(Math.random() * 1000000)}`;
}

/**
 * Construye la matriz de cláusulas WHERE dinámicas para filtrado avanzado.
 * @param {Object} filters - Filtros de búsqueda (origen, estado, cliente, fechas).
 * @returns {{where: string, params: Array}} Bloque compilado.
 */
function buildFilters(filters = {}) {
  const clauses = [];
  const params = [];

  if (filters.origen === "POS") {
    clauses.push("f.es_pos = 1");
  } else if (filters.origen === "ADMINISTRATIVA") {
    clauses.push("f.es_pos = 0");
  }

  if (filters.estado && filters.estado !== "TODOS") {
    if (filters.estado === "PENDIENTE") {
      clauses.push("f.estado IN ('CONFIRMADA','EMITIDA')");
    } else {
      clauses.push("f.estado = ?");
      params.push(filters.estado);
    }
  }

  if (filters.cliente_id) {
    clauses.push("f.cliente_id = ?");
    params.push(parseInt(filters.cliente_id, 10));
  }

  if (filters.numero) {
    // Compatibilidad para búsqueda tanto del string final o el constructo original
    clauses.push('(f.numero LIKE ? OR CONCAT("FAC-", LPAD(f.id, 4, "0")) LIKE ?)');
    params.push(`%${filters.numero}%`, `%${filters.numero}%`);
  }

  if (filters.search) {
    clauses.push(`(
      c.nombre LIKE ?
      OR u.nombre LIKE ?
      OR f.numero LIKE ?
      OR CONCAT("FAC-", LPAD(f.id, 4, "0")) LIKE ?
    )`);
    params.push(`%${filters.search}%`, `%${filters.search}%`, `%${filters.search}%`, `%${filters.search}%`);
  }

  if (filters.fecha_desde) {
    clauses.push("DATE(f.creado_en) >= ?");
    params.push(filters.fecha_desde);
  }

  if (filters.fecha_hasta) {
    clauses.push("DATE(f.creado_en) <= ?");
    params.push(filters.fecha_hasta);
  }

  return {
    where: clauses.length ? `WHERE ${clauses.join(" AND ")}` : "",
    params,
  };
}

/**
 * Extrae la consolidación paginada de facturas en base a filtros en tiempo real.
 * @param {Object} args - Argumentos de paginación y filtros.
 * @returns {Promise<Array>}
 */
async function findAll({
  limit,
  offset,
  sort,
  order,
  search,
  estado,
  cliente_id,
  numero,
  fecha_desde,
  fecha_hasta,
  origen,
}) {
  const sortCol = SORT_MAP[sort] || "f.id";
  const safeOrder = String(order || "").toUpperCase() === "DESC" ? "DESC" : "ASC";
  const safeLimit = Math.max(1, parseInt(limit, 10)) || 20;
  const safeOffset = Math.max(0, parseInt(offset, 10)) || 0;
  const { where, params } = buildFilters({ search, estado, cliente_id, numero, fecha_desde, fecha_hasta, origen });

  const [rows] = await db.pool.query(
    `SELECT f.*, c.nombre AS cliente_nombre, u.nombre AS usuario_nombre,
            COALESCE((SELECT SUM(p.monto) FROM pago p WHERE p.factura_id = f.id AND p.estado = 'ACTIVO'), 0) AS total_pagado,
            f.total - COALESCE((SELECT SUM(p.monto) FROM pago p WHERE p.factura_id = f.id AND p.estado = 'ACTIVO'), 0) AS saldo_pendiente
     FROM factura f
     JOIN cliente c ON f.cliente_id = c.id
     JOIN usuario u ON f.usuario_id = u.id
     ${where}
     ORDER BY ${sortCol} ${safeOrder} LIMIT ? OFFSET ?`,
    [...params, safeLimit, safeOffset],
  );
  return rows;
}

/**
 * Cuenta transaccionalmente los registros para determinar las páginas exactas de UI.
 * @param {Object} filters - Filtros de conteo base.
 * @returns {Promise<number>}
 */
async function count(filters = {}) {
  const { where, params } = buildFilters(filters);
  const [rows] = await db.pool.query(
    `SELECT COUNT(*) AS total
     FROM factura f
     JOIN cliente c ON f.cliente_id = c.id
     JOIN usuario u ON f.usuario_id = u.id
     ${where}`,
    params,
  );
  return rows[0].total;
}

/**
 * Inspecciona los saldos en tiempo real y vinculaciones de una factura específica.
 * @param {number} id - PK de factura.
 * @returns {Promise<Object|null>}
 */
async function findById(id) {
  const [rows] = await db.pool.execute(
    `SELECT f.*, c.nombre AS cliente_nombre, c.numero_documento AS cliente_documento, c.email AS cliente_email, c.telefono AS cliente_telefono,
            u.nombre AS usuario_nombre,
            COALESCE((SELECT SUM(p.monto) FROM pago p WHERE p.factura_id = f.id AND p.estado = 'ACTIVO'), 0) AS total_pagado,
            f.total - COALESCE((SELECT SUM(p.monto) FROM pago p WHERE p.factura_id = f.id AND p.estado = 'ACTIVO'), 0) AS saldo_pendiente
     FROM factura f
     JOIN cliente c ON f.cliente_id = c.id
     JOIN usuario u ON f.usuario_id = u.id
     WHERE f.id = ?`,
    [id],
  );
  return rows[0] || null;
}

/**
 * Descubre el consolidado físico de los ítems de factura.
 * @param {number} facturaId - FK.
 * @returns {Promise<Array>} Listado de detalles atajando catálogo general.
 */
async function findDetalles(facturaId) {
  const [rows] = await db.pool.execute(
    `SELECT df.*, p.nombre AS producto_nombre, p.sku AS producto_sku, a.nombre AS almacen_nombre
     FROM detalle_factura df
     JOIN producto p ON df.producto_id = p.id
     JOIN almacen a ON df.almacen_id = a.id
     WHERE df.factura_id = ?
     ORDER BY df.id ASC`,
    [facturaId],
  );
  return rows;
}

/**
 * Apertura formal de un registro transaccional para evitar facturas volátiles.
 * Regla Periodo: Asegura inserciones sólo sobre un mes financiero activo.
 * @param {number} clienteId - Id.
 * @param {number} usuarioId - Responsable.
 * @returns {Promise<number>} Internal ID insertado.
 */
async function create(clienteId, usuarioId) {
  await ensurePeriodoAbiertoByDate(new Date());
  const [result] = await db.pool.execute(
    "INSERT INTO factura (numero, cliente_id, usuario_id, estado, es_pos) VALUES (?, ?, ?, 'BORRADOR', 0)",
    [buildTempFacturaNumero(), clienteId, usuarioId],
  );
  await assignNumero(result.insertId);
  return result.insertId;
}

/**
 * Asigna el identificador canónico comercial luego de insertar la fila base.
 * @param {number} id - ID PK.
 * @param {import('mysql2/promise').Connection} connection - Conexión de pool.
 * @returns {Promise<string>} Número asigando.
 */
async function assignNumero(id, connection = db.pool) {
  const numero = await buildFacturaNumero(id, connection);
  await connection.execute("UPDATE factura SET numero = ? WHERE id = ?", [numero, id]);
  return numero;
}

/**
 * Envío al procedimiento almacenado para construir la factura atómicamente evitando overhead.
 * @param {Object} params - Datos empaquetados.
 */
async function crearFactura(params) {
  await ensurePeriodoAbiertoByDate(new Date());
  // Mantener fallback por si otros endpoints lo necesitan
  const [rows] = await db.pool.execute("CALL sp_crear_factura(?, ?, ?, ?)", [
    params.cliente_id,
    params.usuario_id,
    params.motivo || null,
    JSON.stringify(params.detalles),
  ]);
  const result = rows[0][0];
  if (result?.factura_id) {
    const numero = await assignNumero(result.factura_id);
    return { ...result, numero_factura: numero };
  }
  return result;
}

/**
 * Alias de acceso para el procedimiento de facturación (Backward Compatibility).
 */
async function callCrearFactura(params) {
  return crearFactura(params);
}

/**
 * Agrega un línea de producto a un documento abierto preservando la coherencia en cierres.
 * @param {import('mysql2/promise').Connection} connection - Conexión.
 * @param {Object} data - Modelo base del ítem.
 */
async function addDetalle(connection, data) {
  await ensureFacturaPeriodoAbiertoById(data.factura_id, connection);
  const [result] = await connection.execute(
    "INSERT INTO detalle_factura (factura_id, producto_id, almacen_id, cantidad, precio_unitario, impuesto_porcentaje) VALUES (?, ?, ?, ?, 0, 0)",
    [data.factura_id, data.producto_id, data.almacen_id, data.cantidad],
  );
  return result.insertId;
}

/**
 * Remueve un línea de producto específica controlando el mes financiero en la conexión actia.
 * @param {import('mysql2/promise').Connection} connection - Conexión transaccional abierta.
 * @param {number} detalleId - ID ítem.
 * @param {number} facturaId - ID maestro para cruzar validación.
 */
async function deleteDetalle(connection, detalleId, facturaId) {
  await ensureFacturaPeriodoAbiertoById(facturaId, connection);
  const [result] = await connection.execute("DELETE FROM detalle_factura WHERE id = ? AND factura_id = ?", [
    detalleId,
    facturaId,
  ]);
  return result.affectedRows > 0;
}

/**
 * Interroga sobre un ítem particular persistido.
 */
async function findDetalleById(detalleId, facturaId) {
  const [rows] = await db.pool.execute("SELECT * FROM detalle_factura WHERE id = ? AND factura_id = ?", [
    detalleId,
    facturaId,
  ]);
  return rows[0] || null;
}

/**
 * Desplaza la factura hacia un nuevo estado transaccional verificado.
 * @param {number} id - ID de la factura.
 * @param {string} estado - BORRADOR, CONFIRMADA, etc.
 */
async function updateEstado(id, estado) {
  await ensureFacturaPeriodoAbiertoById(id);
  await db.pool.execute("UPDATE factura SET estado = ? WHERE id = ?", [estado, id]);
}

/**
 * Llama al Stored Procedure de anulación nativa para restaurar stock global general.
 * @param {Object} params - Identificadores y justificación requerida.
 */
async function anularFactura(params) {
  await ensureFacturaPeriodoAbiertoById(params.factura_id);
  const [rows] = await db.pool.execute("CALL sp_anular_factura(?, ?, ?)", [
    params.factura_id,
    params.usuario_id,
    params.motivo || null,
  ]);
  return rows[0][0];
}

/**
 * Variante de anulación para arquitecturas asíncritnas donde se pasa la pool de sesión en firme.
 * @param {import('mysql2/promise').Connection} connection - Pool.
 * @param {Object} params - Metadatos de anulación.
 */
async function anularFacturaWithConnection(connection, params) {
  await ensureFacturaPeriodoAbiertoById(params.factura_id, connection);
  const [rows] = await connection.execute("CALL sp_anular_factura(?, ?, ?)", [
    params.factura_id,
    params.usuario_id,
    params.motivo || null,
  ]);
  return rows[0][0];
}

/**
 * Invoca el recálculo atómico de la sumillería arimética a nivel del SP de BD
 * para evitar colisiones lógicas tras inserciones concurrentes.
 */
async function callRecalcularTotales(connection, facturaId) {
  const [rows] = await connection.execute("CALL sp_recalcular_totales(?)", [facturaId]);
  return rows[0][0];
}

module.exports = {
  buildFacturaNumero,
  findAll,
  count,
  findById,
  findDetalles,
  create,
  assignNumero,
  crearFactura,
  callCrearFactura,
  addDetalle,
  deleteDetalle,
  findDetalleById,
  updateEstado,
  anularFactura,
  anularFacturaWithConnection,
  callRecalcularTotales,
};
