/**
 * @file notasCredito.validator.js
 * @description Constantes y funciones de validación. Blindaje contra discrepancias sintácticas 
 * y aritméticas referidas al cruzamiento de arrays para resoluciones crediticias.
 */

const { body, param, query } = require("express-validator");

/**
 * Validaciones fuertes de estructura JSON para los array de objetos de bodega/devolución.
 */
const generarNotaCreditoValidator = [
  body("factura_id")
    .notEmpty()
    .withMessage("Obligatorio anclar legalmente a una factura originaria válida.")
    .isInt({ min: 1 })
    .withMessage("Integridad fallida en ID enlazador."),
  body("motivo")
    .notEmpty()
    .withMessage("Declare razón justificable fiscalmente.")
    .isIn(["DEVOLUCION", "ANULACION_ERROR", "DESCUENTO_CONCEDIDO"])
    .withMessage("Dictamen del catálogo inamovible rebasado. Acorde a lo estipulado."),
  body("detalles")
    .isArray({ min: 1 })
    .withMessage("Vector lógico debe contener mínimamente un grupo devuelto."),
  body("detalles.*.producto_id")
    .notEmpty()
    .withMessage("Desfase en la codificación de producto para iterador evaluado.")
    .isInt({ min: 1 })
    .withMessage("Corresponde código de artículo natural en el formato."),
  body("detalles.*.almacen_id")
    .notEmpty()
    .withMessage("Destino o proveniencia del espacio georeferenciado extraviado.")
    .isInt({ min: 1 })
    .withMessage("Identificador de almacén erróneo."),
  body("detalles.*.cantidad")
    .notEmpty()
    .withMessage("La medición total de desestimiento es obligatoria.")
    .isInt({ min: 1 })
    .withMessage("Las mermas o reversiones evaluan mínimos enteros positivos en la formulación."),
];

/** Verificación de impresos comerciales en string. */
const numeroQueryValidator = [
  query("numero")
    .notEmpty()
    .withMessage("Digite la estructura o serie buscada completa.")
    .isLength({ min: 4, max: 40 })
    .withMessage("Límites exhorbitantes o reducidos para número correlativo no contemplados."),
];

/** Puntero relacional a Nota Crédito */
const idParamValidator = [
  param("id").isInt({ min: 1 }).withMessage("Puntero URL en la entidad principal inasequible."),
];

/** Puntero relacional a Facturación Matriz */
const facturaIdParamValidator = [
  param("facturaId").isInt({ min: 1 }).withMessage("Reconocimiento numérico de ID Padre corrupto."),
];

/** Auditoría estricta por string descriptivo. */
const anularValidator = [
  body("motivo")
    .optional()
    .isString()
    .isLength({ max: 255 })
    .withMessage("Rango argumental sobrepasa lo permitivo como longitud estándar DB."),
];

module.exports = {
  generarNotaCreditoValidator,
  numeroQueryValidator,
  idParamValidator,
  facturaIdParamValidator,
  anularValidator,
};
