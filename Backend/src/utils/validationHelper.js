/**
 * @file validationHelper.js
 * @description Ayudante para procesar los resultados de validación de express-validator.
 * Centraliza la lógica de respuesta ante errores de validación en las peticiones.
 */

const { validationResult } = require("express-validator");
const responseHelper = require("./responseHelper");

/**
 * Procesa los errores de validación de una petición.
 * Si hay errores, envía una respuesta 422 Automáticamente.
 * Puede usarse como middleware o como función de utilidad dentro de un controlador.
 * @param {import('express').Request} req - Objeto de petición.
 * @param {import('express').Response} res - Objeto de respuesta.
 * @param {Function} [next] - Función next opcional si se usa como middleware.
 * @returns {boolean|void} True si no hay errores, false si los hay y ya se envió respuesta.
 */
function handleValidation(req, res, next) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    responseHelper.error(
      res,
      "Errores de validación en los datos enviados",
      422,
      errors.array().map((e) => e.msg),
    );
    return false;
  }

  // Si se usa como middleware, continuar al siguiente paso
  if (typeof next === "function") {
    return next();
  }

  return true;
}

module.exports = { handleValidation };

