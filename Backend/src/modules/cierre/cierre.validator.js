/**
 * @file cierre.validator.js
 * @description Esquemas de validación de entrada para el módulo de cierre contable.
 * Garantiza que las fechas, periodos y motivos de anulación cumplan con los formatos
 * requeridos antes de procesar cálculos financieros maestros.
 */

const { body, param } = require("express-validator");

/**
 * Validador para el cuerpo de la petición de ejecución de cierre.
 */
const cerrarMesValidator = [
  body("anio")
    .notEmpty()
    .withMessage("El año para el cierre es un campo obligatorio.")
    .isInt({ min: 2000, max: 2100 })
    .withMessage("El año debe ser un número entero válido entre el 2000 y el 2100."),

  body("mes")
    .notEmpty()
    .withMessage("El mes para el cierre es un campo obligatorio.")
    .isInt({ min: 1, max: 12 })
    .withMessage("El mes debe ser un número entero entre 1 (Enero) y 12 (Diciembre)."),
];

/**
 * Validador para los parámetros de URL (:anio y :mes).
 */
const periodoParamValidator = [
  param("anio")
    .isInt({ min: 2000, max: 2100 })
    .withMessage("El parámetro año en la URL debe ser un entero entre 2000 y 2100."),

  param("mes").isInt({ min: 1, max: 12 }).withMessage("El parámetro mes en la URL debe ser un entero entre 1 y 12."),
];

/**
 * Validador para la anulación de cierres.
 */
const anularValidator = [
  body("motivo")
    .optional()
    .isString()
    .withMessage("El motivo de anulación debe ser una cadena de texto.")
    .isLength({ max: 255 })
    .withMessage("El motivo de anulación no debe exceder los 255 caracteres."),
];

module.exports = { cerrarMesValidator, periodoParamValidator, anularValidator };

