/**
 * @file pagos.validator.js
 * @description Validadores de entrada para recaudos y operaciones de cartera.
 */

const { body, param } = require("express-validator");

/** Catálogo permitido de métodos de pago. */
const METODOS_PAGO = [
  "EFECTIVO",
  "TARJETA_CREDITO",
  "TARJETA_DEBITO",
  "TRANSFERENCIA",
  "NEQUI",
  "DAVIPLATA",
  "CHEQUE",
  "OTRO",
];

/** Reglas de validación para el registro de pagos. */
const registrarPagoValidator = [
  body("factura_id")
    .notEmpty()
    .withMessage("La factura objetivo es obligatoria.")
    .isInt({ min: 1 })
    .withMessage("El identificador de la factura debe ser un entero positivo."),
  body("monto")
    .notEmpty()
    .withMessage("El monto del pago es obligatorio.")
    .isDecimal({ decimal_digits: "0,2" })
    .withMessage("El monto debe tener un formato decimal válido, con máximo dos decimales."),
  body("metodo_pago")
    .notEmpty()
    .withMessage("El método de pago es obligatorio.")
    .isIn(METODOS_PAGO)
    .withMessage(`El método de pago no es válido. Valores permitidos: ${METODOS_PAGO.join(", ")}`),
];

/** Valida identificadores positivos recibidos por parámetro. */
const idParamValidator = [
  param("id").isInt({ min: 1 }).withMessage("El identificador debe ser un entero positivo."),
];

/** Valida la justificación opcional al anular un pago. */
const anularValidator = [
  body("motivo")
    .optional()
    .isString()
    .isLength({ max: 255 })
    .withMessage("El motivo no puede superar los 255 caracteres."),
];

module.exports = { registrarPagoValidator, idParamValidator, anularValidator };
