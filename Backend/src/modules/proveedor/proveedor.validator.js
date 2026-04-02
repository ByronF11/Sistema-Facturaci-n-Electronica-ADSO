/**
 * @file proveedor.validator.js
 * @description Control de calidad, tipos de datos y enumeraciones para ingresos de acreedores.
 * Comprueba que el municipio provenga de fuentes reconocidas (DANE), verifica el canal 
 * bancario y formatea fechas lógicas de reabastecimiento.
 */

const { body, param } = require("express-validator");
const { validateMunicipio } = require("../../utils/geo.validator");

/** Restricción a apuntadores por URL ilegítimos. */
const idParamValidator = [param("id").isInt({ min: 1 }).withMessage("Puntero a ID en la URL de proveedor erróneo (Debe ser numérico).")];

/**
 * Batería de comprobaciones conjuntas asimilables (Heredables en PUT y POST).
 */
const commonFields = [
  body("nombre")
    .optional({ checkFalsy: true })
    .isLength({ max: 150 })
    .withMessage("Capacidad descriptiva titular excedida (Límtte: 150 caracteres)."),

  body("tipo_documento")
    .optional()
    .isIn(["NIT", "CC", "CE", "PASAPORTE"])
    .withMessage("Registro identitario del tipo inválido. Debe pertenecer a estándares nacionales."),

  body("numero_documento")
    .optional({ checkFalsy: true })
    .isLength({ max: 20 })
    .withMessage("Cadena de Registro Mercantil sobrepasada (Límite: 20 caracteres)."),

  body("email")
    .optional({ checkFalsy: true })
    .isEmail()
    .withMessage("Bypass erróneo: La cadena debe respetar semántica de correo web @domain.com."),

  body("ciudad")
    .optional({ checkFalsy: true })
    .custom(validateMunicipio),

  body("plazo_pago")
    .optional()
    .isInt({ min: 0 })
    .withMessage("El plazo pactado contable entre las partes debe corresponder a lapsos enteros de días (Ej: 30, 60 o 90 días)."),

  body("tipo_cuenta")
    .optional()
    .isIn(["AHORROS", "CORRIENTE"])
    .withMessage("Naturaleza transaccional en el convenio debe estar fijado como AHORROS o CORRIENTE."),

  body("categoria")
    .optional()
    .isIn(["INSUMOS", "SERVICIOS_PUBLICOS", "PAPELERIA", "ASEO", "MANTENIMIENTO", "TECNOLOGIA", "OTROS"])
    .withMessage("Definición productiva del contratista inválida o no registrada en sistema maestro."),
];

/** Mandatorios inquebrantables obligatorios durante la afiliación inaugural. */
const createValidator = [
  body("nombre").notEmpty().withMessage("Ausencia crítica de Razón Social / Denominación de servicio."),
  body("numero_documento").notEmpty().withMessage("Referencia Identitaria del Acreedor (NIT/CC) requerida obligatoriamente."),
  body("email").notEmpty().withMessage("Contacto telemático principal obligatorio."),
  body("ciudad").notEmpty().withMessage("Declaración originaria obligatoria."),
  ...commonFields,
];

/** Evaluador permisivo con control sobre bandera Binaria Operativa. */
const updateValidator = [
  ...commonFields,
  body("activo").optional().isBoolean().withMessage("Estatus booleano mal procesado por cliente web."),
];

module.exports = { createValidator, updateValidator, idParamValidator };
