/**
 * @file rateLimiter.js
 * @description Control de tasa de peticiones (Rate Limiting).
 * Protege la API contra ataques de fuerza bruta y denegación de servicio (DoS)
 * limitando el número de peticiones por IP en ventanas de tiempo específicas.
 */

const rateLimit = require("express-rate-limit");

/**
 * Respuesta estándar cuando un cliente excede el límite de peticiones.
 */
const standardResponse = {
  success: false,
  message: "Demasiadas solicitudes desde esta IP, por favor intente nuevamente más tarde",
  data: null,
  errors: [],
};

/**
 * Limitador Global: Restringe el tráfico general de la API.
 * Permite hasta 1000 peticiones cada 15 minutos por IP.
 */
const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutos
  max: 1000,
  standardHeaders: true, // Retorna info de límite en las cabeceras Ratelimit-*
  legacyHeaders: false, // Desactiva las cabeceras X-RateLimit-* antiguas
  message: standardResponse,
});

/**
 * Limitador de Login: Protege el endpoint de autenticación contra fuerza bruta.
 * Permite solo 5 intentos por minuto.
 */
const loginLimiter = rateLimit({
  windowMs: 1 * 60 * 1000, // 1 minuto
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: "Demasiados intentos de inicio de sesión. Por favor espere 1 minuto",
    data: null,
    errors: [],
  },
});

/**
 * Limitador de Registro: Evita la creación masiva de cuentas automáticas.
 * Permite 10 registros cada 10 minutos.
 */
const registerLimiter = rateLimit({
  windowMs: 10 * 60 * 1000, // 10 minutos
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: "Demasiadas solicitudes de registro. Intente de nuevo en 10 minutos",
    data: null,
    errors: [],
  },
});

module.exports = { globalLimiter, loginLimiter, registerLimiter };

