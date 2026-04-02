/**
 * @file factura.validator.js
 * @description Esquemas de validación de entrada para el módulo de facturación masiva.
 * Garantiza tipos estrictos y resguarda operaciones que actúan directamente en el inventario.
 */

const { body, param } = require("express-validator");

/**
 * Validador para IDs maestros.
 */
const idParamValidator = [param("id").isInt({ min: 1 }).withMessage("El ID requerido debe ser un número entero válido y constructivo.")];

/**
 * Validador atómico exclusivo para ítems vinculados.
 */
const detalleIdParamValidator = [
  param("detalleId").isInt({ min: 1 }).withMessage("El ID de detalle debe ser un valor entero positivo resoluble."),
];

/**
 * Validador al generar la capa superficial de la factura.
 * (Opcional detalla si se envian en el momento de crear lote masivo).
 */
const createValidator = [
  body("cliente_id")
    .notEmpty()
    .withMessage("Referencia de cliente faltante en la solicitud.")
    .isInt({ min: 1 })
    .withMessage("El cliente asociado de ser un valor entero relacional."),
  body("motivo")
    .optional()
    .isString()
    .isLength({ max: 100 })
    .withMessage("El campo descriptivo motivo supera el límite de sintaxis de 100."),
  body("detalles").optional().isArray().withMessage("Los detalles, en caso de envío, deben organizarse en bloque JSON Array."),
  body("detalles.*.producto_id")
    .optional({ nullable: true })
    .isInt({ min: 1 })
    .withMessage("ID de producto inválido en nodo referenciado."),
  body("detalles.*.almacen_id")
    .optional({ nullable: true })
    .isInt({ min: 1 })
    .withMessage("Bodega no reconocida según mapeo maestro."),
  body("detalles.*.cantidad")
    .optional({ nullable: true })
    .isFloat({ gt: 0 })
    .withMessage("Inversión de cantidad irrazonable evaluada. Utilice métrica positiva."),
];

/**
 * Restringe la suma incremental unitaria a validadores de inventario positivos.
 */
const addDetalleValidator = [
  body("producto_id")
    .notEmpty()
    .withMessage("El producto_id de catálogo es mandatorio en peticiones atómicas.")
    .isInt({ min: 1 })
    .withMessage("Referencia posicional a catalogo inoperante."),
  body("almacen_id")
    .notEmpty()
    .withMessage("La ubicación (Almacén) de la cual descontar es crítica obligatoria.")
    .isInt({ min: 1 })
    .withMessage("Bodega de retiro incorrecta."),
  body("cantidad")
    .notEmpty()
    .withMessage("Indique la magnitud estricta de retiro por referencia.")
    .isFloat({ gt: 0 })
    .withMessage("Para sumar, se precisa en rigor cantidades decimales o naturales mayores a 0."),
];

/**
 * Filtro semántico para la anulación y auditoría.
 */
const anularValidator = [
  body("motivo").optional().isString().isLength({ max: 255 }).withMessage("Sobrepasó el máximo caracteres auditados por anulación de 255."),
];

module.exports = { createValidator, addDetalleValidator, idParamValidator, detalleIdParamValidator, anularValidator };
