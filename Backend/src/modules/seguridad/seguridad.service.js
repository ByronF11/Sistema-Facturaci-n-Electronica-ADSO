const seguridadRepository = require("./seguridad.repository");
const usuarioRepository = require("../usuario/usuario.repository");
const audit = require("../../utils/auditLogger");
const {
  NotFoundError,
  ForbiddenError,
  ConflictError,
  BadRequestError,
} = require("../../utils/AppError");

let syncPromise = null;
let syncCompleted = false;

function normalizeCode(value) {
  return String(value || "")
    .trim()
    .toUpperCase();
}

async function ensureSecurityCatalog() {
  if (syncCompleted) return;
  if (!syncPromise) {
    syncPromise = seguridadRepository
      .syncCatalog()
      .then(() => {
        syncCompleted = true;
      })
      .finally(() => {
        syncPromise = null;
      });
  }
  await syncPromise;
}

/**
 * Intercepta y sincroniza la auto-carga del catálogo RBAC fundamental al primer bote.
 */
async function listRoles() {
  await ensureSecurityCatalog();
  return seguridadRepository.listRoles();
}

async function getRoleById(id) {
  await ensureSecurityCatalog();
  const role = await seguridadRepository.getRoleById(id);
  if (!role) throw new NotFoundError("Rol no encontrado");
  const permisos = await seguridadRepository.getRolePermissions(id);
  return { ...role, permisos };
}

/**
 * Orquesta la creación de roles previniendo choques directos de Llave Primaria sobre `codigo`.
 * @param {Object} data - Objeto descriptivo.
 * @param {Object} actor - Contexto del UserAdmin auditando.
 * @returns {Promise<Object>} Nuevo Rol.
 */
async function createRole(data, actor) {
  await ensureSecurityCatalog();
  const codigo = normalizeCode(data.codigo);
  const existing = await seguridadRepository.getRoleByCode(codigo);
  if (existing) {
    throw new ConflictError("Ya existe un rol con ese codigo");
  }

  const id = await seguridadRepository.createRole({
    codigo,
    nombre: data.nombre,
    descripcion: data.descripcion,
    activo: data.activo !== false,
    protegido: false,
  });

  const created = await seguridadRepository.getRoleById(id);
  await audit.registrar(actor.id, "CREAR", "rol", id, created, actor.rol);
  return created;
}

/**
 * Altera las características nominativas del Rol. Protege las células maestras nativas (protegido = true).
 * @param {number|string} id - Código Relacional en BD.
 * @param {Object} data - Segmento nuevo iterativo.
 * @param {Object} actor - Generador de la Traza.
 */
async function updateRole(id, data, actor) {
  await ensureSecurityCatalog();
  const existing = await seguridadRepository.getRoleById(id);
  if (!existing) throw new NotFoundError("Rol no encontrado");

  if (existing.protegido) {
    throw new ForbiddenError("Los roles base del sistema estan bloqueados para edicion");
  }

  if (existing.protegido && data.codigo && normalizeCode(data.codigo) !== existing.codigo) {
    throw new ForbiddenError("No se puede cambiar el codigo de un rol protegido");
  }

  if (data.codigo) {
    const roleWithCode = await seguridadRepository.getRoleByCode(data.codigo);
    if (roleWithCode && Number(roleWithCode.id) !== Number(id)) {
      throw new ConflictError("Ya existe un rol con ese codigo");
    }
  }

  if (existing.protegido && data.activo === false) {
    throw new ForbiddenError("No se puede inactivar un rol protegido");
  }

  await seguridadRepository.updateRole(id, {
    codigo: data.codigo ? normalizeCode(data.codigo) : undefined,
    nombre: data.nombre,
    descripcion: data.descripcion,
    activo: data.activo,
  });

  const updated = await seguridadRepository.getRoleById(id);
  await audit.registrar(actor.id, "ACTUALIZAR", "rol", id, { antes: existing, despues: updated }, actor.rol);
  return updated;
}

/**
 * Extracción e inactivación de Roles que no dispongan de Operadores actualmente inscritos a su cargo.
 * @param {number|string} id - Rol Paramétrico
 * @param {Object} actor - UserAdmin.
 */
