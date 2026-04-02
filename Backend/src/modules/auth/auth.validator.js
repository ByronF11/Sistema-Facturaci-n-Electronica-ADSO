/**
 * @file auth.validator.js
 * @description Esquemas de validación para los procesos de autenticación.
 * Define las reglas de integridad para el registro y el acceso al sistema,
 * incluyendo políticas de contraseñas fuertes y restricciones de roles.
 */

const { body } = require("express-validator");

/** Roles definidos en la base de datos para el motor de seguridad */
const SYSTEM_ROLES = ["SUPERUSUARIO", "ADMIN", "VENDEDOR", "AUDITOR", "CONTADOR"];

/** Roles cuya creación está permitida mediante el endpoint de registro comercial */
const REGISTER_ROLES = ["ADMIN", "VENDEDOR", "AUDITOR", "CONTADOR"];

/**
 * Validador para la creación de nuevos usuarios.
 * Aplica validaciones de formato, longitud y complejidad de credenciales.
 */
const registerValidator = [
  body("nombre")
    .trim()
    .notEmpty()
    .withMessage("El nombre de usuario es obligatorio.")
    .isLength({ min: 3, max: 120 })
    .withMessage("El nombre debe contener entre 3 y 120 caracteres."),

  body("email")
    .notEmpty()
    .withMessage("El correo electrónico es obligatorio.")
    .isEmail()
    .withMessage("Por favor, ingrese un formato de correo electrónico válido.")
    .normalizeEmail(),

  body("password")
    .notEmpty()
    .withMessage("La contraseña es obligatoria.")
    .isLength({ min: 8 })
    .withMessage("Por seguridad, la contraseña debe tener al menos 8 caracteres.")
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&.#_-])[A-Za-z\d@$!%*?&.#_-]{8,}$/)
    .withMessage(
      "La contraseña debe ser robusta: incluir al menos una mayúscula, una minúscula, un número y un carácter especial.",
    ),

  body("rol")
    .optional()
    .isString()
    .withMessage("El tipo de rol debe ser una cadena de texto.")
    .customSanitizer((value) => String(value).toUpperCase())
    .isIn(REGISTER_ROLES)
    .withMessage(`No se permite asignar el rol solicitado. Opciones válidas: ${REGISTER_ROLES.join(", ")}`),
];

/**
 * Validador para el proceso de autenticación inicial (Login).
 */
const loginValidator = [
  body("email")
    .notEmpty()
    .withMessage("El correo electrónico es un campo requerido.")
    .isEmail()
    .withMessage("El formato del correo ingresado no es válido."),

  body("password").notEmpty().withMessage("Es necesario ingresar su contraseña para continuar."),
];

/**
 * Validador para la renovación de sesiones mediante Refresh Token.
 * Soporta la recepción del token tanto en el cuerpo como en las cookies.
 */
const refreshValidator = [
  body("refreshToken").optional().isString().withMessage("El token de sesión debe ser una cadena de texto válida."),

  body("refreshToken").custom((value, { req }) => {
    if (value) return true;

    // Verificar si el token viene en las cookies si no está en el body
    const cookieHeader = req.headers.cookie || "";
    if (!cookieHeader.includes("=")) {
      throw new Error("Se requiere un token de sesión (Refresh Token) para realizar esta acción.");
    }

    return true;
  }),
];

module.exports = {
  SYSTEM_ROLES,
  registerValidator,
  loginValidator,
  refreshValidator,
};

