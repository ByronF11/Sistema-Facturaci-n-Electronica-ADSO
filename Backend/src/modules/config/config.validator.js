/**
 * @file config.validator.js
 * @description Filtros paramétricos robustos provistos por la librería JOI.
 * Impide la inyección de Resoluciones de DIAN con longitudes masivas que colapsen la BD 
 * o IVAs alterados en payloads perversos.
 */

const Joi = require("joi");
const { AppError } = require("../../utils/AppError");

/** Esquema unitario para Atomo de IVA. */
const schema = Joi.object({
  valor: Joi.number().min(0).max(50).required(),
});

/** Esquema volumétrico comercial para Identidad. */
const systemSchema = Joi.object({
  nombre_empresa: Joi.string().trim().max(150).required(),
  nit_rut: Joi.string().trim().max(40).allow("").required(),
  direccion: Joi.string().trim().max(180).allow("").required(),
  telefono: Joi.string().trim().max(40).allow("").required(),
  email_contacto: Joi.string().trim().email({ tlds: { allow: false } }).allow("").required(),
  prefijo_factura: Joi.string().trim().max(12).pattern(/^[A-Z0-9\-]+$/).required(),
  numero_inicial: Joi.number().integer().min(1).max(999999999).required(),
  resolucion_legal: Joi.string().allow("").max(5000).required(),
  vigencia_resolucion: Joi.date().allow(null, "").required(),
  url_logo: Joi.string().allow("").max(2000000).required(),
  pie_factura: Joi.string().allow("").max(2000).required(),
});

/**
 * Barrera defensora contra inyecciones hacia las Tasas de Iva.
 */
function updateIvaValidator(req, res, next) {
  const { error } = schema.validate(req.body, { abortEarly: false });
  if (error) {
    const details = error.details.map((d) => d.message);
    return next(new AppError("Restricción Activa: El gravamen comercial IVA se rige entre 0 y 50 de amplitud.", 422, details));
  }

  return next();
}

/**
 * Barrera purificadora para el bloque de Configuración Empresarial global.
 */
function updateSystemConfigValidator(req, res, next) {
  const { error, value } = systemSchema.validate(req.body, { abortEarly: false, stripUnknown: true });
  if (error) {
    const details = error.details.map((d) => d.message);
    return next(new AppError("Cuerpos de Configuración corruptos o sobre-extendidos.", 422, details));
  }

  req.body = value;
  return next();
}

module.exports = {
  updateIvaValidator,
  updateSystemConfigValidator,
};
