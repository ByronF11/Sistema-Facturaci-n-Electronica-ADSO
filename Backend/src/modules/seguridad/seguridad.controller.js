/**
 * @file seguridad.controller.js
 * @description Controlador de Accesos y Dominio de Autorización (RBAC).
 * Intercepta peticiones para asignación, alteración y listado de jerarquías base (Roles y Permisos).
 */

const seguridadService = require("./seguridad.service");
const responseHelper = require("../../utils/responseHelper");
const { handleValidation } = require("../../utils/validationHelper");

/**
 * Consulta transversal de catálogo activo de Roles.
 */
async function getRoles(req, res, next) {
  try {
    const roles = await seguridadService.listRoles();
    return responseHelper.success(res, roles, "Roles extraídos exitosamente del catálogo.");
  } catch (error) {
    next(error);
  }
}

/**
 * Genera el cubo relacional de Permisos contra Roles (Matriz cruzada).
 */
async function getRolePermissionMatrix(req, res, next) {
  try {
    const matrix = await seguridadService.getRolePermissionMatrix();
    return responseHelper.success(res, matrix, "Matriz jerárquica obtenida con éxito.");
  } catch (error) {
    next(error);
  }
}

/**
 * Muestra el perfil completo de un Rol específico con sus permisos desglosados.
 */
async function getRoleById(req, res, next) {
  try {
    const role = await seguridadService.getRoleById(req.params.id);
    return responseHelper.success(res, role, "Rol aislado y obtenido exitosamente.");
  } catch (error) {
    next(error);
  }
}

/**
 * Ingresa un nuevo grupo conceptual (Rol) al sistema.
 */
async function createRole(req, res, next) {
  try {
    if (!handleValidation(req, res)) return;
    const role = await seguridadService.createRole(req.body, req.user);
    return responseHelper.created(res, role, "Alta de Rol completada existosamente.");
  } catch (error) {
    next(error);
  }
}

/**
 * Reconfigura las capacidades nativas de un Rol existente.
 */
async function updateRole(req, res, next) {
  try {
    if (!handleValidation(req, res)) return;
    const role = await seguridadService.updateRole(req.params.id, req.body, req.user);
    return responseHelper.success(res, role, "Rol actualizado correctamente en el esquema.");
  } catch (error) {
    next(error);
  }
}

/**
 * Desactiva un Grupo (Rol) si no posee usuarios remanentes adscritos.
 */
async function removeRole(req, res, next) {
  try {
    const role = await seguridadService.removeRole(req.params.id, req.user);
    return responseHelper.success(res, role, "Rol invalidado lógicamente del catálogo.");
  } catch (error) {
    next(error);
  }
}

/**
 * Lista toda la gama de micro-permisos estáticos registrados.
 */
async function getPermissions(req, res, next) {
  try {
    const permissions = await seguridadService.listPermissions();
    return responseHelper.success(res, permissions, "Gama de permisos recolectada exitosamente.");
  } catch (error) {
    next(error);
  }
}

/**
 * Revisa el alcance de un Permiso atómico único.
 */
async function getPermissionById(req, res, next) {
  try {
    const permission = await seguridadService.getPermissionById(req.params.id);
    return responseHelper.success(res, permission, "Permiso consultado de foma exitosa.");
  } catch (error) {
    next(error);
  }
}

/**
 * Inserta un nuevo Permiso (Generalmente tras inyección de código de nuevos Módulos).
 */
async function createPermission(req, res, next) {
  try {
    if (!handleValidation(req, res)) return;
    const permission = await seguridadService.createPermission(req.body, req.user);
    return responseHelper.created(res, permission, "Nuevo Permiso acoplado al catálogo general.");
  } catch (error) {
    next(error);
  }
}

/**
 * Actualiza la descripción u operaciones de un Permiso puntual.
 */
async function updatePermission(req, res, next) {
  try {
    if (!handleValidation(req, res)) return;
    const permission = await seguridadService.updatePermission(req.params.id, req.body, req.user);
    return responseHelper.success(res, permission, "Metadatos del permiso actualizados.");
  } catch (error) {
    next(error);
  }
}

