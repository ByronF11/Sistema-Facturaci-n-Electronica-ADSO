/**
 * @file seguridad.repository.js
 * @description Repositorio centralizado para el motor RBAC (Role-Based Access Control).
 * Contiene lógicas exclusivas para el auto-poblado (seeding) y consultas jerárquicas
 * profundas requeridas para los middleware de seguridad global (Token scopes).
 */

const db = require("../../config/database");
const { ROLE_CATALOG, PERMISSION_CATALOG, ROLE_PERMISSION_RELATIONS } = require("../../core/securityCatalog");

function normalizeCode(value) {
  return String(value || "")
    .trim()
    .toUpperCase();
}

function normalizeRoleRow(row) {
  if (!row) return null;
  return {
    id: Number(row.id),
    codigo: normalizeCode(row.codigo),
    nombre: row.nombre,
    descripcion: row.descripcion || "",
    activo: Boolean(row.activo),
    protegido: Boolean(row.protegido),
    created_at: row.created_at,
    updated_at: row.updated_at,
    permisos_count: row.permisos_count !== undefined ? Number(row.permisos_count) : undefined,
    usuarios_count: row.usuarios_count !== undefined ? Number(row.usuarios_count) : undefined,
  };
}

function normalizePermissionRow(row) {
  if (!row) return null;
  return {
    id: Number(row.id),
    codigo: row.codigo,
    nombre: row.nombre,
    descripcion: row.descripcion || "",
    modulo: row.modulo,
    activo: Boolean(row.activo),
    protegido: Boolean(row.protegido),
    created_at: row.created_at,
    updated_at: row.updated_at,
    roles_count: row.roles_count !== undefined ? Number(row.roles_count) : undefined,
  };
}

/**
 * Iterador "Upsert": Trata de sobreescribir denominaciones nativas pre-cargadas.
 * Garantiza que la instalación básica (SUPERUSUARIO, ADMIN) jamás sea corrompida.
 */
async function upsertBuiltInRoles(connection) {
  for (const role of ROLE_CATALOG) {
    await connection.execute(
      `INSERT INTO rol (codigo, nombre, descripcion, activo, protegido)
       VALUES (?, ?, ?, 1, ?)
       ON DUPLICATE KEY UPDATE
         nombre = VALUES(nombre),
         descripcion = VALUES(descripcion),
         protegido = VALUES(protegido)`,
      [normalizeCode(role.codigo), role.nombre, role.descripcion, role.protegido ? 1 : 0],
    );
  }
}

async function upsertBuiltInPermissions(connection) {
  for (const permission of PERMISSION_CATALOG) {
    await connection.execute(
      `INSERT INTO permiso (codigo, nombre, descripcion, modulo, activo, protegido)
       VALUES (?, ?, ?, ?, 1, ?)
       ON DUPLICATE KEY UPDATE
         nombre = VALUES(nombre),
         descripcion = VALUES(descripcion),
         modulo = VALUES(modulo),
         protegido = VALUES(protegido)`,
      [
        permission.codigo,
        permission.nombre,
        permission.descripcion,
        permission.modulo,
        permission.protegido ? 1 : 0,
      ],
    );
  }
}

async function syncBuiltInRolePermissions(connection) {
  await connection.execute(
    `DELETE rp
     FROM rol_permiso rp
     INNER JOIN rol r ON r.id = rp.rol_id
     INNER JOIN permiso p ON p.id = rp.permiso_id
     WHERE r.protegido = 1 AND p.protegido = 1`,
  );

  for (const relation of ROLE_PERMISSION_RELATIONS) {
    await connection.execute(
      `INSERT INTO rol_permiso (rol_id, permiso_id)
       SELECT r.id, p.id
       FROM rol r
       INNER JOIN permiso p ON p.codigo = ?
       WHERE r.codigo = ?
       ON DUPLICATE KEY UPDATE rol_id = rol_id`,
      [relation.permisoCodigo, normalizeCode(relation.rolCodigo)],
    );
  }
}

