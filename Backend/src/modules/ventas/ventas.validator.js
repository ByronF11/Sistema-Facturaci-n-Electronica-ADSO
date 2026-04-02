/**
 * @file ventas.validator.js
 * @description Validadores de entrada para operaciones de punto de venta.
 */

const { body } = require('express-validator');

/**
 * Valida la creación de ventas POS y sus líneas de detalle.
 */
const createVentaValidator = [
  body('cliente_id')
    .notEmpty().withMessage('El cliente es obligatorio.')
    .isInt({ min: 1 }).withMessage('El identificador del cliente debe ser un entero positivo.'),

  body('detalles')
    .isArray({ min: 1 }).withMessage('La venta debe incluir al menos un producto.'),

  body('detalles.*.producto_id')
    .notEmpty().withMessage('Cada detalle debe incluir un producto.')
    .isInt({ min: 1 }).withMessage('El identificador del producto debe ser un entero positivo.'),

  body('detalles.*.almacen_id')
    .notEmpty().withMessage('Cada detalle debe indicar el almacén de origen.')
    .isInt({ min: 1 }).withMessage('El identificador del almacén debe ser un entero positivo.'),

  body('detalles.*.cantidad')
    .notEmpty().withMessage('La cantidad es obligatoria en cada detalle.')
    .isFloat({ gt: 0 }).withMessage('La cantidad debe ser mayor que cero.'),

  body('detalles.*.precio_unitario')
    .notEmpty().withMessage('El precio unitario es obligatorio en cada detalle.')
    .isFloat({ min: 0 }).withMessage('El precio unitario no puede ser negativo.'),

  body('monto_pago')
    .optional()
    .isFloat({ min: 0 }).withMessage('El monto de pago no puede ser negativo.'),

  body('metodo_pago')
    .optional()
    .isIn(['EFECTIVO', 'TARJETA', 'TRANSFERENCIA', 'CREDITO'])
    .withMessage('El método de pago no es válido. Valores permitidos: EFECTIVO, TARJETA, TRANSFERENCIA y CREDITO.')
];

/** Valida la apertura de caja. */
const abrirCajaValidator = [
  body('monto_apertura')
    .optional()
    .isFloat({ min: 0 }).withMessage('El monto de apertura no puede ser negativo.')
];

/** Valida el cierre de caja y el arqueo informado. */
const cerrarCajaValidator = [
  body('monto_cierre')
    .notEmpty().withMessage('El monto de cierre es obligatorio.')
    .isFloat({ min: 0 }).withMessage('El monto de cierre no puede ser negativo.'),
  body('notas')
    .optional()
    .isString().isLength({ max: 500 }).withMessage('Las observaciones no pueden superar los 500 caracteres.')
];

module.exports = { createVentaValidator, abrirCajaValidator, cerrarCajaValidator };
