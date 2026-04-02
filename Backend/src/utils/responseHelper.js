/**
 * @file responseHelper.js
 * @description Ayudante para estandarizar las respuestas JSON de la API.
 * Asegura que todas las respuestas tengan una estructura consistente (success, message, data, errors).
 */

/**
 * Envía una respuesta de éxito estándar.
 * @param {import('express').Response} res - Objeto de respuesta de Express.
 * @param {any} [data=null] - Payload de datos a enviar.
 * @param {string} [message="Operación exitosa"] - Mensaje informativo.
 * @param {number} [statusCode=200] - Código HTTP (200 por defecto).
 * @returns {import('express').Response}
 */
function success(res, data = null, message = "Operación exitosa", statusCode = 200) {
  const response = {
    success: true,
    message,
    data,
    errors: [],
  };
  return res.status(statusCode).json(response);
}

/**
 * Envía una respuesta de recurso creado (HTTP 201).
 * @param {import('express').Response} res - Objeto de respuesta.
 * @param {any} [data=null] - Datos del recurso creado.
 * @param {string} [message="Recurso creado exitosamente"] - Mensaje descriptivo.
 */
function created(res, data = null, message = "Recurso creado exitosamente") {
  return success(res, data, message, 201);
}

/**
 * Envía una respuesta vacía (HTTP 204).
 */
function noContent(res) {
  return res.status(204).send();
}

/**
 * Envía una respuesta de error estandarizada.
 * @param {import('express').Response} res - Objeto de respuesta.
 * @param {string} [message="Error interno del servidor"] - Descripción del error.
 * @param {number} [statusCode=500] - Código de error HTTP.
 * @param {Array|string} [errors=[]] - Detalles técnicos o lista de fallos.
 */
function error(res, message = "Error interno del servidor", statusCode = 500, errors = []) {
  const response = {
    success: false,
    message,
    data: null,
    errors: Array.isArray(errors) ? errors : [errors],
  };
  return res.status(statusCode).json(response);
}

module.exports = {
  success,
  created,
  noContent,
  error,
};

