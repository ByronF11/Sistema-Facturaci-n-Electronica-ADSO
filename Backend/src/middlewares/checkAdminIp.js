/**
 * @file checkAdminIp.js
 * @description Middleware de restricción de acceso basado en IP para roles administrativos.
 * Asegura que acciones críticas se realicen solo desde redes autorizadas (whitelist).
 */

const env = require("../config/environment");
const { ForbiddenError } = require("../utils/AppError");

// Roles que deben ser validados por su dirección IP
const ADMIN_ROLES = new Set(["ADMIN", "SUPERUSUARIO"]);

/**
 * Normaliza el nombre del rol.
 * @param {string} role - Rol a normalizar.
 * @returns {string} Rol normalizado.
 */
function normalizeRole(role) {
  return String(role || "")
    .trim()
    .toUpperCase();
}

/**
 * Normaliza una dirección IP, eliminando el prefijo IPv4 mapeado en IPv6 de ser necesario.
 * @param {string} ip - Dirección IP cruda.
 * @returns {string} IP limpia (ej: 127.0.0.1).
 */
function normalizeIp(ip) {
  if (!ip) return "";
  if (ip.startsWith("::ffff:")) {
    return ip.slice(7);
  }
  return ip;
}

/**
 * Comprueba si la IP de la solicitud está en la lista blanca si el usuario es administrador.
 * @param {import('express').Request} req - Petición Express.
 * @param {import('express').Response} res - Respuesta Express.
 * @param {import('express').NextFunction} next - Siguiente función.
 */
function checkAdminIp(req, res, next) {
  const role = normalizeRole(req.user && req.user.rol);

  // Si el usuario no es administrador, saltar validación de IP (se maneja en authorize)
  if (!ADMIN_ROLES.has(role)) {
    return next();
  }

  const ip = normalizeIp(req.ip);
  const whitelist = new Set(env.security.adminIpWhitelist.map(normalizeIp));

  // Validar si la IP del cliente pertenece a la whitelist de administración
  if (!whitelist.has(ip)) {
    console.warn(`[SEGURIDAD] Intento de acceso administrativo denegado desde IP no autorizada: ${ip}`);
    return next(new ForbiddenError("Acceso denegado: Esta acción requiere estar en una red autorizada."));
  }

  return next();
}

module.exports = checkAdminIp;

