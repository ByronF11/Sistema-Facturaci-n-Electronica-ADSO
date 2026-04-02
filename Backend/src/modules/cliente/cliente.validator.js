/**
 * @file cliente.validator.js
 * @description Validadores de entrada para el módulo de clientes.
 */

const { body, param } = require("express-validator");
const { validateMunicipio } = require("../../utils/geo.validator");

/** Valida identificadores positivos recibidos por parámetro de ruta. */
const idParamValidator = [param("id").isInt({ min: 1 }).withMessage("El identificador (ID) debe ser un entero positivo")];

/**
 * Reglas de validación para el registro de clientes.
 */
const createValidator = [
  body("nombre")
    .notEmpty()
    .withMessage("La razón social o el nombre del cliente es obligatorio.")
    .isLength({ max: 150 })
    .withMessage("El nombre no puede superar los 150 caracteres."),
  body("tipo_documento")
    .optional({ nullable: true })
    .isLength({ max: 20 })
    .withMessage("El tipo de documento no puede superar los 20 caracteres."),
  body("numero_documento")
    .notEmpty()
    .withMessage("El número de documento es obligatorio.")
    .isLength({ max: 50 })
    .withMessage("El número de documento no puede superar los 50 caracteres."),
  body("email")
    .optional({ nullable: true })
    .isEmail()
    .withMessage("El correo electrónico no tiene un formato válido."),
  body("telefono")
    .optional({ nullable: true })
    .isLength({ max: 30 })
    .withMessage("El teléfono no puede superar los 30 caracteres."),
  body("direccion")
    .optional({ nullable: true })
    .isLength({ max: 255 })
    .withMessage("La dirección no puede superar los 255 caracteres."),
  body("ciudad")
    .optional({ nullable: true })
    .isLength({ max: 100 })
    .withMessage("La ciudad no puede superar los 100 caracteres.")
    .custom(validateMunicipio),
];

/**
 * Reglas de validación para la actualización parcial de clientes.
 */
const updateValidator = [
  body("nombre").optional().isLength({ max: 150 }).withMessage("El nombre no puede superar los 150 caracteres."),
  body("tipo_documento").optional({ nullable: true }).isLength({ max: 20 }).withMessage("El tipo de documento no puede superar los 20 caracteres."),
  body("numero_documento").optional().isLength({ max: 50 }).withMessage("El número de documento no puede superar los 50 caracteres."),
  body("email").optional({ nullable: true }).isEmail().withMessage("El correo electrónico no tiene un formato válido."),
  body("telefono").optional({ nullable: true }).isLength({ max: 30 }).withMessage("El teléfono no puede superar los 30 caracteres."),
  body("direccion").optional({ nullable: true }).isLength({ max: 255 }).withMessage("La dirección no puede superar los 255 caracteres."),
  body("ciudad").optional({ nullable: true }).isLength({ max: 100 }).withMessage("La ciudad no puede superar los 100 caracteres.").custom(validateMunicipio),
  body("activo").optional().isBoolean().withMessage("El estado activo debe enviarse como valor booleano."),
];

module.exports = { createValidator, updateValidator, idParamValidator };
