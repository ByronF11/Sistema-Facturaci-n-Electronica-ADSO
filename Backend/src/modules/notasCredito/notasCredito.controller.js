/**
 * @file notasCredito.controller.js
 * @description Controlador de Notas de Crédito.
 * Administra el ciclo de vida de las devoluciones, anulaciones con impacto
 * financiero y cruces de saldos a favor documentados oficialmente.
 */

const notasCreditoService = require("./notasCredito.service");
const responseHelper = require("../../utils/responseHelper");
const { handleValidation } = require("../../utils/validationHelper");

/**
 * Endpoint para emitir una nueva Nota de Crédito sobre una factura existente.
 * Valida la existencia de saldos, genera asientos contables de reversión e inventario lógico.
 * @param {import('express').Request} req - Petición con factura, motivo y detalles.
 * @param {import('express').Response} res - Respuesta Express.
 * @param {import('express').NextFunction} next - Error handler.
 */
async function generarNotaCredito(req, res, next) {
  try {
    if (!handleValidation(req, res)) return;
    const result = await notasCreditoService.generarNotaCredito(req.body, req.user.id, req.user.rol);
    return responseHelper.created(res, result, "Nota de Crédito expedida y vinculada exitosamente.");
  } catch (error) {
    next(error);
  }
}

/**
 * Consulta de diagnóstico antes de generar una devolución: pre-carga la factura y sus detalles vivos.
 * @param {import('express').Request} req - Query con número de factura.
 * @param {import('express').Response} res - Respuesta Express.
 * @param {import('express').NextFunction} next - Error handler.
 */
async function buscarFactura(req, res, next) {
  try {
    if (!handleValidation(req, res)) return;
    const result = await notasCreditoService.buscarFacturaPorNumero(req.query.numero);
    return responseHelper.success(res, result, "Información de la factura encontrada y precargada.");
  } catch (error) {
    next(error);
  }
}

/**
 * Extrae todo el listado global de Notas de Crédito emitidas en el sistema.
 * @param {import('express').Request} req - Petición HTTP.
 * @param {import('express').Response} res - Respuesta Express.
 * @param {import('express').NextFunction} next - Error handler.
 */
async function getNotasCredito(req, res, next) {
  try {
    const notas = await notasCreditoService.getNotasCredito();
    return responseHelper.success(res, notas, "Registro global de Notas de Crédito recuperado.");
  } catch (error) {
    next(error);
  }
}

/**
 * Exposición del desglose de una Nota de Crédito específica (Detalles, motivos, totales, base contable).
 * @param {import('express').Request} req - Param con ID de Nota de Crédito.
 * @param {import('express').Response} res - Respuesta Express.
 * @param {import('express').NextFunction} next - Error handler.
 */
async function getNotaCreditoById(req, res, next) {
  try {
    if (!handleValidation(req, res)) return;
    const id = parseInt(req.params.id, 10);
    const nota = await notasCreditoService.getNotaCreditoById(id);
    return responseHelper.success(res, nota, "Desglose de Nota de Crédito obtenido.");
  } catch (error) {
    next(error);
  }
}

/**
 * Entrega la cadena de Notas de Crédito amarradas al ID de una única Factura Matriz.
 * @param {import('express').Request} req - Param con facturaId.
 * @param {import('express').Response} res - Respuesta Express.
 * @param {import('express').NextFunction} next - Error handler.
 */
async function getNotasCreditoByFactura(req, res, next) {
  try {
    if (!handleValidation(req, res)) return;
    const facturaId = parseInt(req.params.facturaId, 10);
    const notas = await notasCreditoService.getNotasCreditoByFactura(facturaId);
    return responseHelper.success(res, notas, "Historial de devoluciones asociadas a la factura obtenido.");
  } catch (error) {
    next(error);
  }
}

/**
 * Cancela administrativamente (Anulación) una Nota de Crédito por errores de digitación o fraude.
 * @param {import('express').Request} req - ID a anular y motivo.
 * @param {import('express').Response} res - Respuesta Express.
 * @param {import('express').NextFunction} next - Error handler.
 */
async function anular(req, res, next) {
  try {
    if (!handleValidation(req, res)) return;
    const id = parseInt(req.params.id, 10);
    const nota = await notasCreditoService.anular(id, req.body.motivo, req.user.id, req.user.rol);
    return responseHelper.success(res, nota, "La Nota de Crédito fue irrevocablemente anulada del periodo.");
  } catch (error) {
    next(error);
  }
}

module.exports = {
  generarNotaCredito,
  buscarFactura,
  getNotasCredito,
  getNotaCreditoById,
  getNotasCreditoByFactura,
  anular,
};
