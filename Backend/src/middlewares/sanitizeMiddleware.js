/**
 * @file sanitizeMiddleware.js
 * @description Middleware de limpieza y saneamiento de datos de entrada.
 * Protege contra inyecciones SQL básicas, ataques XSS y asegura la integridad 
 * de la creación de registros eliminando IDs manuales.
 */

/**
 * Escapa caracteres HTML sensibles para prevenir ataques de Cross-Site Scripting (XSS).
 * @param {any} str - Valor a sanear.
 * @returns {any} Valor saneado o el original si no es un string.
 */
function escapeHtml(str) {
  if (typeof str !== "string") return str;

  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#x27;")
    .replace(/\//g, "&#x2F;");
}

/**
 * Elimina palabras clave y patrones sospechosos de inyección SQL en cadenas de texto.
 * @param {any} str - Valor a procesar.
 * @returns {any} Cadena limpia de patrones SQL conocidos.
 */
function stripSqlPatterns(str) {
  if (typeof str !== "string") return str;

  // Elimina comandos SQL comunes en cualquier posición de la cadena
  return str
    .replace(/\b(SELECT|INSERT|UPDATE|DELETE|DROP|ALTER|CREATE|EXEC|UNION|TRUNCATE)\b/gi, "")
    .replace(/(--|#|\/\*|\*\/)/g, "")
    .replace(/;/g, "");
}

/**
 * Recorre y sanea de forma recursiva cualquier tipo de dato (primitivos, arreglos u objetos).
 * @param {any} value - Valor de entrada.
 * @returns {any} Valor procesado y saneado.
 */
function sanitizeValue(value) {
  if (typeof value === "string") {
    // Aplicar limpieza secuencial: trim -> escape HTML -> quitar SQL
    let sanitized = escapeHtml(value.trim());
    sanitized = stripSqlPatterns(sanitized);
    return sanitized;
  }

  if (Array.isArray(value)) {
    return value.map(sanitizeValue);
  }

  if (value !== null && typeof value === "object") {
    return sanitizeObject(value);
  }

  return value;
}

/**
 * Aplica el saneamiento a todas las propiedades de un objeto.
 * @param {Object} obj - Objeto a sanear.
 * @returns {Object} Nuevo objeto saneado.
 */
function sanitizeObject(obj) {
  if (!obj || typeof obj !== "object") return obj;

  const sanitized = {};

  for (const key of Object.keys(obj)) {
    sanitized[key] = sanitizeValue(obj[key]);
  }

  return sanitized;
}

/**
 * Impone la regla de auto-incremento: elimina cualquier campo 'id' de las peticiones POST.
 * Esto asegura que los identificadores sean siempre generados por el motor de base de datos.
 * @param {import('express').Request} req - Petición Express.
 */
function enforceAutoIncrementCreateRule(req) {
  if (req.method !== "POST") return;
  if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)) return;

  // Se eliminan variaciones comunes del campo ID
  delete req.body.id;
  delete req.body.Id;
  delete req.body.ID;
}

/**
 * Middleware principal de sanitización.
 * Procesa automáticamente el body, query params y path params de todas las solicitudes.
 * @param {import('express').Request} req - Petición.
 * @param {import('express').Response} res - Respuesta.
 * @param {import('express').NextFunction} next - Siguiente función.
 */
function sanitizeMiddleware(req, res, next) {
  // Limpiar cuerpo de la petición
  if (req.body && typeof req.body === "object") {
    req.body = sanitizeObject(req.body);
  }

  // Limpiar parámetros de consulta (URL query strings)
  if (req.query && typeof req.query === "object") {
    req.query = sanitizeObject(req.query);
  }

  // Limpiar parámetros de ruta (ej: /usuarios/:id)
  if (req.params && typeof req.params === "object") {
    req.params = sanitizeObject(req.params);
  }

  // Aplicar reglas de integridad de IDs
  enforceAutoIncrementCreateRule(req);

  next();
}

module.exports = sanitizeMiddleware;