async function seedUserPrimaryRoles(connection) {
  await connection.execute(
    `INSERT INTO usuario_rol (usuario_id, rol_id, es_principal)
     SELECT u.id, r.id, 1
     FROM usuario u
     INNER JOIN rol r ON r.codigo = (UPPER(CONVERT(u.rol USING utf8mb4)) COLLATE utf8mb4_unicode_ci)
     LEFT JOIN usuario_rol ur ON ur.usuario_id = u.id AND ur.rol_id = r.id
     WHERE ur.id IS NULL`,
  );

  await connection.execute(
    `UPDATE usuario_rol ur
     INNER JOIN usuario u ON u.id = ur.usuario_id
     INNER JOIN rol r ON r.id = ur.rol_id
     SET ur.es_principal = CASE
       WHEN (UPPER(CONVERT(u.rol USING utf8mb4)) COLLATE utf8mb4_unicode_ci) = r.codigo THEN 1
       ELSE ur.es_principal
     END`,
  );
}

/**
 * Core Engine StartUp: Sincronizador Atómico en Base de Datos de los Permisos y Catalizadores de Seguridad.
 * Lanza una cascada secuencial forzando a DB a re-absorber los objetos `.protegido` 
 * definidos directamente en hardware de NodeJS (memoria dura).
 */
