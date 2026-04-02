/**
 * @file usuario.repository.js
 * @description Repositorio de Persistencia (DB) para la cuenta primaria de accesos (Operarios/Cajeros/Gerentes).
 */

const db = require("../../config/database");

const ALLOWED_SORT = ["id", "nombre", "email", "rol", "created_at"];

function normalizeRole(role) {
  return String(role || "").trim().toUpperCase();
}

/** Resuelve extracción tabular por lotes resguardando la paginación. */
async function findAll({ limit, offset, sort, order }) {
  const col = ALLOWED_SORT.includes(sort) ? sort : "id";
  const sortCol = col === "created_at" ? "creado_en" : col;
  const safeOrder = String(order || "").toUpperCase() === "DESC" ? "DESC" : "ASC";
  const safeLimit = Math.max(1, parseInt(limit, 10)) || 20;
  const safeOffset = Math.max(0, parseInt(offset, 10)) || 0;

  const [rows] = await db.pool.execute(
    `SELECT id, nombre, email, rol, activo, almacen_id, creado_en AS created_at, actualizado_en AS updated_at
     FROM usuario ORDER BY ${sortCol} ${safeOrder} LIMIT ${safeLimit} OFFSET ${safeOffset}`,
  );
  return rows.map((u) => ({ ...u, rol: normalizeRole(u.rol) }));
}

/** Agregación volumétrica. */
async function count() {
  const [rows] = await db.pool.execute("SELECT COUNT(*) AS total FROM usuario");
  return rows[0].total;
}

/** Búsqueda primaria excluyendo proyecciones de contraseña hash por seguridad. */
async function findById(id) {
  const [rows] = await db.pool.execute(
    "SELECT id, nombre, email, rol, activo, almacen_id, creado_en AS created_at, actualizado_en AS updated_at FROM usuario WHERE id = ?",
    [id],
  );
  if (!rows[0]) return null;
  return { ...rows[0], rol: normalizeRole(rows[0].rol) };
}

/** Instanciación SQL básica (Registro). */
async function create(data) {
  const [result] = await db.pool.execute(
    "INSERT INTO usuario (nombre, email, contrasena_hash, rol) VALUES (?, ?, ?, ?)",
    [data.nombre, data.email, data.password, normalizeRole(data.rol)],
  );
  return result.insertId;
}

/** Motor iterativo dinámico que actualiza fracciones o la totalidad de los datos del individuo. */
async function update(id, data) {
  const fields = [];
  const values = [];

  if (data.nombre !== undefined) {
    fields.push("nombre = ?");
    values.push(data.nombre);
  }
  if (data.email !== undefined) {
    fields.push("email = ?");
    values.push(data.email);
  }
  if (data.password !== undefined) {
    fields.push("contrasena_hash = ?");
    values.push(data.password);
  }
  if (data.rol !== undefined) {
    fields.push("rol = ?");
    values.push(normalizeRole(data.rol));
  }
  if (data.almacen_id !== undefined) {
    fields.push("almacen_id = ?");
    values.push(data.almacen_id);
  }
  if (data.activo !== undefined) {
    fields.push("activo = ?");
    values.push(data.activo);
  }

  if (fields.length === 0) return false;

  values.push(id);
  await db.pool.execute(`UPDATE usuario SET ${fields.join(", ")} WHERE id = ?`, values);
  return true;
}

/** Supresión blanda pasiva (Inactivado de Credencial, sobrevive metadata SQL). */
async function remove(id) {
  await db.pool.execute("UPDATE usuario SET activo = FALSE WHERE id = ?", [id]);
}

/** Supresión física irreversible (Requiere SUPERUSUARIO y no tener ataduras transaccionales foráneas). */
async function hardDelete(id) {
  await db.pool.execute("DELETE FROM usuario WHERE id = ?", [id]);
}

/** Conmutador eléctrico (Activado/Suspensión) expreso. */
async function toggleStatus(id, status) {
  await db.pool.execute("UPDATE usuario SET activo = ? WHERE id = ?", [status ? 1 : 0, id]);
}

/** Útil para inicio de sesión en módulo Auth (Aislamiento de Login). */
async function findByEmail(email) {
  const [rows] = await db.pool.execute("SELECT id, rol FROM usuario WHERE email = ?", [email]);
  if (!rows[0]) return null;
  return { ...rows[0], rol: normalizeRole(rows[0].rol) };
}

/** Traspaso relacional de trabajadores hacia bodegas y centros administrativos en lote. */
async function updateAlmacenAssignment(almacenId, userIds) {
  await db.pool.execute("UPDATE usuario SET almacen_id = NULL WHERE almacen_id = ?", [almacenId]);

  if (userIds && userIds.length > 0) {
    const placeholders = userIds.map(() => "?").join(",");
    await db.pool.execute(`UPDATE usuario SET almacen_id = ? WHERE id IN (${placeholders})`, [almacenId, ...userIds]);
  }
}

module.exports = {
  findAll,
  count,
  findById,
  create,
  update,
  remove,
  hardDelete,
  toggleStatus,
  findByEmail,
  updateAlmacenAssignment,
};
