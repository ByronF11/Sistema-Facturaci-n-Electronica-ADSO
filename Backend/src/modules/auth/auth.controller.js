/**
 * @file auth.controller.js
 * @description Controlador para el sistema de autenticación y gestión de sesiones.
 * Maneja el registro de usuarios, inicio de sesión (emisión de tokens), renovación
 * de sesiones mediante Refresh Tokens y obtención del perfil del usuario activo.
 */

const authService = require("./auth.service");
const env = require("../../config/environment");
const responseHelper = require("../../utils/responseHelper");
const { handleValidation } = require("../../utils/validationHelper");

/**
 * Parsea las cookies de la cabecera de la petición manual mente.
 * Útil para entornos donde el middleware cookie-parser no esté disponible o se prefiera control total.
 * @param {string} [headerValue=""] - Valor de req.headers.cookie.
 * @returns {Record<string, string>} Mapa de cookies clave-valor.
 */
function parseCookies(headerValue = "") {
  return headerValue.split(";").reduce((acc, chunk) => {
    const [key, ...rest] = chunk.trim().split("=");
    if (!key) return acc;
    acc[key] = decodeURIComponent(rest.join("="));
    return acc;
  }, {});
}

/**
 * Retorna la configuración estándar para las cookies de sesión (Refresh Token).
 * Implementa políticas de seguridad como HttpOnly y SameSite.
 * @returns {import('express').CookieOptions}
 */
function refreshCookieOptions() {
  return {
    httpOnly: true, // Protege contra XSS
    secure: env.cookies.secure, // Solo HTTPS en producción
    sameSite: env.cookies.sameSite, // Protege contra CSRF
    path: "/api/auth", // Solo accesible para endpoints de Auth
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 días de validez
  };
}

/**
 * Establece la cookie de Refresh Token en la respuesta.
 * @param {import('express').Response} res - Respuesta Express.
 * @param {string} refreshToken - Token de refresco generado.
 */
function setRefreshCookie(res, refreshToken) {
  res.cookie(env.cookies.refreshTokenName, refreshToken, refreshCookieOptions());
}

/**
 * Elimina la cookie de sesión del navegador del cliente.
 * @param {import('express').Response} res - Respuesta Express.
 */
function clearRefreshCookie(res) {
  res.clearCookie(env.cookies.refreshTokenName, refreshCookieOptions());
}

/**
 * Registra un nuevo usuario en el sistema.
 * @param {import('express').Request} req - Petición con datos de registro.
 * @param {import('express').Response} res - Respuesta.
 * @param {import('express').NextFunction} next - Error handler.
 */
async function register(req, res, next) {
  try {
    if (!handleValidation(req, res)) return;

    const creatorRole = req.user ? req.user.rol : null;
    const result = await authService.register(req.body, creatorRole);
    return responseHelper.created(res, result.user, "Usuario registrado exitosamente en el sistema.");
  } catch (error) {
    next(error);
  }
}

/**
 * Autentica a un usuario y emite un Access Token (Memoria) y un Refresh Token (Cookie).
 * @param {import('express').Request} req - Petición con email y password.
 * @param {import('express').Response} res - Respuesta.
 * @param {import('express').NextFunction} next - Error handler.
 */
async function login(req, res, next) {
  try {
    if (!handleValidation(req, res)) return;

    const { email, password } = req.body;
    const result = await authService.login(email, password, {
      ip: req.ip,
      userAgent: req.get("user-agent"),
    });

    setRefreshCookie(res, result.refreshToken);
    return responseHelper.success(res, result, "Inicio de sesión exitoso. Bienvenido.");
  } catch (error) {
    next(error);
  }
}

/**
 * Renueva el Access Token utilizando un Refresh Token válido (Body o Cookie).
 * @param {import('express').Request} req - Petición.
 * @param {import('express').Response} res - Respuesta.
 * @param {import('express').NextFunction} next - Error handler.
 */
async function refresh(req, res, next) {
  try {
    if (!handleValidation(req, res)) return;

    const cookies = parseCookies(req.headers.cookie || "");
    const refreshToken = req.body.refreshToken || cookies[env.cookies.refreshTokenName];
    const result = await authService.refresh(refreshToken);

    setRefreshCookie(res, result.refreshToken);
    return responseHelper.success(res, result, "Token de acceso renovado exitosamente.");
  } catch (error) {
    next(error);
  }
}

/**
 * Cierra la sesión activa, invalidando el Refresh Token en la DB y limpiando la cookie.
 * @param {import('express').Request} req - Petición autenticada.
 * @param {import('express').Response} res - Respuesta.
 * @param {import('express').NextFunction} next - Error handler.
 */
async function logout(req, res, next) {
  try {
    await authService.logout(req.user.id);
    clearRefreshCookie(res);
    return responseHelper.success(res, null, "Sesión cerrada correctamente.");
  } catch (error) {
    next(error);
  }
}

/**
 * Obtiene la información detallada y permisos del usuario actualmente autenticado.
 * @param {import('express').Request} req - Petición autenticada.
 * @param {import('express').Response} res - Respuesta.
 * @param {import('express').NextFunction} next - Error handler.
 */
async function me(req, res, next) {
  try {
    const profile = await authService.getProfile(req.user.id);
    return responseHelper.success(res, profile, "Información de perfil recuperada.");
  } catch (error) {
    next(error);
  }
}

module.exports = {
  register,
  login,
  refresh,
  logout,
  me,
};

