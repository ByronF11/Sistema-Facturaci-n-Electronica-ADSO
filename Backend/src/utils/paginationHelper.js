/**
 * @file paginationHelper.js
 * @description Ayudante para manejar la paginación de listas de datos.
 * Calcula desplazamientos (offset), valida límites y construye metadatos de respuesta.
 */

// Límite máximo de elementos por página para proteger el rendimiento del servidor
const MAX_LIMIT = 100;

// Límite por defecto si la petición no especifica uno
const DEFAULT_LIMIT = 20;

// Página de inicio por defecto
const DEFAULT_PAGE = 1;

/**
 * Parsea y sanitiza los parámetros de consulta recibidos de la URL.
 * @param {Object} query - Objeto req.query de Express.
 * @returns {Object} Configuración de paginación procesada (limit, offset, etc).
 */
function parsePagination(query) {
  let page = parseInt(query.page, 10);
  let limit = parseInt(query.limit, 10);

  // Sanitización básica de columnas de ordenamiento para evitar inyección SQL
  const sort = sanitizeColumn(query.sort) || "id";
  const order = (query.order || "").toUpperCase() === "ASC" ? "ASC" : "DESC";

  // Procesamiento de búsqueda por texto plano
  const search = typeof query.search === "string" && query.search.trim() ? query.search.trim() : null;

  if (isNaN(page) || page < 1) page = DEFAULT_PAGE;
  if (isNaN(limit) || limit < 1) limit = DEFAULT_LIMIT;
  if (limit > MAX_LIMIT) limit = MAX_LIMIT;

  const offset = (page - 1) * limit;

  return { page, limit, offset, sort, order, search };
}

/**
 * Sanitiza el nombre de una columna para asegurar que solo contenga caracteres alfanuméricos simples.
 * @param {string} col - Nombre de la columna.
 * @returns {string|null} Columna sanitizada o null si no es válida.
 */
function sanitizeColumn(col) {
  if (!col) return null;
  // Solo permite letras, números y guiones bajos (estándar de nombres de columnas en DB)
  if (/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(col)) return col;
  return null;
}

/**
 * Construye el objeto de metadatos de paginación para la respuesta de la API.
 * @param {number} page - Página actual.
 * @param {number} limit - Elementos por página.
 * @param {number} totalCount - Total de registros en la base de datos para ese filtro.
 * @returns {Object} Objeto de metadatos con indicadores de página siguiente/anterior.
 */
function buildMeta(page, limit, totalCount) {
  const totalPages = Math.ceil(totalCount / limit);
  return {
    page,
    limit,
    totalCount,
    totalPages,
    hasNext: page < totalPages,
    hasPrev: page > 1,
  };
}

module.exports = { parsePagination, buildMeta };

