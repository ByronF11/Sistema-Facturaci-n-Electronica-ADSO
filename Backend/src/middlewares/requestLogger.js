/**
 * @file requestLogger.js
 * @description Middleware de registro de peticiones HTTP en consola.
 * Genera una traza detallada de cada solicitud, incluyendo tiempos de respuesta,
 * códigos de estado, direcciones IP e identidades de usuario.
 */

// Contador secuencial para generar identificadores de petición únicos en la sesión
let sequence = 0;

/**
 * Formatea la marca de tiempo actual para los logs.
 * @param {Date} [date=new Date()] - Objeto de fecha.
 * @returns {string} Fecha formateada (DD/MM/YYYY HH:mm:ss).
 */
function formatTimestamp(date = new Date()) {
  return date
    .toLocaleString("es-CO", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    })
    .replace(",", "");
}

/**
 * Extrae y normaliza la dirección IP del cliente, considerando proxies.
 * @param {import('express').Request} req - Petición Express.
 * @returns {string} Dirección IP normalizada.
 */
function normalizeIp(req) {
  return req.ip || req.headers["x-forwarded-for"] || req.connection?.remoteAddress || "unknown";
}

/**
 * Reconstruye el patrón de la ruta (ej: /api/usuarios/:id) en lugar de la URL real.
 * Útil para análisis de rendimiento por endpoint.
 * @param {import('express').Request} req - Petición Express.
 * @returns {string} Patrón de ruta detectado.
 */
function buildRoutePattern(req) {
  const base = req.baseUrl || "";

  if (req.route?.path) {
    const path = typeof req.route.path === "string" ? req.route.path : "";
    if (!path) return req.originalUrl || req.url || "-";
    return `${base}${path === "/" ? "" : path}` || path;
  }

  return req.originalUrl || req.url || "-";
}

/**
 * Middleware principal de registro de solicitudes.
 * Intercepta la finalización de la respuesta para calcular la duración y emitir el log.
 * @param {import('express').Request} req - Petición.
 * @param {import('express').Response} res - Respuesta.
 * @param {import('express').NextFunction} next - Siguiente middleware.
 */
function requestLogger(req, res, next) {
  const startedAt = Date.now();
  const requestId = `req-${String(++sequence).padStart(6, "0")}`;

  // Adjuntar ID de petición para trazabilidad interna
  req.requestId = requestId;
  res.setHeader("X-Request-Id", requestId);

  // Escuchar el evento 'finish' para registrar el resultado final
  res.on("finish", () => {
    const timestamp = formatTimestamp();
    const duration = Date.now() - startedAt;
    const statusCode = res.statusCode;
    const userId = req.user?.id ?? "anonymous";
    const userRol = req.user?.rol ?? "-";
    const method = req.method;
    const requestedUrl = req.originalUrl || req.url || "-";
    const routePattern = buildRoutePattern(req);
    const ip = normalizeIp(req);

    // Asignar nivel de log según el código de estado HTTP
    const level = statusCode >= 500 ? "ERROR" : statusCode >= 400 ? "WARN" : "INFO";

    const logLine = [
      `[${level}]`,
      timestamp,
      `RID=${requestId}`,
      `${method} ${requestedUrl}`,
      `ROUTE=${routePattern}`,
      `STATUS=${statusCode}`,
      `TIME=${duration}ms`,
      `IP=${ip}`,
      `USER=${userId}(${userRol})`,
    ].join(" | ");

    // Emitir el log con el color/canal adecuado en consola
    if (level === "ERROR") {
      console.error(logLine);
    } else if (level === "WARN") {
      console.warn(logLine);
    } else {
      console.log(logLine);
    }
  });

  next();
}

module.exports = requestLogger;

