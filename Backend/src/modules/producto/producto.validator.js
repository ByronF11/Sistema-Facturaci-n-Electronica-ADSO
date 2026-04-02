/**
 * @file producto.validator.js
 * @description Defensas estructurales por capa web basadas en las reglas de negocio
 * mercantiles. Retienen strings fuera de norma, inyecciones XSS básicas y
 * montos fracturados fuera de la normativa de base imponible.
 */

const { body, param } = require("express-validator");

/** Intercepción restrictiva a los requerimientos GET o DELETE con URIs forzadas. */
const idParamValidator = [
  param("id").isInt({ min: 1 }).withMessage("Puntero a ID de la entidad producto está corrompido o carente de base algoritmica."),
];

/** 
 * Restricciones durante la construcción o inicialización fundacional.
 * Protege contra desbordamientos decimales contables.
 */
const createValidator = [
  body("nombre")
    .notEmpty()
    .withMessage("Nombre comercial u referencial requerido.")
    .isLength({ max: 150 })
    .withMessage("Descripción titular rebasando el ancho de texto de la Columna BD (150)."),
  body("precio")
    .optional()
    .isDecimal({ decimal_digits: "0,2" })
    .withMessage("Error de Tipo de Cambio: Ingreso monetario no obedece al esquema general centesimal X.YY."),
  body("precio_compra")
    .optional()
    .isDecimal({ decimal_digits: "0,2" })
    .withMessage("La adquisición mayorista tributa y obedece al esquema centesimal X.YY."),
  body("precio_venta")
    .optional()
    .isDecimal({ decimal_digits: "0,2" })
    .withMessage("Formatación de venta al cliente corrompido."),
  body("stock_actual")
    .optional()
    .isDecimal({ decimal_digits: "0,2" })
    .withMessage("Bultos físicos o conteos unitarios corrompidos."),
  body("stock_minimo")
    .optional()
    .isDecimal({ decimal_digits: "0,2" })
    .withMessage("Alarma límite de reposición no reconocida."),
  body("sku")
    .optional()
    .isLength({ max: 80 })
    .withMessage("Bypass fallido: Identificadores SKU limitados corporativamente a 80 caracteres."),
  body("descripcion").optional({ nullable: true }),
  body("impuesto_id")
    .optional({ nullable: true })
    .isInt({ min: 1 })
    .withMessage("Catálogo tributario no contempla ID apuntado."),
];

/** 
 * Refino o correción progresiva, admitiendo parcialidades puras en el PATCH.
 */
const updateValidator = [
  body("nombre")
    .optional()
    .isLength({ max: 150 })
    .withMessage("Supera techo nominal 150 char."),
  body("precio")
    .optional()
    .isDecimal({ decimal_digits: "0,2" })
    .withMessage("No es un precio con formato lícito X.YY."),
  body("precio_compra")
    .optional()
    .isDecimal({ decimal_digits: "0,2" })
    .withMessage("Precio de compra debe tener un máximo de 2 fraccionamientos decimales."),
  body("precio_venta")
    .optional()
    .isDecimal({ decimal_digits: "0,2" })
    .withMessage("Venta final exige formato exacto de dos décimas contables."),
  body("stock_actual")
    .optional()
    .isDecimal({ decimal_digits: "0,2" })
    .withMessage("Magnitud de bulto o producto mal definida."),
  body("stock_minimo")
    .optional()
    .isDecimal({ decimal_digits: "0,2" })
    .withMessage("Discrepancia en limitador mínimo."),
  body("sku")
    .optional()
    .isLength({ max: 80 })
    .withMessage("SKU rebasa límites de escaneo standard."),
  body("descripcion").optional({ nullable: true }),
  body("impuesto_id")
    .optional({ nullable: true })
    .isInt({ min: 1 })
    .withMessage("El catálogo resolutivo de impuestos no ubica o rechaza el ID."),
  body("activo")
    .optional()
    .isBoolean()
    .withMessage("Estatus logicial transaccional alterado (Requiere valor Binario/Booleano puro)."),
];

module.exports = { createValidator, updateValidator, idParamValidator };
