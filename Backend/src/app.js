/**
 * @file app.js
 * @description Configuración principal de la aplicación Express.
 * Define middlewares globales, rutas de la API, manejo de errores y configuraciones de seguridad.
*/

const express = require("express");
const cors = require("cors");
const securityHeaders = require("./middlewares/securityHeaders");
const requestLogger = require("./middlewares/requestLogger");
const sanitizeMiddleware = require("./middlewares/sanitizeMiddleware");
const { globalLimiter } = require("./middlewares/rateLimiter");
const { notFoundHandler, globalErrorHandler } = require("./middlewares/errorMiddleware");
const { getServerState } = require("./core/serverState");
const db = require("./config/database");
const env = require("./config/environment");

const app = express();

// --- Middlewares de Seguridad y Control ---
app.use(securityHeaders());

const defaultCorsOrigins = ["http://localhost:3003", "http://localhost:4001"];
const allowedOrigins =
  env.cors.allowedOrigins.length > 0 ? env.cors.allowedOrigins : defaultCorsOrigins;

/**
 * Configuración dinámica de CORS basada en el entorno.
 */
const corsOptions = {
  origin(origin, callback) {
    if (!origin) {
      return callback(null, true);
    }
    if (allowedOrigins.includes(origin)) {
      return callback(null, true);
    }
    return callback(new Error("CORS no permitido por política de seguridad"), false);
  },
  credentials: env.cors.allowCredentials,
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: ["Content-Type", "Authorization"],
};

app.use(cors(corsOptions));
app.options(/.*/, cors(corsOptions));

// --- Middlewares de Utilidad y Parseo ---
app.use(requestLogger);
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true }));
app.use(sanitizeMiddleware);
app.use(globalLimiter);

/**
 * Formatea una fecha en un string legible para humanos en español.
 * @param {Date} date - Objeto de fecha de JavaScript.
 * @returns {string} Fecha formateada (ej: lunes 01-01-2024 12:00).
 */
function formatLocalTimestamp(date) {
  const weekdays = ["domingo", "lunes", "martes", "miercoles", "jueves", "viernes", "sabado"];
  const dayName = weekdays[date.getDay()];
  const dd = String(date.getDate()).padStart(2, "0");
  const mm = String(date.getMonth() + 1).padStart(2, "0");
  const yyyy = date.getFullYear();
  const hh = String(date.getHours()).padStart(2, "0");
  const min = String(date.getMinutes()).padStart(2, "0");
  return `${dayName} ${dd}-${mm}-${yyyy} ${hh}:${min}`;
}

/**
 * Endpoint de verificación de salud del sistema.
 * Verifica el estado del servidor y la conexión a la base de datos.
 * @param {import('express').Request} req - Objeto de petición.
 * @param {import('express').Response} res - Objeto de respuesta.
 */
async function healthHandler(req, res) {
  const currentState = getServerState();
  const dbHealth = await db.healthCheck();

  const status = currentState === "RUNNING" && dbHealth.status === "healthy" ? "OK" : "DEGRADED";
  const httpCode = status === "OK" ? 200 : 503;

  return res.status(httpCode).json({
    success: status === "OK",
    message: `Servidor en estado ${currentState}`,
    data: {
      server: currentState,
      database: dbHealth.status,
      timestamp: formatLocalTimestamp(new Date()),
    },
    errors: dbHealth.status === "unhealthy" ? [dbHealth.message] : [],
  });
}

// Rutas de salud del sistema
app.get("/health", healthHandler);
app.get("/api/health", healthHandler);

// --- Importación de Rutas de Módulos (Business Logic) ---
const authRoutes = require("./modules/auth/auth.routes");
const usuarioRoutes = require("./modules/usuario/usuario.routes");
const clienteRoutes = require("./modules/cliente/cliente.routes");
const productoRoutes = require("./modules/producto/producto.routes");
const almacenRoutes = require("./modules/almacen/almacen.routes");
const impuestoRoutes = require("./modules/impuesto/impuesto.routes");
const inventarioRoutes = require("./modules/inventario/inventario.routes");
const facturaRoutes = require("./modules/factura/factura.routes");
const pagosRoutes = require("./modules/pagos/pagos.routes");
const notasCreditoRoutes = require("./modules/notasCredito/notasCredito.routes");
const reportesRoutes = require("./modules/reportes/reportes.routes");
const cierreRoutes = require("./modules/cierre/cierre.routes");
const configRoutes = require("./modules/config/config.routes");
const ventasRoutes = require("./modules/ventas/ventas.routes");
const proveedorRoutes = require("./modules/proveedor/proveedor.routes");
const rolesRoutes = require("./modules/seguridad/roles.routes");
const permisosRoutes = require("./modules/seguridad/permisos.routes");

// --- Registro de Rutas de la API ---
app.use("/api/auth", authRoutes);
app.use("/api/usuarios", usuarioRoutes);
app.use("/api/clientes", clienteRoutes);
app.use("/api/productos", productoRoutes);
app.use("/api/almacenes", almacenRoutes);
app.use("/api/impuestos", impuestoRoutes);
app.use("/api/inventario", inventarioRoutes);
app.use("/api/facturas", facturaRoutes);
app.use("/api/pagos", pagosRoutes);
app.use("/api/notas-credito", notasCreditoRoutes);
app.use("/api/reportes", reportesRoutes);
app.use("/api/cierre-mensual", cierreRoutes);
app.use("/api/configuracion", configRoutes);
app.use("/api/ventas", ventasRoutes);
app.use("/api/proveedores", proveedorRoutes);
app.use("/api/roles", rolesRoutes);
app.use("/api/permisos", permisosRoutes);

// --- Manejo Global de Errores ---
app.use(notFoundHandler);
app.use(globalErrorHandler);

module.exports = app;

