/**
 * @file auth.routes.js
 * @description Definición de rutas para el sistema de autenticación y autorización.
 * Centraliza los endpoints de acceso, registro y gestión de sesiones con múltiples capas de seguridad.
 */

const { Router } = require("express");
const authController = require("./auth.controller");
const authValidator = require("./auth.validator");
const { authenticate, authorize } = require("../../middlewares/authMiddleware");
const checkAdminIp = require("../../middlewares/checkAdminIp");
const rateLimit = require("express-rate-limit");

/**
 * Limitador de tasa (Rate Limiter) específico para el inicio de sesión.
 * Previene ataques de fuerza bruta limitando a 10 intentos cada 15 minutos por IP.
 */
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: "Se han detectado demasiados intentos de inicio de sesión desde esta IP. Por seguridad, intente en 15 minutos.",
  },
});

const router = Router();

/**
 * @route POST /api/auth/register
 * @desc Registro de nuevos usuarios.
 * @access Privado (ADMIN, SUPERUSUARIO) + Validación de IP.
 */
router.post(
  "/register",
  authenticate,
  authorize("ADMIN", "SUPERUSUARIO"),
  checkAdminIp,
  authValidator.registerValidator,
  authController.register,
);

/**
 * @route POST /api/auth/login
 * @desc Inicio de sesión y emisión de tokens.
 * @access Público (Protegido por Rate Limiter).
 */
router.post("/login", loginLimiter, authValidator.loginValidator, authController.login);

/**
 * @route POST /api/auth/refresh
 * @desc Renovación de Access Token mediante Refresh Token.
 * @access Público.
 */
router.post("/refresh", authValidator.refreshValidator, authController.refresh);

/**
 * @route POST /api/auth/logout
 * @desc Cierre de sesión e invalidación de token.
 * @access Privado.
 */
router.post("/logout", authenticate, checkAdminIp, authController.logout);

/**
 * @route GET /api/auth/me
 * @desc Obtener datos y permisos del usuario autenticado.
 * @access Privado.
 */
router.get("/me", authenticate, checkAdminIp, authController.me);

module.exports = router;

