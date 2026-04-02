/**
 * @file cierre.controller.js
 * @description Controlador para la gestión de cierres contables mensuales.
 * Permite la generación de resúmenes de periodos, ejecución de cierres definitivos
 * y anulación de los mismos bajo condiciones controladas.
 */

const cierreService = require("./cierre.service");
const responseHelper = require("../../utils/responseHelper");
const { handleValidation } = require("../../utils/validationHelper");

/**
 * Ejecuta el cierre contable de un mes específico.
 * @param {import('express').Request} req - Petición con anio y mes en el body.
 * @param {import('express').Response} res - Respuesta Express.
 * @param {import('express').NextFunction} next - Error handler.
 */
async function cerrarMes(req, res, next) {
  try {
    if (!handleValidation(req, res)) return;
    const result = await cierreService.cerrarMes(req.body, req.user.id, req.user.rol);
    return responseHelper.created(res, result, "Cierre mensual procesado y finalizado exitosamente.");
  } catch (error) {
    next(error);
  }
}

/**
 * Obtiene el detalle de un cierre ya ejecutado para un periodo.
 * @param {import('express').Request} req - Petición con :anio y :mes en los parámetros.
 * @param {import('express').Response} res - Respuesta Express.
 * @param {import('express').NextFunction} next - Error handler.
 */
async function getCierrePeriodo(req, res, next) {
  try {
    if (!handleValidation(req, res)) return;
    const anio = parseInt(req.params.anio, 10);
    const mes = parseInt(req.params.mes, 10);
    const data = await cierreService.getCierrePeriodo(anio, mes);
    return responseHelper.success(res, data, "Detalle del cierre mensual obtenido.");
  } catch (error) {
    next(error);
  }
}

/**
 * Genera un resumen informativo de los movimientos de un periodo (sin ejecutar el cierre).
 * @param {import('express').Request} req - Petición con :anio y :mes.
 * @param {import('express').Response} res - Respuesta Express.
 * @param {import('express').NextFunction} next - Error handler.
 */
async function getResumenPeriodo(req, res, next) {
  try {
    if (!handleValidation(req, res)) return;
    const anio = parseInt(req.params.anio, 10);
    const mes = parseInt(req.params.mes, 10);
    const data = await cierreService.getResumenPeriodo(anio, mes);
    return responseHelper.success(res, data, "Resumen operativo del periodo generado correctamente.");
  } catch (error) {
    next(error);
  }
}

/**
 * Obtiene el histórico de todos los cierres realizados con filtros opcionales.
 * @param {import('express').Request} req - Petición con filtros en query params.
 * @param {import('express').Response} res - Respuesta Express.
 * @param {import('express').NextFunction} next - Error handler.
 */
async function getCierres(req, res, next) {
  try {
    const data = await cierreService.getCierres(req.query);
    return responseHelper.success(res, data, "Histórico de cierres mensuales recuperado.");
  } catch (error) {
    next(error);
  }
}

/**
 * Anula un cierre contable previamente realizado para permitir correcciones (Solo Administrativo).
 * @param {import('express').Request} req - Petición con :anio, :mes y motivo en el body.
 * @param {import('express').Response} res - Respuesta Express.
 * @param {import('express').NextFunction} next - Error handler.
 */
async function anular(req, res, next) {
  try {
    if (!handleValidation(req, res)) return;
    const anio = parseInt(req.params.anio, 10);
    const mes = parseInt(req.params.mes, 10);
    const data = await cierreService.anular(anio, mes, req.body.motivo, req.user.id, req.user.rol);
    return responseHelper.success(res, data, "El cierre mensual ha sido anulado correctamente.");
  } catch (error) {
    next(error);
  }
}

module.exports = { cerrarMes, getResumenPeriodo, getCierrePeriodo, getCierres, anular };


