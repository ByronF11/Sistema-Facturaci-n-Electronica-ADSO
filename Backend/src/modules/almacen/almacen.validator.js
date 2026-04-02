/**
 * @file almacen.validator.js
 * @description Esquemas de validación para las peticiones del módulo de Almacenes.
 * Utiliza express-validator para asegurar la integridad de los datos antes de procesarlos.
 */

const { body, param } = require("express-validator");
const { validateMunicipio } = require("../../utils/geo.validator");

/**
 * Validador para parámetros de ruta que requieren un ID numérico.
 */
const idParamValidator = [param("id").isInt({ min: 1 }).withMessage("El ID debe ser un número entero positivo")];

/**
 * Esquema de validación para la creación de un almacén.
 */
const createValidator = [
  body("nombre")
    .notEmpty()
    .withMessage("El nombre es requerido")
    .isLength({ max: 150 })
    .withMessage("El nombre no puede exceder los 150 caracteres"),

  body("ubicacion")
    .notEmpty()
    .withMessage("La ubicación es requerida")
    .isLength({ max: 255 })
    .withMessage("La ubicación no puede exceder los 255 caracteres"),

  body("ciudad")
    .optional({ nullable: true })
    .isLength({ max: 100 })
    .withMessage("La ciudad no puede exceder los 100 caracteres")
    .custom(validateMunicipio), // Valida contra DIVIPOLA

  body("encargado")
    .optional({ nullable: true })
    .isLength({ max: 500 })
    .withMessage("La descripción del encargado no puede exceder los 500 caracteres"),

  body("personal").optional({ nullable: true }),

  body("personal_ids")
    .optional({ nullable: true })
    .isArray()
    .withMessage("personal_ids debe ser una lista de IDs de usuario"),

  body("responsable_ids")
    .optional({ nullable: true })
    .isArray()
    .withMessage("responsable_ids debe ser una lista de IDs de responsables"),

  body("telefono_contacto")
    .optional({ nullable: true })
    .isLength({ max: 20 })
    .withMessage("El teléfono debe tener máximo 20 caracteres")
    .matches(/^\+?[0-9\s-]*$/)
    .withMessage("Formato de teléfono inválido"),

  body("usuario_id")
    .optional({ nullable: true })
    .isInt()
    .withMessage("El ID de relación de usuario debe ser un número entero"),
];

/**
 * Esquema de validación para la actualización parcial de un almacén.
 */
const updateValidator = [
  body("nombre")
    .optional()
    .isLength({ max: 150 })
    .withMessage("El nombre no puede exceder los 150 caracteres"),

  body("ubicacion")
    .optional()
    .isLength({ max: 255 })
    .withMessage("La ubicación no puede exceder los 255 caracteres"),

  body("ciudad")
    .optional({ nullable: true })
    .isLength({ max: 100 })
    .withMessage("La ciudad no puede exceder los 100 caracteres")
    .custom(validateMunicipio),

  body("encargado")
    .optional({ nullable: true })
    .isLength({ max: 500 })
    .withMessage("La descripción del encargado no puede exceder los 500 caracteres"),

  body("personal").optional({ nullable: true }),

  body("personal_ids").optional({ nullable: true }).isArray().withMessage("personal_ids debe ser una lista"),

  body("responsable_ids").optional({ nullable: true }).isArray().withMessage("responsable_ids debe ser una lista"),

  body("telefono_contacto")
    .optional({ nullable: true })
    .isLength({ max: 20 })
    .withMessage("El teléfono debe tener máximo 20 caracteres"),

  body("usuario_id").optional({ nullable: true }).isInt().withMessage("El ID de relación debe ser un entero"),

  body("activo").optional().isBoolean().withMessage("El campo activo debe ser un valor booleano"),
];

module.exports = { createValidator, updateValidator, idParamValidator };