async function removeRole(id, actor) {
  await ensureSecurityCatalog();
  const existing = await seguridadRepository.getRoleById(id);
  if (!existing) throw new NotFoundError("Rol no encontrado");
  if (existing.protegido) {
    throw new ForbiddenError("No se puede inactivar un rol protegido del sistema");
  }

  const usersCount = await seguridadRepository.countUsersByRoleId(id);
  if (usersCount > 0) {
    throw new ConflictError("No se puede inactivar un rol que aun esta asignado a usuarios");
  }

  await seguridadRepository.softDeleteRole(id);
  const updated = await seguridadRepository.getRoleById(id);
  await audit.registrar(actor.id, "INACTIVAR", "rol", id, { antes: existing, despues: updated }, actor.rol);
  return updated;
}

async function listPermissions() {
  await ensureSecurityCatalog();
  return seguridadRepository.listPermissions();
}

async function getPermissionById(id) {
  await ensureSecurityCatalog();
  const permission = await seguridadRepository.getPermissionById(id);
  if (!permission) throw new NotFoundError("Permiso no encontrado");
  return permission;
}

async function createPermission(data, actor) {
  await ensureSecurityCatalog();
  const codigo = String(data.codigo || "").trim();
  const existing = await seguridadRepository.getPermissionByCode(codigo);
  if (existing) {
    throw new ConflictError("Ya existe un permiso con ese codigo");
  }

  const id = await seguridadRepository.createPermission({
    codigo,
    nombre: data.nombre,
    descripcion: data.descripcion,
    modulo: data.modulo,
    activo: data.activo !== false,
    protegido: false,
  });

  const created = await seguridadRepository.getPermissionById(id);
  await audit.registrar(actor.id, "CREAR", "permiso", id, created, actor.rol);
  return created;
}

async function updatePermission(id, data, actor) {
  await ensureSecurityCatalog();
  const existing = await seguridadRepository.getPermissionById(id);
  if (!existing) throw new NotFoundError("Permiso no encontrado");

  if (existing.protegido) {
    throw new ForbiddenError("Los permisos base del sistema estan bloqueados para edicion");
  }

  if (existing.protegido && data.codigo && data.codigo !== existing.codigo) {
    throw new ForbiddenError("No se puede cambiar el codigo de un permiso protegido");
  }

  if (data.codigo) {
    const permissionWithCode = await seguridadRepository.getPermissionByCode(data.codigo);
    if (permissionWithCode && Number(permissionWithCode.id) !== Number(id)) {
      throw new ConflictError("Ya existe un permiso con ese codigo");
    }
  }

  if (existing.protegido && data.activo === false) {
    throw new ForbiddenError("No se puede inactivar un permiso protegido");
  }

  await seguridadRepository.updatePermission(id, {
    codigo: data.codigo,
    nombre: data.nombre,
    descripcion: data.descripcion,
    modulo: data.modulo,
    activo: data.activo,
  });

  const updated = await seguridadRepository.getPermissionById(id);
  await audit.registrar(actor.id, "ACTUALIZAR", "permiso", id, { antes: existing, despues: updated }, actor.rol);
  return updated;
}

async function removePermission(id, actor) {
  await ensureSecurityCatalog();
  const existing = await seguridadRepository.getPermissionById(id);
  if (!existing) throw new NotFoundError("Permiso no encontrado");
  if (existing.protegido) {
    throw new ForbiddenError("No se puede inactivar un permiso protegido del sistema");
  }

  await seguridadRepository.softDeletePermission(id);
  const updated = await seguridadRepository.getPermissionById(id);
  await audit.registrar(actor.id, "INACTIVAR", "permiso", id, { antes: existing, despues: updated }, actor.rol);
  return updated;
}

async function getUserRoles(userId) {
  await ensureSecurityCatalog();
  const user = await usuarioRepository.findById(userId);
  if (!user) throw new NotFoundError("Usuario no encontrado");
  return seguridadRepository.getUserRoles(userId);
}