async function syncCatalog() {
  const connection = await db.getConnection();

  try {
    await connection.beginTransaction();
    await upsertBuiltInRoles(connection);
    await upsertBuiltInPermissions(connection);
    await syncBuiltInRolePermissions(connection);
    await seedUserPrimaryRoles(connection);
    await connection.commit();
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

async function getRoleByCode(codigo, connection = db.pool) {
  const executor = connection.execute.bind(connection);
  const [rows] = await executor(
    `SELECT id, codigo, nombre, descripcion, activo, protegido, creado_en AS created_at, actualizado_en AS updated_at
     FROM rol WHERE codigo = ? LIMIT 1`,
    [normalizeCode(codigo)],
  );
  return normalizeRoleRow(rows[0] || null);
}

async function getRoleById(id, connection = db.pool) {
  const executor = connection.execute.bind(connection);
  const [rows] = await executor(
    `SELECT
       r.id,
       r.codigo,
       r.nombre,
       r.descripcion,
       r.activo,
       r.protegido,
       r.creado_en AS created_at,
       r.actualizado_en AS updated_at,
       COUNT(DISTINCT rp.permiso_id) AS permisos_count,
       COUNT(DISTINCT ur.usuario_id) AS usuarios_count
     FROM rol r
     LEFT JOIN rol_permiso rp ON rp.rol_id = r.id
     LEFT JOIN usuario_rol ur ON ur.rol_id = r.id
     WHERE r.id = ?
     GROUP BY r.id`,
    [id],
  );
  return normalizeRoleRow(rows[0] || null);
}

async function listRoles() {
  const [rows] = await db.pool.execute(
    `SELECT
       r.id,
       r.codigo,
       r.nombre,
       r.descripcion,
       r.activo,
       r.protegido,
       r.creado_en AS created_at,
       r.actualizado_en AS updated_at,
       COUNT(DISTINCT rp.permiso_id) AS permisos_count,
       COUNT(DISTINCT ur.usuario_id) AS usuarios_count
     FROM rol r
     LEFT JOIN rol_permiso rp ON rp.rol_id = r.id
     LEFT JOIN usuario_rol ur ON ur.rol_id = r.id
     GROUP BY r.id
     ORDER BY r.protegido DESC, r.nombre ASC`,
  );
  return rows.map(normalizeRoleRow);
}

async function createRole(data) {
  const [result] = await db.pool.execute(
    `INSERT INTO rol (codigo, nombre, descripcion, activo, protegido)
     VALUES (?, ?, ?, ?, ?)`,
    [
      normalizeCode(data.codigo),
      data.nombre,
      data.descripcion || null,
      data.activo ? 1 : 0,
      data.protegido ? 1 : 0,
    ],
  );
  return result.insertId;
}

async function updateRole(id, data) {
  const fields = [];
  const values = [];

  if (data.codigo !== undefined) {
    fields.push("codigo = ?");
    values.push(normalizeCode(data.codigo));
  }
  if (data.nombre !== undefined) {
    fields.push("nombre = ?");
    values.push(data.nombre);
  }
  if (data.descripcion !== undefined) {
    fields.push("descripcion = ?");
    values.push(data.descripcion || null);
  }
  if (data.activo !== undefined) {
    fields.push("activo = ?");
    values.push(data.activo ? 1 : 0);
  }
  if (data.protegido !== undefined) {
    fields.push("protegido = ?");
    values.push(data.protegido ? 1 : 0);
  }

  if (fields.length === 0) return false;

  values.push(id);
  await db.pool.execute(`UPDATE rol SET ${fields.join(", ")} WHERE id = ?`, values);
  return true;
}

async function softDeleteRole(id) {
  await db.pool.execute("UPDATE rol SET activo = 0 WHERE id = ?", [id]);
}

async function countUsersByRoleId(id) {
  const [rows] = await db.pool.execute("SELECT COUNT(*) AS total FROM usuario_rol WHERE rol_id = ?", [id]);
  return Number(rows[0]?.total || 0);
}

async function countUsersByRoleCode(codigo) {
  const [rows] = await db.pool.execute(
    `SELECT COUNT(DISTINCT ur.usuario_id) AS total
     FROM usuario_rol ur
     INNER JOIN rol r ON r.id = ur.rol_id
     WHERE r.codigo = ?`,
    [normalizeCode(codigo)]
  );
  return Number(rows[0]?.total || 0);
}

async function getPermissionByCode(codigo, connection = db.pool) {
  const executor = connection.execute.bind(connection);
  const [rows] = await executor(
    `SELECT id, codigo, nombre, descripcion, modulo, activo, protegido, creado_en AS created_at, actualizado_en AS updated_at
     FROM permiso WHERE codigo = ? LIMIT 1`,
    [codigo],
  );
  return normalizePermissionRow(rows[0] || null);
}

async function getPermissionById(id, connection = db.pool) {
  const executor = connection.execute.bind(connection);
  const [rows] = await executor(
    `SELECT
       p.id,
       p.codigo,
       p.nombre,
       p.descripcion,
       p.modulo,
       p.activo,
       p.protegido,
       p.creado_en AS created_at,
       p.actualizado_en AS updated_at,
       COUNT(DISTINCT rp.rol_id) AS roles_count
     FROM permiso p
     LEFT JOIN rol_permiso rp ON rp.permiso_id = p.id
     WHERE p.id = ?
     GROUP BY p.id`,
    [id],
  );
  return normalizePermissionRow(rows[0] || null);
}

async function listPermissions() {
  const [rows] = await db.pool.execute(
    `SELECT
       p.id,
       p.codigo,
       p.nombre,
       p.descripcion,
       p.modulo,
       p.activo,
       p.protegido,
       p.creado_en AS created_at,
       p.actualizado_en AS updated_at,
       COUNT(DISTINCT rp.rol_id) AS roles_count
     FROM permiso p
     LEFT JOIN rol_permiso rp ON rp.permiso_id = p.id
     GROUP BY p.id
     ORDER BY p.protegido DESC, p.modulo ASC, p.nombre ASC`,
  );
  return rows.map(normalizePermissionRow);
}

async function createPermission(data) {
  const [result] = await db.pool.execute(
    `INSERT INTO permiso (codigo, nombre, descripcion, modulo, activo, protegido)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [data.codigo, data.nombre, data.descripcion || null, data.modulo, data.activo ? 1 : 0, data.protegido ? 1 : 0],
  );
  return result.insertId;
}

async function updatePermission(id, data) {
  const fields = [];
  const values = [];

  if (data.codigo !== undefined) {
    fields.push("codigo = ?");
    values.push(data.codigo);
  }
  if (data.nombre !== undefined) {
    fields.push("nombre = ?");
    values.push(data.nombre);
  }
  if (data.descripcion !== undefined) {
    fields.push("descripcion = ?");
    values.push(data.descripcion || null);
  }
  if (data.modulo !== undefined) {
    fields.push("modulo = ?");
    values.push(data.modulo);
  }
  if (data.activo !== undefined) {
    fields.push("activo = ?");
    values.push(data.activo ? 1 : 0);
  }
  if (data.protegido !== undefined) {
    fields.push("protegido = ?");
    values.push(data.protegido ? 1 : 0);
  }

  if (fields.length === 0) return false;

  values.push(id);
  await db.pool.execute(`UPDATE permiso SET ${fields.join(", ")} WHERE id = ?`, values);
  return true;
}

async function softDeletePermission(id) {
  await db.pool.execute("UPDATE permiso SET activo = 0 WHERE id = ?", [id]);
}

/**
 * Intercesor de Seguridad: Cruce relacional para descubrir la constelación de roles que ha sido
 * incrustada a un único Administrador o Empleado, catalogada por "Prioridad" (es_principal).
 */
async function getUserRoles(userId) {
  const [rows] = await db.pool.execute(
    `SELECT
       ur.id AS assignment_id,
       ur.es_principal,
       r.id,
       r.codigo,
       r.nombre,
       r.descripcion,
       r.activo,
       r.protegido,
       r.creado_en AS created_at,
       r.actualizado_en AS updated_at
     FROM usuario_rol ur
     INNER JOIN rol r ON r.id = ur.rol_id
     WHERE ur.usuario_id = ?
     ORDER BY ur.es_principal DESC, r.nombre ASC`,
    [userId],
  );

  return rows.map((row) => ({
    ...normalizeRoleRow(row),
    assignment_id: Number(row.assignment_id),
    es_principal: Boolean(row.es_principal),
  }));
}

async function getRolePermissions(roleId) {
  const [rows] = await db.pool.execute(
    `SELECT
       rp.id AS assignment_id,
       p.id,
       p.codigo,
       p.nombre,
       p.descripcion,
       p.modulo,
       p.activo,
       p.protegido,
       p.creado_en AS created_at,
       p.actualizado_en AS updated_at
     FROM rol_permiso rp
     INNER JOIN permiso p ON p.id = rp.permiso_id
     WHERE rp.rol_id = ?
     ORDER BY p.modulo ASC, p.nombre ASC`,
    [roleId],
  );

  return rows.map((row) => ({
    ...normalizePermissionRow(row),
    assignment_id: Number(row.assignment_id),
  }));
}

async function assignRoleToUser(userId, roleId, options = {}) {
  const connection = await db.getConnection();

  try {
    await connection.beginTransaction();

    const [existingRows] = await connection.execute(
      "SELECT id, es_principal FROM usuario_rol WHERE usuario_id = ? AND rol_id = ? LIMIT 1",
      [userId, roleId],
    );

    if (options.principal) {
      await connection.execute("UPDATE usuario_rol SET es_principal = 0 WHERE usuario_id = ?", [userId]);
    }

    if (existingRows.length === 0) {
      await connection.execute(
        `INSERT INTO usuario_rol (usuario_id, rol_id, es_principal)
         VALUES (?, ?, ?)`,
        [userId, roleId, options.principal ? 1 : 0],
      );
    } else if (options.principal) {
      await connection.execute(
        "UPDATE usuario_rol SET es_principal = 1 WHERE usuario_id = ? AND rol_id = ?",
        [userId, roleId],
      );
    }

    if (options.syncPrimaryRole) {
      await connection.execute("UPDATE usuario SET rol = ? WHERE id = ?", [normalizeCode(options.syncPrimaryRole), userId]);
    }

    await connection.commit();
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

async function removeRoleFromUser(userId, roleId) {
  await db.pool.execute("DELETE FROM usuario_rol WHERE usuario_id = ? AND rol_id = ?", [userId, roleId]);
}

async function clearPrincipalRole(userId, connection = db.pool) {
  const executor = connection.execute.bind(connection);
  await executor("UPDATE usuario_rol SET es_principal = 0 WHERE usuario_id = ?", [userId]);
}

async function markPrincipalRole(userId, roleId, roleCode, connection = db.pool) {
  const executor = connection.execute.bind(connection);
  await executor("UPDATE usuario_rol SET es_principal = 0 WHERE usuario_id = ?", [userId]);
  await executor("UPDATE usuario_rol SET es_principal = 1 WHERE usuario_id = ? AND rol_id = ?", [userId, roleId]);
  await executor("UPDATE usuario SET rol = ? WHERE id = ?", [normalizeCode(roleCode), userId]);
}

async function assignPermissionToRole(roleId, permissionId) {
  await db.pool.execute(
    `INSERT INTO rol_permiso (rol_id, permiso_id)
     VALUES (?, ?)
     ON DUPLICATE KEY UPDATE rol_id = rol_id`,
    [roleId, permissionId],
  );
}

async function removePermissionFromRole(roleId, permissionId) {
  await db.pool.execute("DELETE FROM rol_permiso WHERE rol_id = ? AND permiso_id = ?", [roleId, permissionId]);
}

/**
 * Múltiple JOIN profundo (Costo Excesivo de Operación). Rastrea la combinación de Permisos Finales resultantes
 * para la resolución de un endpoint HTTP protegido.
 * @param {number|string} userId - Ficha identitaria humana.
 * @param {string} fallbackRole - Coincidencia con Rol Legacy preexistente de usuarios viejos.
 */
async function getUserEffectivePermissions(userId, fallbackRole) {
  const [rows] = await db.pool.execute(
    `SELECT DISTINCT p.codigo
     FROM usuario_rol ur
     INNER JOIN rol r ON r.id = ur.rol_id AND r.activo = 1
     INNER JOIN rol_permiso rp ON rp.rol_id = r.id
     INNER JOIN permiso p ON p.id = rp.permiso_id AND p.activo = 1
     WHERE ur.usuario_id = ?`,
    [userId],
  );

  const permissions = rows.map((row) => row.codigo);
  return {
    roleCodes: await getAssignedRoleCodes(userId, fallbackRole),
    permissions,
  };
}

async function getAssignedRoleCodes(userId, fallbackRole) {
  const [rows] = await db.pool.execute(
    `SELECT DISTINCT r.codigo
     FROM usuario_rol ur
     INNER JOIN rol r ON r.id = ur.rol_id AND r.activo = 1
     WHERE ur.usuario_id = ?`,
    [userId],
  );

  const codes = rows.map((row) => normalizeCode(row.codigo));
  const normalizedFallback = normalizeCode(fallbackRole);
  if (normalizedFallback && !codes.includes(normalizedFallback)) {
    codes.unshift(normalizedFallback);
  }
  return [...new Set(codes)];
}

/**
 * Visor Global Cuadrático (Matriz) que muestra el universo de la seguridad interceptado:
 * Roles vs Permisos vs Asignaciones Cruzadas.
 */
async function getRolePermissionMatrix() {
  const [roles] = await db.pool.execute(
    `SELECT id, codigo, nombre, activo, protegido
     FROM rol
     ORDER BY protegido DESC, nombre ASC`
  );

  const [permissions] = await db.pool.execute(
    `SELECT id, codigo, nombre, modulo, activo, protegido
     FROM permiso
     ORDER BY protegido DESC, modulo ASC, nombre ASC`
  );

  const [assignments] = await db.pool.execute(
    `SELECT rol_id, permiso_id
     FROM rol_permiso`
  );

  const assignedSet = new Set(assignments.map((row) => `${row.rol_id}:${row.permiso_id}`));

  return {
    roles: roles.map((role) => ({
      id: Number(role.id),
      codigo: normalizeCode(role.codigo),
      nombre: role.nombre,
      activo: Boolean(role.activo),
      protegido: Boolean(role.protegido),
    })),
    permissions: permissions.map((permission) => ({
      id: Number(permission.id),
      codigo: permission.codigo,
      nombre: permission.nombre,
      modulo: permission.modulo,
      activo: Boolean(permission.activo),
      protegido: Boolean(permission.protegido),
    })),
    assignments: assignments.map((row) => ({
      rol_id: Number(row.rol_id),
      permiso_id: Number(row.permiso_id),
      assigned: assignedSet.has(`${row.rol_id}:${row.permiso_id}`),
    })),
  };
}

async function getSecurityAuditTrail(limit = 80) {
  const safeLimit = Math.min(Math.max(Number(limit) || 80, 1), 200);
  const [rows] = await db.pool.execute(
    `SELECT
       rh.id,
       rh.accion,
       rh.entidad,
       rh.entidad_id,
       rh.usuario_id,
       rh.fecha_generado,
       rh.contenido_json,
       u.nombre AS usuario_nombre,
       u.rol AS usuario_rol
     FROM reporte_historico rh
     LEFT JOIN usuario u ON u.id = rh.usuario_id
     WHERE (
       rh.entidad IN ('rol', 'permiso', 'usuario_rol', 'rol_permiso', 'auth')
       OR rh.accion LIKE 'SECURITY_%'
     )
       AND COALESCE(rh.descripcion, '') NOT REGEXP 'QA_ROLE_|Cliente QA |Producto QA |Almacen QA |IVA QA |DOCQA|cliente\\.qa\\.|qa\\.(reg|user)\\.'
       AND COALESCE(rh.tipo_reporte, '') NOT REGEXP 'QA_ROLE_|Cliente QA |Producto QA |Almacen QA |IVA QA |DOCQA|cliente\\.qa\\.|qa\\.(reg|user)\\.'
       AND COALESCE(rh.entidad, '') NOT REGEXP 'QA_ROLE_|Cliente QA |Producto QA |Almacen QA |IVA QA |DOCQA|cliente\\.qa\\.|qa\\.(reg|user)\\.'
       AND COALESCE(rh.contenido_json, '') NOT REGEXP 'QA_ROLE_|Cliente QA |Producto QA |Almacen QA |IVA QA |DOCQA|cliente\\.qa\\.|qa\\.(reg|user)\\.'
     ORDER BY rh.fecha_generado DESC, rh.id DESC
     LIMIT ${safeLimit}`
  );

  return rows.map((row) => ({
    id: Number(row.id),
    accion: row.accion,
    entidad: row.entidad,
    entidad_id: row.entidad_id !== null ? Number(row.entidad_id) : null,
    usuario_id: row.usuario_id !== null ? Number(row.usuario_id) : null,
    usuario_nombre: row.usuario_nombre || null,
    usuario_rol: row.usuario_rol || null,
    fecha_generado: row.fecha_generado,
    contenido_json: row.contenido_json || null,
  }));
}

module.exports = {
  syncCatalog,
  getRoleByCode,
  getRoleById,
  listRoles,
  createRole,
  updateRole,
  softDeleteRole,
  countUsersByRoleId,
  countUsersByRoleCode,
  getPermissionByCode,
  getPermissionById,
  listPermissions,
  createPermission,
  updatePermission,
  softDeletePermission,
  getUserRoles,
  getRolePermissions,
  assignRoleToUser,
  removeRoleFromUser,
  clearPrincipalRole,
  markPrincipalRole,
  assignPermissionToRole,
  removePermissionFromRole,
  getUserEffectivePermissions,
  getAssignedRoleCodes,
  getRolePermissionMatrix,
  getSecurityAuditTrail,
};