/**
 * Suprime y da de baja a un Permiso para que ya no pueda asignarse.
 */
async function removePermission(req, res, next) {
  try {
    const permission = await seguridadService.removePermission(req.params.id, req.user);
    return responseHelper.success(res, permission, "Acceso/Permiso suprimido del servicio.");
  } catch (error) {
    next(error);
  }
}

/**
 * Mapeo intermedio: Lee los Roles anclados a un Identificador de Usuario.
 */
async function getUserRoles(req, res, next) {
  try {
    const roles = await seguridadService.getUserRoles(req.params.id);
    return responseHelper.success(res, roles, "Esquema jerárquico del usuario obtenido exitosamente.");
  } catch (error) {
    next(error);
  }
}

/**
 * Agrupa toda la capacidad total asimilada por los múltiples Roles de un Usuario.
 */
async function getEffectiveAccess(req, res, next) {
  try {
    const access = await seguridadService.getEffectiveAccess(req.params.id, req.query.fallbackRole || req.user?.rol);
    return responseHelper.success(res, access, "Árbol de acceso efectivo calculado.");
  } catch (error) {
    next(error);
  }
}

/**
 * Inserta un vínculo entre Usuario y Rol (Adscripción de Privilegiado).
 */
async function assignRoleToUser(req, res, next) {
  try {
    if (!handleValidation(req, res)) return;
    const roles = await seguridadService.assignRoleToUser(req.params.id, req.body, req.user);
    return responseHelper.success(res, roles, "Rol acoplado satisfactoriamente al Usuario.");
  } catch (error) {
    next(error);
  }
}

/**
 * Desvincula a un Usuario de un Rol específico.
 */
async function removeRoleFromUser(req, res, next) {
  try {
    const roles = await seguridadService.removeRoleFromUser(req.params.id, req.params.rolId, req.user);
    return responseHelper.success(res, roles, "Rol extraído de las credenciales del usuario.");
  } catch (error) {
    next(error);
  }
}

/**
 * Mapeo de micro-permisos adscritos a un Rol.
 */
async function getRolePermissions(req, res, next) {
  try {
    const permissions = await seguridadService.getRolePermissions(req.params.id);
    return responseHelper.success(res, permissions, "Detalle de límites del rol entregado.");
  } catch (error) {
    next(error);
  }
}

/**
 * Autoriza o añade un Permiso extra a la jerarquía de un Rol matriz.
 */
async function assignPermissionToRole(req, res, next) {
  try {
    if (!handleValidation(req, res)) return;
    const permissions = await seguridadService.assignPermissionToRole(req.params.id, req.body, req.user);
    return responseHelper.success(res, permissions, "Rol reconfigurado con nuevo Permiso de Acceso.");
  } catch (error) {
    next(error);
  }
}

/**
 * Amputa o deshabilita la capacidad de realizar un micro-permiso por parte de un Rol macro.
 */
async function removePermissionFromRole(req, res, next) {
  try {
    const permissions = await seguridadService.removePermissionFromRole(req.params.id, req.params.permisoId, req.user);
    return responseHelper.success(res, permissions, "Permiso removido o amputado del perfil grupal.");
  } catch (error) {
    next(error);
  }
}

/**
 * Consulta del Reporte Histórico de Seguridad (Monitor de Intrusos / Logins / Cambios de roles).
 */
async function getSecurityAuditTrail(req, res, next) {
  try {
    const data = await seguridadService.getSecurityAuditTrail(req.query.limit);
    return responseHelper.success(res, data, "Bitácora cronológica de Seguridad extraída correctamente.");
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getRoles,
  getRolePermissionMatrix,
  getRoleById,
  createRole,
  updateRole,
  removeRole,
  getPermissions,
  getPermissionById,
  createPermission,
  updatePermission,
  removePermission,
  getUserRoles,
  getEffectiveAccess,
  assignRoleToUser,
  removeRoleFromUser,
  getRolePermissions,
  assignPermissionToRole,
  removePermissionFromRole,
  getSecurityAuditTrail,
};
