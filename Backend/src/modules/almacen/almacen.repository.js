/**
 * @file almacen.repository.js
 * @description Capa de acceso a datos para la entidad Almacén.
 * Realiza las operaciones SQL directas sobre la base de datos MySQL,
 * incluyendo consultas complejas con agregación JSON para el personal vinculado.
 */

const db = require("../../config/database");

/**
 * Columnas permitidas para el ordenamiento dinámico.
 * Previene ataques de inyección SQL en la cláusula ORDER BY.
 */
const ALLOWED_SORT = [
  "id",
  "nombre",
  "ubicacion",
  "direccion",
  "ciudad",
  "encargado",
  "telefono_contacto",
  "personal",
  "id_usuario_encargado",
  "created_at",
];

/**
 * Normaliza el ID del encargado asegurando que sea un número válido.
 * @param {any} value - Valor de entrada.
 * @returns {number|null}
 */
const normalizeEncargadoId = (value) => {
  if (value === undefined || value === null || value === "") return null;
  if (Array.isArray(value)) return value.length ? Number(value[0]) : null;
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      if (Array.isArray(parsed)) return parsed.length ? Number(parsed[0]) : null;
      if (parsed !== null && parsed !== undefined) return Number(parsed);
    } catch (e) {
      const num = Number(value);
      return Number.isFinite(num) ? num : null;
    }
  }
  return null;
};

/**
 * Recupera una lista de almacenes con soporte de paginación y ordenamiento.
 * Incluye una subconsulta para obtener el personal activo en formato JSON.
 * @param {Object} params - Parámetros de consulta (limit, offset, sort, order).
 * @returns {Promise<Array>} Lista de almacenes.
 */
async function findAll({ limit, offset, sort, order }) {
  const col = ALLOWED_SORT.includes(sort) ? sort : "id";
  const sortCol = col === "created_at" ? "a.creado_en" : `a.${col}`;
  const safeOrder = String(order || "").toUpperCase() === "DESC" ? "DESC" : "ASC";
  const safeLimit = Math.max(1, parseInt(limit, 10)) || 20;
  const safeOffset = Math.max(0, parseInt(offset, 10)) || 0;

  const [rows] = await db.pool.execute(
    `SELECT a.*, 
      (SELECT JSON_ARRAYAGG(JSON_OBJECT('id', u.id, 'nombre', u.nombre, 'rol', u.rol))
       FROM usuario u 
       WHERE u.almacen_id = a.id AND u.activo = 1) as personal
     FROM almacen a 
     ORDER BY ${sortCol} ${safeOrder} LIMIT ${safeLimit} OFFSET ${safeOffset}`,
  );
  return rows;
}

/**
 * Cuenta el total de almacenes registrados para la paginación.
 * @returns {Promise<number>}
 */
async function count() {
  const [rows] = await db.pool.execute("SELECT COUNT(*) AS total FROM almacen");
  return rows[0].total;
}

/**
 * Busca un almacén por su ID, incluyendo el detalle de su personal vinculado.
 * @param {number|string} id - ID del almacén.
 * @returns {Promise<Object|null>}
 */
async function findById(id) {
  const [rows] = await db.pool.execute(
    `SELECT a.*, 
      (SELECT JSON_ARRAYAGG(JSON_OBJECT('id', u.id, 'nombre', u.nombre, 'rol', u.rol))
       FROM usuario u 
       WHERE u.almacen_id = a.id AND u.activo = 1) as personal
     FROM almacen a WHERE a.id = ?`,
    [id],
  );
  return rows[0] || null;
}

/**
 * Inserta un nuevo registro de almacén en la base de datos.
 * @param {Object} data - Datos del almacén.
 * @returns {Promise<number>} ID del registro insertado.
 */
async function create(data) {
  const [result] = await db.pool.execute(
    "INSERT INTO almacen (codigo, nombre, ubicacion, direccion, ciudad, encargado, telefono_contacto, personal, id_usuario_encargado, usuario_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
    [
      data.codigo || null,
      data.nombre,
      data.ubicacion || null,
      data.direccion || null,
      data.ciudad || null,
      data.encargado || null,
      data.telefono_contacto || null,
      data.personal || null,
      normalizeEncargadoId(data.id_usuario_encargado),
      data.usuario_id || null,
    ],
  );
  return result.insertId;
}

/**
 * Actualiza parcialmente un registro de almacén.
 * @param {number|string} id - ID del almacén.
 * @param {Object} data - Campos a actualizar.
 * @returns {Promise<boolean>}
 */
async function update(id, data) {
  const fields = [];
  const values = [];

  // Mapeo dinámico de campos para la cláusula SET
  if (data.nombre !== undefined) {
    fields.push("nombre = ?");
    values.push(data.nombre);
  }
  if (data.ubicacion !== undefined) {
    fields.push("ubicacion = ?");
    values.push(data.ubicacion);
  }
  if (data.direccion !== undefined) {
    fields.push("direccion = ?");
    values.push(data.direccion);
  }
  if (data.ciudad !== undefined) {
    fields.push("ciudad = ?");
    values.push(data.ciudad);
  }
  if (data.encargado !== undefined) {
    fields.push("encargado = ?");
    values.push(data.encargado);
  }
  if (data.telefono_contacto !== undefined) {
    fields.push("telefono_contacto = ?");
    values.push(data.telefono_contacto);
  }
  if (data.personal !== undefined) {
    fields.push("personal = ?");
    values.push(data.personal);
  }
  if (data.id_usuario_encargado !== undefined) {
    fields.push("id_usuario_encargado = ?");
    values.push(normalizeEncargadoId(data.id_usuario_encargado));
  }
  if (data.usuario_id !== undefined) {
    fields.push("usuario_id = ?");
    values.push(data.usuario_id);
  }
  if (data.activo !== undefined) {
    fields.push("activo = ?");
    values.push(data.activo);
  }

  if (fields.length === 0) return false;

  values.push(id);
  await db.pool.execute(`UPDATE almacen SET ${fields.join(", ")} WHERE id = ?`, values);
  return true;
}

/**
 * Realiza una inactivación lógica (Soft Delete) del almacén.
 * @param {number|string} id - ID del almacén.
 */
async function remove(id) {
  await db.pool.execute("UPDATE almacen SET activo = FALSE WHERE id = ?", [id]);
}

/**
 * Cambia el estado de activación de un almacén.
 * @param {number|string} id - ID del almacén.
 * @param {boolean|number} status - Nuevo estado (0 o 1).
 */
async function toggleStatus(id, status) {
  await db.pool.execute("UPDATE almacen SET activo = ? WHERE id = ?", [status ? 1 : 0, id]);
}

/**
 * Elimina definitivamente un registro de almacén (Hard Delete).
 * @param {number|string} id - ID del almacén.
 */
async function hardDelete(id) {
  await db.pool.execute("DELETE FROM almacen WHERE id = ?", [id]);
}

module.exports = { findAll, count, findById, create, update, remove, toggleStatus, hardDelete };

