/**
 * @file impuesto.repository.js
 * @description Repositorio directo sobre la entidad de 'impuesto'.
 * Centraliza las consultas del catálogo tributario, protegiendo las sentencias SQL.
 */

const db = require("../../config/database");

/** Vector de permisos nominales para el Order By evitando inyecciones SQL */
const ALLOWED_SORT = ["id", "nombre", "porcentaje", "created_at"];

/**
 * Ejecuta búsqueda y paginación sobre la tabla de impuestos.
 * @param {Object} params - Desestructuración de páginador (orden temporal u alfabético).
 * @returns {Promise<Array>} Listado devuelto.
 */
async function findAll({ limit, offset, sort, order }) {
  const col = ALLOWED_SORT.includes(sort) ? sort : "id";
  const sortCol = col === "created_at" ? "creado_en" : col;
  const safeOrder = String(order || "").toUpperCase() === "DESC" ? "DESC" : "ASC";
  const safeLimit = Math.max(1, parseInt(limit, 10)) || 20;
  const safeOffset = Math.max(0, parseInt(offset, 10)) || 0;

  const [rows] = await db.pool.execute(
    `SELECT * FROM impuesto ORDER BY ${sortCol} ${safeOrder} LIMIT ${safeLimit} OFFSET ${safeOffset}`,
  );
  return rows;
}

/**
 * Retorna la agregación total de los registros presentes en la entidad.
 * @returns {Promise<number>} Conteo escalar.
 */
async function count() {
  const [rows] = await db.pool.execute("SELECT COUNT(*) AS total FROM impuesto");
  return rows[0].total;
}

/**
 * Lectura particular de métricas base del identificador aportado.
 * @param {number|string} id - Puntero primario.
 * @returns {Promise<Object|null>}
 */
async function findById(id) {
  const [rows] = await db.pool.execute("SELECT * FROM impuesto WHERE id = ?", [id]);
  return rows[0] || null;
}

/**
 * Inserción estándar de parámetros de un nuevo impuesto.
 * @param {Object} data - Diccionario parametrizado.
 * @returns {Promise<number>} ID asignado tras COMMIT implícito.
 */
async function create(data) {
  const [result] = await db.pool.execute("INSERT INTO impuesto (nombre, porcentaje, activo) VALUES (?, ?, ?)", [
    data.nombre,
    data.porcentaje,
    data.activo !== undefined ? (data.activo ? 1 : 0) : 1,
  ]);
  return result.insertId;
}

/**
 * Modificación transaccional (Patch) para datos existentes en BD.
 * @param {number|string} id - Objetivo.
 * @param {Object} data - Campos a enviar.
 * @returns {Promise<boolean>} Evaluador si hubieron cambios generados.
 */
async function update(id, data) {
  const fields = [];
  const values = [];

  if (data.nombre !== undefined) {
    fields.push("nombre = ?");
    values.push(data.nombre);
  }
  if (data.porcentaje !== undefined) {
    fields.push("porcentaje = ?");
    values.push(data.porcentaje);
  }
  if (data.activo !== undefined) {
    fields.push("activo = ?");
    values.push(data.activo);
  }
  if (fields.length === 0) return false;

  values.push(id);
  await db.pool.execute(`UPDATE impuesto SET ${fields.join(", ")} WHERE id = ?`, values);
  return true;
}

/**
 * Retiro de visibilidad operativa (Soft-delete en BD).
 * @param {number|string} id - Llave primaria.
 */
async function remove(id) {
  await db.pool.execute("UPDATE impuesto SET activo = FALSE WHERE id = ?", [id]);
}

/**
 * Fuerza estatus binario específico para apagar reglas transaccionales de impuesto.
 * @param {number|string} id - Llave primaria.
 * @param {boolean} status - 1 o 0.
 */
async function toggleStatus(id, status) {
  await db.pool.execute("UPDATE impuesto SET activo = ? WHERE id = ?", [status ? 1 : 0, id]);
}

/**
 * Anulación irrevocable de base de datos para administradores principales.
 * @param {number|string} id - Llave eliminable de modo duro.
 */
async function hardDelete(id) {
  await db.pool.execute("DELETE FROM impuesto WHERE id = ?", [id]);
}

module.exports = { findAll, count, findById, create, update, remove, toggleStatus, hardDelete };