async function syncUserPrimaryRole(userId, roleCode) {
  await ensureSecurityCatalog();
  const role = await seguridadRepository.getRoleByCode(roleCode);
  if (!role) {
    throw new NotFoundError("Rol principal no encontrado en el catalogo de seguridad");
  }

  await seguridadRepository.assignRoleToUser(userId, role.id, {
    principal: true,
    syncPrimaryRole: role.codigo,
  });

  return seguridadRepository.getUserRoles(userId);
}

/**
 * Eje Transversal y conector intermedio que subordina a un Empleado con una categoría administrativa.
 * @param {number|string} userId - Empleado.
 * @param {Object} payload - Contiene el identificador `rol_id`
 * @param {Object} actor - Auditorio.
 */
async function assignRoleToUser(userId, payload, actor) {
  await ensureSecurityCatalog();
  const user = await usuarioRepository.findById(userId);
  if (!user) throw new NotFoundError("Usuario no encontrado");

  const roleId = Number(payload.rol_id || payload.roleId);
  if (!roleId) throw new BadRequestError("rol_id es requerido");

  const role = await seguridadRepository.getRoleById(roleId);
  if (!role) throw new NotFoundError("Rol no encontrado");
  if (!role.activo) throw new ForbiddenError("No se puede asignar un rol inactivo");

  const existingRoles = await seguridadRepository.getUserRoles(userId);
  const shouldBePrincipal = payload.principal === true || existingRoles.length === 0;

  await seguridadRepository.assignRoleToUser(userId, roleId, {
    principal: shouldBePrincipal,
    syncPrimaryRole: shouldBePrincipal ? role.codigo : null,
  });

  const updatedRoles = await seguridadRepository.getUserRoles(userId);
  await audit.registrar(
    actor.id,
    "ASIGNAR_ROL",
    "usuario_rol",
    userId,
    { usuario_id: userId, rol: role.codigo, principal: shouldBePrincipal },
    actor.rol,
  );
  return updatedRoles;
}

/**
 * Rebaja a nivel operativo la conexión jerárquica con el humano. Evalúa la Regla Crítica
 * "Se prohíbe amputar el Último Rol y no se permite borrar al único SUPERUSUARIO".
 */
async function removeRoleFromUser(userId, roleId, actor) {
  await ensureSecurityCatalog();
  const user = await usuarioRepository.findById(userId);
  if (!user) throw new NotFoundError("Usuario no encontrado");

  const assignedRoles = await seguridadRepository.getUserRoles(userId);
  const targetRole = assignedRoles.find((role) => Number(role.id) === Number(roleId));
  if (!targetRole) throw new NotFoundError("El usuario no tiene ese rol asignado");

  if (assignedRoles.length === 1) {
    throw new ForbiddenError("Todo usuario debe conservar al menos un rol asignado");
  }

  if (targetRole.codigo === "SUPERUSUARIO") {
    const totalSuperusers = await seguridadRepository.countUsersByRoleCode("SUPERUSUARIO");
    if (totalSuperusers <= 1) {
      throw new ForbiddenError("No se puede remover el ultimo usuario con rol SUPERUSUARIO del sistema");
    }
  }

  await seguridadRepository.removeRoleFromUser(userId, roleId);

  if (targetRole.es_principal) {
    const remainingRoles = await seguridadRepository.getUserRoles(userId);
    const nextPrincipal = remainingRoles[0];
    await seguridadRepository.markPrincipalRole(userId, nextPrincipal.id, nextPrincipal.codigo);
  }

  const updatedRoles = await seguridadRepository.getUserRoles(userId);
  await audit.registrar(
    actor.id,
    "REMOVER_ROL",
    "usuario_rol",
    userId,
    { usuario_id: userId, rol: targetRole.codigo },
    actor.rol,
  );
  return updatedRoles;
}

async function getRolePermissions(roleId) {
  await ensureSecurityCatalog();
  const role = await seguridadRepository.getRoleById(roleId);
  if (!role) throw new NotFoundError("Rol no encontrado");
  return seguridadRepository.getRolePermissions(roleId);
}

