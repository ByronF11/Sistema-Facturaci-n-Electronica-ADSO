const db = require('../../config/database');

function normalizeRole(role) {
  return String(role || '').trim().toUpperCase();
}

function normalizeUser(row) {
  if (!row) return null;

  return {
    ...row,
    rol: normalizeRole(row.rol),
    almacen_id: row.almacen_id || null,
    password: row.contrasena_hash,
    login_attempts: Number(row.intentos_fallidos || 0),
    lock_until: row.bloqueado_hasta || null,
    activo: Boolean(row.activo),
  };
}

async function findByEmail(email) {
  const [rows] = await db.pool.execute('SELECT * FROM usuario WHERE email = ? LIMIT 1', [email]);
  return normalizeUser(rows[0] || null);
}

async function findById(id) {
  const [rows] = await db.pool.execute('SELECT * FROM usuario WHERE id = ? LIMIT 1', [id]);
  return normalizeUser(rows[0] || null);
}

async function createUser(data) {
  const [result] = await db.pool.execute(
    `INSERT INTO usuario (nombre, email, contrasena_hash, rol, activo, intentos_fallidos, bloqueado_hasta)
     VALUES (?, ?, ?, ?, 1, 0, NULL)`,
    [data.nombre, data.email, data.passwordHash, normalizeRole(data.rol)],
  );

  return result.insertId;
}

async function updateAttempts(userId, attempts) {
  await db.pool.execute('UPDATE usuario SET intentos_fallidos = ? WHERE id = ?', [attempts, userId]);
}

async function updateLock(userId, attempts, lockUntil) {
  await db.pool.execute('UPDATE usuario SET intentos_fallidos = ?, bloqueado_hasta = ? WHERE id = ?', [attempts, lockUntil, userId]);
}

async function resetAttempts(userId) {
  await db.pool.execute('UPDATE usuario SET intentos_fallidos = 0, bloqueado_hasta = NULL WHERE id = ?', [userId]);
}

async function updateRefreshToken(userId, hashedToken) {
  await db.pool.execute('UPDATE usuario SET refresh_token = ? WHERE id = ?', [hashedToken, userId]);
}

async function getRefreshToken(userId) {
  const [rows] = await db.pool.execute('SELECT refresh_token FROM usuario WHERE id = ? LIMIT 1', [userId]);
  return rows[0] ? rows[0].refresh_token : null;
}

async function clearRefreshToken(userId) {
  await db.pool.execute('UPDATE usuario SET refresh_token = NULL WHERE id = ?', [userId]);
}

module.exports = {
  findByEmail,
  findById,
  createUser,
  updateAttempts,
  updateLock,
  resetAttempts,
  updateRefreshToken,
  getRefreshToken,
  clearRefreshToken,
};
