/**
 * @file cliente.repository.js
 * @description Capa de acceso a datos para la administración de clientes.
 * Realiza operaciones CRUD optimizadas sobre la tabla 'cliente', incluyendo
 * cálculos financieros para el seguimiento de deudas y saldos a favor.
 */

const db = require("../../config/database");

/** Columnas permitidas para el ordenamiento en consultas dinámicas */
const ALLOWED_SORT = ["id", "nombre", "numero_documento", "email", "created_at"];

/**
 * Obtiene una lista de clientes con métricas financieras dinámicas calculadas.
 * @param {Object} options - Parámetros de búsqueda y ordenamiento.
 * @param {number} options.limit - Cantidad máxima de registros.
 * @param {number} options.offset - Desplazamiento para paginación.
 * @param {string} options.sort - Columna de ordenamiento.
 * @param {string} options.order - Dirección del orden (ASC/DESC).
 * @param {string} options.search - Término de búsqueda para nombre, documento o email.
 * @returns {Promise<Array>} Lista de registros de cliente enriquecidos.
 */
async function findAll({ limit, offset, sort, order, search }) {
  const col = ALLOWED_SORT.includes(sort) ? sort : "id";
  const sortCol = col === "created_at" ? "c.creado_en" : `c.${col}`;
  const safeOrder = String(order || "").toUpperCase() === "DESC" ? "DESC" : "ASC";

  // SQL potente para obtener KPIs individuales de cartera por cliente
  let sql = `SELECT c.*, 
            EXISTS(SELECT 1 FROM factura f WHERE f.cliente_id = c.id) AS tieneHistorial,
            IFNULL((SELECT SUM(f.total) FROM factura f WHERE f.cliente_id = c.id AND f.estado IN ('PAGADA', 'CONFIRMADA')), 0) AS total_ventas,
            IF((SELECT COUNT(*) FROM factura f WHERE f.cliente_id = c.id AND f.estado = 'CONFIRMADA') > 0, 'DEUDOR', 'AL DIA') AS estado_financiero,
            IFNULL((SELECT SUM(csf.monto) FROM cliente_saldo_favor csf WHERE csf.cliente_id = c.id), 0) AS total_saldo_favor,
            IFNULL((SELECT SUM(csf.saldo_disponible) FROM cliente_saldo_favor csf WHERE csf.cliente_id = c.id AND csf.estado = 'ACTIVO'), 0) AS saldo_favor_disponible,
            (SELECT COUNT(*) FROM cliente_saldo_favor csf WHERE csf.cliente_id = c.id AND csf.estado = 'ACTIVO') AS saldos_favor_activos
     FROM cliente c`;
  const params = [];

  if (search) {
    sql += ` WHERE c.nombre LIKE ? OR c.numero_documento LIKE ? OR c.email LIKE ?`;
    params.push(`%${search}%`, `%${search}%`, `%${search}%`);
  }

  const safeLimit = Math.max(1, parseInt(limit, 10)) || 20;
  const safeOffset = Math.max(0, parseInt(offset, 10)) || 0;

  sql += ` ORDER BY ${sortCol} ${safeOrder} LIMIT ${safeLimit} OFFSET ${safeOffset}`;

  const [rows] = await db.pool.execute(sql, params);
  return rows;
}

/**
 * Cuenta el total de clientes registrados para propósitos de paginación.
 * @returns {Promise<number>}
 */
async function count() {
  const [rows] = await db.pool.execute("SELECT COUNT(*) AS total FROM cliente");
  return rows[0].total;
}

/**
 * Obtiene el perfil detallado de un cliente por su ID.
 * @param {number|string} id - ID del cliente.
 * @returns {Promise<Object|null>}
 */
async function findById(id) {
  const [rows] = await db.pool.execute(
    `SELECT c.*, 
            EXISTS(SELECT 1 FROM factura f WHERE f.cliente_id = c.id) AS tieneHistorial,
            IFNULL((SELECT SUM(f.total) FROM factura f WHERE f.cliente_id = c.id AND f.estado IN ('PAGADA', 'CONFIRMADA')), 0) AS total_ventas,
            IF((SELECT COUNT(*) FROM factura f WHERE f.cliente_id = c.id AND f.estado = 'CONFIRMADA') > 0, 'DEUDOR', 'AL DIA') AS estado_financiero,
            IFNULL((SELECT SUM(csf.monto) FROM cliente_saldo_favor csf WHERE csf.cliente_id = c.id), 0) AS total_saldo_favor,
            IFNULL((SELECT SUM(csf.saldo_disponible) FROM cliente_saldo_favor csf WHERE csf.cliente_id = c.id AND csf.estado = 'ACTIVO'), 0) AS saldo_favor_disponible,
            (SELECT COUNT(*) FROM cliente_saldo_favor csf WHERE csf.cliente_id = c.id AND csf.estado = 'ACTIVO') AS saldos_favor_activos
     FROM cliente c WHERE c.id = ?`,
    [id],
  );
  return rows[0] || null;
}

