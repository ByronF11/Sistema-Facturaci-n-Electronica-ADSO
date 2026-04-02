/**
 * @file environment.js
 * @description Carga, valida y normaliza las variables de entorno del backend.
 */

const path = require("path");
const dotenv = require("dotenv");

dotenv.config({ path: path.resolve(__dirname, "../../.env") });

const REQUIRED_VARS = [
  "DB_HOST",
  "DB_PORT",
  "DB_NAME",
  "DB_USER",
  "DB_PASSWORD",
  "JWT_SECRET",
  "JWT_EXPIRES_IN",
  "JWT_REFRESH_EXPIRES_IN",
];

/**
 * Verifica que las variables críticas existan antes de arrancar el servidor.
 *
 * @throws {Error}
 */
function validateEnv() {
  const missing = REQUIRED_VARS.filter((key) => !process.env[key]);

  if (missing.length > 0) {
    throw new Error(
      `Faltan variables de entorno obligatorias: ${missing.join(", ")}. ` +
      "Revise el archivo .env antes de iniciar el backend.",
    );
  }
}

validateEnv();

const superUsuario = {
  email: process.env.SUPERUSUARIO_EMAIL || "superusuario@facturacion.com",
  password: process.env.SUPERUSUARIO_PASSWORD || "SuperAdmin123!",
  nombre: process.env.SUPERUSUARIO_NOMBRE || "Super Usuario",
};

const cierreEventUserId = Number.parseInt(process.env.CIERRE_EVENT_USER_ID, 10) || 1;

const env = {
  nodeEnv: process.env.NODE_ENV || "development",
  port: Number.parseInt(process.env.PORT, 10) || 4000,

  db: {
    host: process.env.DB_HOST,
    port: Number.parseInt(process.env.DB_PORT, 10) || 3306,
    name: process.env.DB_NAME,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
  },

  jwt: {
    secret: process.env.JWT_SECRET,
    expiresIn: process.env.JWT_EXPIRES_IN,
    refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN,
  },

  cors: {
    allowedOrigins: (process.env.CORS_ALLOWED_ORIGINS || "")
      .split(",")
      .map((origin) => origin.trim())
      .filter(Boolean),
    allowCredentials: process.env.CORS_ALLOW_CREDENTIALS === "true",
  },

  security: {
    adminIpWhitelist: (process.env.ADMIN_IP_WHITELIST || "127.0.0.1,::1,::ffff:127.0.0.1")
      .split(",")
      .map((ip) => ip.trim())
      .filter(Boolean),
  },

  cookies: {
    refreshTokenName: process.env.REFRESH_COOKIE_NAME || "sfe_refresh_token",
    secure: process.env.COOKIE_SECURE === "true",
    sameSite: process.env.COOKIE_SAME_SITE || "lax",
  },

  // El servidor usa este bloque al imprimir la disponibilidad de aliases legacy.
  api: {
    legacyRouteAliasesEnabled: process.env.ENABLE_LEGACY_ROUTES === "true",
  },

  cierreEventUserId,
  superUsuario,
};

module.exports = env;
