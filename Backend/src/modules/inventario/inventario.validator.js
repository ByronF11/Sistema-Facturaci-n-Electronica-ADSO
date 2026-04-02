/**
 * @file inventario.validator.js
 * @description Constantes de validación para procesos vulnerables a errores de stock en Kardex.
 * Filtra intentos malintencionados o lógicamente imposibles.
 */

const { body } = require("express-validator");

/** Naturalezas autorizadas matemáticamente por los diagramas de flujo contable. */
const TIPOS_AJUSTE = ["ENTRADA", "SALIDA", "AJUSTE"];

/**
 * Filtro férreo para ajustes discrecionales.
 */
const ajusteValidator = [
  body("producto_id")
    .notEmpty()
    .withMessage("Referencia producto requerida obligatoriamente.")
    .isInt({ min: 1 })
    .withMessage("Referencia posicional inoperante."),
  body("almacen_id")
    .notEmpty()
    .withMessage("Referencia física de bodega de descuento no puede ser nula.")
    .isInt({ min: 1 })
    .withMessage("Código de almacén ilegible."),
  body("cantidad")
    .notEmpty()
    .withMessage("Necesario determinar límite o cuantía.")
    .isInt({ min: 1 })
    .withMessage("Use enteros de métrica 1 como mínimo positivo para operar."),
  body("tipo")
    .notEmpty()
    .withMessage("Requiere la índole del reajuste.")
    .isIn(TIPOS_AJUSTE)
    .withMessage(`Estructura no permitida. Elija: ${TIPOS_AJUSTE.join(", ")}`),
  body("referencia")
    .optional({ nullable: true })
    .isString()
    .withMessage("Formatos externos soportados mediante texto simple."),
  body("forzar").optional().isBoolean().withMessage("El mandato de fuerza exige formato booleano nativo."),
];

/**
 * Garantiza integridad entre sedes del modelo logístico.
 */
const trasladoValidator = [
  body("producto_id")
    .notEmpty()
    .withMessage("Producto esencial a trasegar.")
    .isInt({ min: 1 })
    .withMessage("ID inoperante relacional."),
  body("almacen_origen_id")
    .notEmpty()
    .withMessage("El centro inicial de la mudanza logística es requerido.")
    .isInt({ min: 1 })
    .withMessage("Posición primaria errada."),
  body("almacen_destino_id")
    .notEmpty()
    .withMessage("Unidad terminal obligatoria.")
    .isInt({ min: 1 })
    .withMessage("Posición receptiva errada."),
  body("cantidad")
    .notEmpty()
    .withMessage("Magnitud necesaria a detraer.")
    .isInt({ min: 1 })
    .withMessage("Mínimo absoluto es un bulto entero mayor o igual a 1."),
  body("referencia")
    .optional({ nullable: true })
    .isString()
    .withMessage("Justificación anexable requiere texto."),
];

module.exports = { ajusteValidator, trasladoValidator };