/**
 * Recupera el desglose de saldos a favor (Notas Crédito) vinculados al cliente.
 * @param {number|string} clienteId - ID del cliente.
 * @returns {Promise<Array>} Lista de movimientos de saldo.
 */
async function findSaldoFavorByCliente(clienteId) {
  const [rows] = await db.pool.execute(
    `SELECT
       csf.id,
       csf.cliente_id,
       csf.factura_id,
       csf.nota_credito_id,
       csf.monto,
       csf.saldo_disponible,
       csf.estado,
       csf.created_at,
       f.numero AS factura_numero,
       f.fecha_emision AS factura_fecha,
       nc.fecha AS nota_fecha,
       COALESCE(nc.motivo, 'Nota crédito') AS nota_motivo
     FROM cliente_saldo_favor csf
     LEFT JOIN factura f ON f.id = csf.factura_id
     LEFT JOIN nota_credito nc ON nc.id = csf.nota_credito_id
     WHERE csf.cliente_id = ?
     ORDER BY csf.created_at DESC, csf.id DESC`,
    [clienteId],
  );
  return rows;
}

/**
 * Inserta un nuevo cliente en la base de datos con normalización de documentos.
 * @param {Object} data - Atributos del cliente.
 * @returns {Promise<number>} ID insertado.
 */
async function create(data) {
  const [result] = await db.pool.execute(
    "INSERT INTO cliente (nombre, tipo_documento, numero_documento, email, telefono, direccion, ciudad) VALUES (?, ?, ?, ?, ?, ?, ?)",
    [
      data.nombre,
      data.tipo_documento || "NIT",
      data.numero_documento || data.documento,
      data.email || null,
      data.telefono || null,
      data.direccion || null,
      data.ciudad || null,
    ],
  );
  return result.insertId;
}

/**
 * Realiza una actualización parcial (Patch) de los campos permitidos del cliente.
 * @param {number|string} id - ID del cliente.
 * @param {Object} data - Datos a actualizar.
 * @returns {Promise<boolean>} Éxito de la operación.
 */
async function update(id, data) {
  const fields = [];
  const values = [];

  if (data.nombre !== undefined) {
    fields.push("nombre = ?");
    values.push(data.nombre);
  }
  if (data.tipo_documento !== undefined) {
    fields.push("tipo_documento = ?");
    values.push(data.tipo_documento);
  }
  if (data.numero_documento !== undefined || data.documento !== undefined) {
    fields.push("numero_documento = ?");
    values.push(data.numero_documento || data.documento);
  }
  if (data.email !== undefined) {
    fields.push("email = ?");
    values.push(data.email);
  }
  if (data.telefono !== undefined) {
    fields.push("telefono = ?");
    values.push(data.telefono);
  }
  if (data.direccion !== undefined) {
    fields.push("direccion = ?");
    values.push(data.direccion);
  }
  if (data.ciudad !== undefined) {
    fields.push("ciudad = ?");
    values.push(data.ciudad);
  }
  if (data.activo !== undefined) {
    fields.push("activo = ?");
    values.push(Boolean(data.activo) ? 1 : 0);
  }

  if (fields.length === 0) return false;

  values.push(id);
  await db.pool.execute(`UPDATE cliente SET ${fields.join(", ")} WHERE id = ?`, values);
  return true;
}

/**
 * Desactiva un cliente (Borrado lógico).
 * @param {number|string} id - ID del cliente.
 */
async function remove(id) {
  await db.pool.execute("UPDATE cliente SET activo = FALSE WHERE id = ?", [id]);
}

/**
 * Activa o desactiva manualmente la cuenta de un cliente.
 * @param {number|string} id - ID del cliente.
 * @param {boolean} status - Estado (1 para activo, 0 para inactivo).
 */
async function toggleStatus(id, status) {
  await db.pool.execute("UPDATE cliente SET activo = ? WHERE id = ?", [status ? 1 : 0, id]);
}

/**
 * Elimina físicamente el registro (Solo SUPERUSER).
 * @param {number|string} id - ID del cliente.
 */
async function hardDelete(id) {
  await db.pool.execute("DELETE FROM cliente WHERE id = ?", [id]);
}

module.exports = {
  findAll,
  count,
  findById,
  findSaldoFavorByCliente,
  create,
  update,
  remove,
  toggleStatus,
  hardDelete,
};
