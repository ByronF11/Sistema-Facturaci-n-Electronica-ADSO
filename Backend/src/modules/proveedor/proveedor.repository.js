/**
 * @file proveedor.repository.js
 * @description Repositorio logístico para Proveedores y Acreedores.
 * Ejecuta comandos crudos y ensambla sentencias dinámicas para manejar
 * búsqueda flexible por NIT, nombre y categorización comercial.
 */

const db = require("../../config/database");

/** Vector blanqueado para salvaguardarse contra SQL-Injection mediante variables de inserción OrderBy. */
const ALLOWED_SORT = ["id", "nombre", "numero_documento", "email", "creado_en"];

/**
 * Extrae toda la lista relacional en formato tabulado y paginado.
 * Construcción dinámica de la condición WHERE.
 * @param {Object} opts - Filtros dinámicos (búsqueda ancha, limitador Categoria).
 * @returns {Promise<Array>} Set de Resultados de SQL.
 */
async function findAll({ limit, offset, sort, order, search, categoria }) {
  const col = ALLOWED_SORT.includes(sort) ? sort : "id";
  const safeOrder = String(order || "").toUpperCase() === "DESC" ? "DESC" : "ASC";

  let sql = `SELECT * FROM proveedor`;
  const params = [];
  const conditions = [];

  if (search) {
    conditions.push(`(nombre LIKE ? OR numero_documento LIKE ? OR email LIKE ?)`);
    params.push(`%${search}%`, `%${search}%`, `%${search}%`);
  }

  if (categoria) {
    conditions.push(`categoria = ?`);
    params.push(categoria);
  }

  if (conditions.length > 0) {
    sql += ` WHERE ` + conditions.join(" AND ");
  }

  const safeLimit = Math.max(1, parseInt(limit, 10)) || 20;
  const safeOffset = Math.max(0, parseInt(offset, 10)) || 0;

  sql += ` ORDER BY ${col} ${safeOrder} LIMIT ${safeLimit} OFFSET ${safeOffset}`;

  const [rows] = await db.pool.execute(sql, params);
  return rows;
}

/** Paginación abstracta de resultados sobre base proveedora actual. */
async function count({ search, categoria }) {
  let sql = "SELECT COUNT(*) AS total FROM proveedor";
  const params = [];
  const conditions = [];

  if (search) {
    conditions.push(`(nombre LIKE ? OR numero_documento LIKE ? OR email LIKE ?)`);
    params.push(`%${search}%`, `%${search}%`, `%${search}%`);
  }

  if (categoria) {
    conditions.push(`categoria = ?`);
    params.push(categoria);
  }

  if (conditions.length > 0) {
    sql += ` WHERE ` + conditions.join(" AND ");
  }

  const [rows] = await db.pool.execute(sql, params);
  return rows[0].total;
}

/** Abstracción básica nominal (Busca una sola celda primaria limitándola 1) */
async function findById(id) {
  const [rows] = await db.pool.execute(`SELECT * FROM proveedor WHERE id = ?`, [id]);
  return rows[0] || null;
}

/**
 * Estructura fundacional resolviendo Defaults e inicializaciones para Insumos,
 * tiempos de reabasto y modalidades de plazos contables.
 */
async function create(data) {
  const sql = `
    INSERT INTO proveedor (
      nombre, tipo_documento, numero_documento, dv, email, telefono, 
      direccion, ciudad, plazo_pago, banco, tipo_cuenta, numero_cuenta,
      nombre_asesor, telefono_asesor, categoria, dias_pedido
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `;

  const [result] = await db.pool.execute(sql, [
    data.nombre,
    data.tipo_documento || "NIT",
    data.numero_documento,
    data.dv || null,
    data.email,
    data.telefono || null,
    data.direccion || null,
    data.ciudad,
    data.plazo_pago || 30, // Gracia habitual
    data.banco || null,
    data.tipo_cuenta || "AHORROS",
    data.numero_cuenta || null,
    data.nombre_asesor || null,
    data.telefono_asesor || null,
    data.categoria || "INSUMOS",
    data.dias_pedido || null,
  ]);

  return result.insertId;
}

/** Motor iterativo dinámico que actualiza fracciones o la totalidad de los indicadores del acreedor. */
async function update(id, data) {
  const fields = [];
  const values = [];

  const updatableFields = [
    "nombre",
    "tipo_documento",
    "numero_documento",
    "dv",
    "email",
    "telefono",
    "direccion",
    "ciudad",
    "plazo_pago",
    "banco",
    "tipo_cuenta",
    "numero_cuenta",
    "nombre_asesor",
    "telefono_asesor",
    "categoria",
    "dias_pedido",
    "activo",
  ];

  updatableFields.forEach((field) => {
    if (data[field] !== undefined) {
      fields.push(`${field} = ?`);
      values.push(data[field]);
    }
  });

  if (fields.length === 0) return false;

  values.push(id);
  await db.pool.execute(`UPDATE proveedor SET ${fields.join(", ")} WHERE id = ?`, values);
  return true;
}

/** Expulsión pasiva legal. El proveedor jamás dejará de figurar en el histórico impreso de cierres anteriores. */
async function remove(id) {
  await db.pool.execute("UPDATE proveedor SET activo = FALSE WHERE id = ?", [id]);
}

module.exports = { findAll, count, findById, create, update, remove };