async function assignPermissionToRole(roleId, payload, actor) {
  await ensureSecurityCatalog();
  const role = await seguridadRepository.getRoleById(roleId);
  if (!role) throw new NotFoundError("Rol no encontrado");
  if (role.protegido) throw new ForbiddenError("Los roles base del sistema no admiten cambios manuales en su matriz");

  const permissionId = Number(payload.permiso_id || payload.permissionId);
  if (!permissionId) throw new BadRequestError("permiso_id es requerido");

  const permission = await seguridadRepository.getPermissionById(permissionId);
  if (!permission) throw new NotFoundError("Permiso no encontrado");
  if (!permission.activo) throw new ForbiddenError("No se puede asignar un permiso inactivo");

  await seguridadRepository.assignPermissionToRole(roleId, permissionId);
  const permisos = await seguridadRepository.getRolePermissions(roleId);
  await audit.registrar(
    actor.id,
    "ASIGNAR_PERMISO",
    "rol_permiso",
    roleId,
    { rol_id: roleId, permiso: permission.codigo },
    actor.rol,
  );
  return permisos;
}

async function removePermissionFromRole(roleId, permissionId, actor) {
  await ensureSecurityCatalog();
  const role = await seguridadRepository.getRoleById(roleId);
  if (!role) throw new NotFoundError("Rol no encontrado");

  const permission = await seguridadRepository.getPermissionById(permissionId);
  if (!permission) throw new NotFoundError("Permiso no encontrado");
  if (role.protegido) {
    throw new ForbiddenError("No se pueden editar asignaciones de permisos de un rol base del sistema");
  }
  if (permission.protegido && role.protegido) {
    throw new ForbiddenError("No se puede remover un permiso protegido de un rol protegido");
  }

  await seguridadRepository.removePermissionFromRole(roleId, permissionId);
  const permisos = await seguridadRepository.getRolePermissions(roleId);
  await audit.registrar(
    actor.id,
    "REMOVER_PERMISO",
    "rol_permiso",
    roleId,
    { rol_id: roleId, permiso: permission.codigo },
    actor.rol,
  );
  return permisos;
}

/**
 * Resolución Mágica: Apila todos los micro-permisos habilitados recogiendo las "X" a lo largo de toda
 * la tabla de las n-variantes de roles de un mismo Usuario.
 * @param {number|string} userId - Ficha Identitaria.
 * @param {string} fallbackRole - Rol Legacy previo al Módulo de Seguridad Avanzado.
 */
async function getEffectiveAccess(userId, fallbackRole) {
  await ensureSecurityCatalog();
  const user = await usuarioRepository.findById(userId);
  if (!user) throw new NotFoundError("Usuario no encontrado");

  const assignedRoles = await seguridadRepository.getUserRoles(userId);
  const effective = await seguridadRepository.getUserEffectivePermissions(userId, fallbackRole);

  return {
    usuario: {
      id: user.id,
      nombre: user.nombre,
      email: user.email,
      rol_legacy: user.rol,
    },
    principal_role: assignedRoles.find((role) => role.es_principal) || assignedRoles[0] || null,
    roles: assignedRoles,
    permissions_count: effective.permissions.length,
    ...effective,
  };
}

async function getRolePermissionMatrix() {
  await ensureSecurityCatalog();
  return seguridadRepository.getRolePermissionMatrix();
}

async function getSecurityAuditTrail(limit) {
  await ensureSecurityCatalog();
  return seguridadRepository.getSecurityAuditTrail(limit);
}

module.exports = {
  ensureSecurityCatalog,
  listRoles,
  getRoleById,
  createRole,
  updateRole,
  removeRole,
  listPermissions,
  getPermissionById,
  createPermission,
  updatePermission,
  removePermission,
  getUserRoles,
  syncUserPrimaryRole,
  assignRoleToUser,
  removeRoleFromUser,
  getRolePermissions,
  assignPermissionToRole,
  removePermissionFromRole,
  getEffectiveAccess,
  getRolePermissionMatrix,
  getSecurityAuditTrail,
};
