/**
 * @file impuesto.validator.js
 * @description Validadores atómicos para la estructura de impuestos.
 * Bloquea inserciones contables erróneas usando validaciones de tipos decimales.
 */

const { body, param } = require("express-validator");

/**
 * Controla que las interacciones por URL requieran siempre un apuntador válido.
 */
const idParamValidator = [
  param("id").isInt({ min: 1 }).withMessage("El identificador tarifario debe ser un entero referencial válido."),
];

/**
 * Verificadores de consistencia en el alta de la base porcentual principal.
 */
const createValidator = [
  body("nombre")
    .notEmpty()
    .withMessage("El nombre descriptivo impositivo (Ej. IVA 19%) es imperativo.")
    .isLength({ max: 100 })
    .withMessage("Extensión del campo nombre rebasada (Max. 100)."),
  body("porcentaje")
    .notEmpty()
    .withMessage("El valor decimal de afectación total es excluyente.")
    .isDecimal({ decimal_digits: "0,2" })
    .withMessage("El porcentaje contable demanda un número fraccionario (hasta 2 decimales referidos)."),
  body("clasificacion")
    .optional()
    .isString()
    .isLength({ max: 50 })
    .withMessage("La clasificación no se encuentra bajo las reglas permitientes."),
];

/**
 * Tolerancias opcionales en envíos segmentados de configuración tributaria.
 */
const updateValidator = [
  body("nombre")
    .optional()
    .isLength({ max: 100 })
    .withMessage("El tamaño del nuevo identificador no cumple restricciones."),
  body("porcentaje")
    .optional()
    .isDecimal({ decimal_digits: "0,2" })
    .withMessage("Reasignación de porcentaje rechazada: Ingrese monto con sintaxis contable correcta."),
  body("activo")
    .optional()
    .isBoolean()
    .withMessage("Discrepancia en evaluación de status: Enviar representaciones en formato lógico binario/booleano."),
  body("clasificacion")
    .optional()
    .isString()
    .isLength({ max: 50 })
    .withMessage("El nivel de clasificación no posee validez referencial."),
];

module.exports = { createValidator, updateValidator, idParamValidator };
