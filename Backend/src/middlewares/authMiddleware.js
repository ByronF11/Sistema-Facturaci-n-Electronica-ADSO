/**
 * @file authMiddleware.js
 * @description Capa de seguridad y control de acceso basada en roles (RBAC).
 * Maneja la validación de tokens JWT, la inyección del contexto de usuario y la 
 * verificación de permisos tanto por roles nominales como por permisos atómicos.
 */

const jwt = require("jsonwebtoken");
const env = require("../config/environment");
const responseHelper = require("../utils/responseHelper");
const db = require("../config/database");
const { getPermissionRoles } = require("../core/rbac");
const seguridadService = require("../modules/seguridad/seguridad.service");

/**
 * Normaliza el nombre del rol para mantener comparaciones consistentes en todo el sistema.
 * @param {string} role - El nombre del rol a normalizar.
 * @returns {string} Rol en mayúsculas, limpio de espacios.
 */
function normalizeRole(role) {
  return String(role || "")
    .trim()
    .toUpperCase();
}

/**
 * Middleware de Autenticación.
 * Verifica la validez del token Bearer, obtiene los datos del usuario de la DB
 * y sincroniza sus permisos efectivos (RBAC dinámico).
 * @param {import('express').Request} req - Solicitud Express.
 * @param {import('express').Response} res - Respuesta Express.
 * @param {import('express').NextFunction} next - Siguiente middleware.
 * @returns {Promise<void>}
 */
async function authenticate(req, res, next) {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return responseHelper.error(res, "Se requiere un token de acceso válido", 401);
    }

    const token = authHeader.split(" ")[1];

    let decoded;
    try {
      decoded = jwt.verify(token, env.jwt.secret);
    } catch (err) {
      if (err.name === "TokenExpiredError") {
        return responseHelper.error(res, "Su sesión ha expirado, por favor inicie sesión de nuevo", 401);
      }
      return responseHelper.error(res, "Token de acceso inválido o corrupto", 401);
    }

    // Obtener información actualizada del usuario desde la base de datos
    const [rows] = await db.pool.execute("SELECT id, nombre, email, rol, activo FROM usuario WHERE id = ? LIMIT 1", [
      decoded.id || decoded.user_id,
    ]);

    if (rows.length === 0) {
      return responseHelper.error(res, "El usuario asociado al token no existe", 401);
    }

    const user = rows[0];

    if (!user.activo) {
      return responseHelper.error(res, "Esta cuenta ha sido desactivada por el administrador", 403);
    }

    // Inyectar contexto básico del usuario en el objeto Request
    req.user = {
      id: user.id,
      nombre: user.nombre,
      email: user.email,
      rol: normalizeRole(user.rol),
    };

    // Sincronizar roles y permisos efectivos desde la capa de seguridad dinámica
    try {
      const access = await seguridadService.getEffectiveAccess(user.id, user.rol);
      req.user.roles = access.roleCodes;
      req.user.permissions = access.permissions;
    } catch (_error) {
      // Fallback seguro si la capa dinámica falla: usar solo el rol principal del usuario
      req.user.roles = [normalizeRole(user.rol)].filter(Boolean);
      req.user.permissions = [];
    }

    next();
  } catch (error) {
    next(error);
  }
}

/**
 * Middleware de Autorización por Roles Nominales.
 * Permite el acceso solo si el usuario tiene uno de los roles especificados.
 * Los usuarios con rol 'SUPERUSUARIO' tienen acceso total automáticamete.
 * @param {...string} allowedRoles - Lista de roles permitidos.
 */
function authorize(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return responseHelper.error(res, "No autenticado", 401);
    }

    const userRole = normalizeRole(req.user.rol);

    // Bypass de seguridad total para el Super Usuario
    if (userRole === "SUPERUSUARIO") {
      return next();
    }

    const assignedRoles = Array.isArray(req.user.roles) ? req.user.roles.map(normalizeRole) : [];
    if (assignedRoles.includes("SUPERUSUARIO")) {
      return next();
    }

    const rolesMapped = allowedRoles.map((r) => normalizeRole(r));

    // Verificar coincidencia en el rol principal o en la lista de roles efectivos
    const hasRoleMatch = rolesMapped.includes(userRole) || rolesMapped.some((role) => assignedRoles.includes(role));

    if (!hasRoleMatch) {
      return responseHelper.error(res, "No tiene los permisos de rol necesarios para esta acción", 403);
    }

    next();
  };
}

/**
 * Middleware de Autorización por Permiso Atómico.
 * Verifica si el usuario tiene un permiso específico (ej: 'factura.anular').
 * Implementa un fallback basado en roles si el permiso no está explícitamente en su lista.
 * @param {string} permission - Código único del permiso solicitado.
 */
function authorizeAction(permission) {
  // Obtener qué roles tienen este permiso por defecto según la matriz central
  const allowedRoles = getPermissionRoles(permission);

  return (req, res, next) => {
    if (!req.user) {
      return responseHelper.error(res, "No autenticado", 401);
    }

    const userRole = normalizeRole(req.user.rol);

    if (userRole === "SUPERUSUARIO") {
      return next();
    }

    const assignedRoles = Array.isArray(req.user.roles) ? req.user.roles.map(normalizeRole) : [];
    if (assignedRoles.includes("SUPERUSUARIO")) {
      return next();
    }

    if (allowedRoles.length === 0) {
      return responseHelper.error(res, `Configuración de seguridad faltante para: ${permission}`, 500);
    }

    // 1. Verificación directa en la lista de permisos efectivos del usuario
    const userPermissions = Array.isArray(req.user.permissions) ? req.user.permissions : [];
    if (userPermissions.includes(permission)) {
      return next();
    }

    // 2. Fallback lógico: Verificar si su rol asignado tiene acceso permitido por defecto
    const hasRoleFallback = allowedRoles.includes(userRole) || allowedRoles.some((role) => assignedRoles.includes(role));
    if (!hasRoleFallback) {
      return responseHelper.error(res, `Acceso denegado: Se requiere el permiso [${permission}]`, 403);
    }

    return next();
  };
}

/**
 * Middleware Interceptor de Jerarquía.
 * Evita que cualquier usuario (incluso otros administradores) modifique a un SUPERUSUARIO.
 * Un SUPERUSUARIO solo puede ser modificado por sí mismo por seguridad del núcleo.
 * @param {import('express').Request} req - Objeto de petición.
 * @param {import('express').Response} res - Objeto de respuesta.
 * @param {import('express').NextFunction} next - Siguiente función.
 */
async function protectSuperUser(req, res, next) {
  try {
    const targetId = parseInt(req.params.id, 10);
    if (!targetId) return next();

    // Obtener el rol del usuario que se intenta modificar
    const [rows] = await db.pool.execute("SELECT id, rol FROM usuario WHERE id = ? LIMIT 1", [targetId]);

    if (rows.length > 0 && normalizeRole(rows[0].rol) === "SUPERUSUARIO") {
      // Si el destino es un Super Usuario, solo él puede editarse a sí mismo
      if (parseInt(req.user.id, 10) !== targetId) {
        return responseHelper.error(
          res,
          "Violación de jerarquía: No se tiene permitido modificar a un SUPERUSUARIO ajeno",
          403,
        );
      }
    }

    next();
  } catch (error) {
    console.error("[SEGURIDAD] Fallo crítico en protectSuperUser:", error);
    next(error);
  }
}

module.exports = {
  authenticate,
  authorize,
  authorizeAction,
  protectSuperUser,
  normalizeRole,
};

