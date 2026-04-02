/**
 * @file usuario.validator.js
 * @description Paredón de control semántico para inscritos en sistema.
 * Restringe la entrada de contraseñas de chiste y dominios sintácticamente vulnerables.
 */

const { body, param } = require("express-validator");

/** Matriz legada de categorización dura de sistema primario. */
const ALL_ROLES = ["SUPERUSUARIO", "ADMIN", "VENDEDOR", "AUDITOR", "CONTADOR"];

/** Puntero exigente validativo */
const idParamValidator = [param("id").isInt({ min: 1 }).withMessage("Requisito de ID inclumplido: Punteros deben ser numéricos limpios.")];

/** 
 * Bloque riguroso para la Creación Empleados.
 */
const createValidator = [
  body("nombre")
    .notEmpty()
    .withMessage("Denominación humana del operario requerida.")
    .isLength({ max: 150 })
    .withMessage("Nombre excede topes transaccionales permitidos (150)."),
  body("email")
    .notEmpty()
    .withMessage("Ausencia crítica de contacto principal web.")
    .isEmail()
    .withMessage("Protocolo fallido: Se requiere semántica formal de buzón de correo electrónico."),
  body("password")
    .notEmpty()
    .withMessage("Ausencia de bloque de cifrado: la credencial de acceso es imperativa.")
    .isLength({ min: 8 })
    .withMessage("Rechazo de debilidad de hash: Las credenciales admiten mínimo 8 caracteres de entropía básica."),
  body("rol")
    .notEmpty()
    .withMessage("Ausencia de categoría jerárquica obligatoria.")
    .isIn(ALL_ROLES)
    .withMessage(`Inyección rebotada: Rol suministrado ilegítimo. Estandarización requerrida: ${ALL_ROLES.join(", ")}`),
];

/** Actualización asincrónica u opcional para las fichas humanas ya creadas. */
const updateValidator = [
  body("nombre").optional().isLength({ max: 150 }).withMessage("Maximo 150 caracteres para redacción formal de empleado."),
  body("email").optional().isEmail().withMessage("Protocolo fallido: Se requiere semántica formal de buzón de correo electrónico."),
  body("password").optional().isLength({ min: 8 }).withMessage("Rechazo de debilidad de hash: Las credenciales admiten mínimo 8 caracteres."),
  body("rol")
    .optional()
    .isIn(ALL_ROLES)
    .withMessage(`Inyección rebotada: Rol suministrado ilegítimo. Estandarización requerrida: ${ALL_ROLES.join(", ")}`),
  body("activo").optional().isBoolean().withMessage("Definición de baja/operatividad del usuario exige formato booleano."),
];

module.exports = { createValidator, updateValidator, idParamValidator };
