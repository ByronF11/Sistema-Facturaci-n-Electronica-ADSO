/**
 * @file pagos.controller.js
 * @description Controlador para el Módulo de Tesorería (Pagos).
 * Facilita la interacción HTTP para registrar abonos, anulaciones y
 * visualización de historiales de recaudación en facturas comerciales.
 */

const pagosService = require("./pagos.service");
const responseHelper = require("../../utils/responseHelper");
const { handleValidation } = require("../../utils/validationHelper");
const { parsePagination, buildMeta } = require("../../utils/paginationHelper");

/**
 * Registra un nuevo abono monetario asociado a una Factura vigente.
 * @param {import('express').Request} req - JSON de la transacción financiera.
 * @param {import('express').Response} res - Respuesta Express.
 * @param {import('express').NextFunction} next - Error handler.
 */
async function registrarPago(req, res, next) {
  try {
    if (!handleValidation(req, res)) return;
    const result = await pagosService.registrarPago(req.body, req.user.id, req.user.rol);
    return responseHelper.created(res, result, "Abono / Pago registrado exitosamente al sistema.");
  } catch (error) {
    next(error);
  }
}

/**
 * Renderiza el panel analítico (tablero) resumen de recaudos y cartera pendiente.
 * Carga información de KPIs filtrada por plazos predeterminados.
 * @param {import('express').Request} req - Petición con query params.
 * @param {import('express').Response} res - Respuesta Express.
 * @param {import('express').NextFunction} next - Error handler.
 */
async function getDashboard(req, res, next) {
  try {
    const pagination = parsePagination(req.query);
    const result = await pagosService.getDashboard({
      ...pagination,
      view: req.query.view || "CON_SALDO",
      search: req.query.search || "",
      plazo_dias: req.query.plazo_dias || 30,
    });
    const meta = buildMeta(pagination.page, pagination.limit, result.total);
    return responseHelper.success(res, { summary: result.summary, items: result.items, meta }, "Tablero financiero de tesorería obtenido.");
  } catch (error) {
    next(error);
  }
}

/**
 * Retorna todos los registros históricos de pagos recibidos exitosamente.
 * @param {import('express').Request} req - Petición.
 * @param {import('express').Response} res - Respuesta.
 * @param {import('express').NextFunction} next - Error handler.
 */
async function getPagos(req, res, next) {
  try {
    const result = await pagosService.getPagos();
    return responseHelper.success(res, result, "Listado general de cobros obtenido.");
  } catch (error) {
    next(error);
  }
}

/**
 * Extrae específicamente un registro de pago y los metadatos de la factura pagada.
 * @param {import('express').Request} req - ID paramatrizado del pago.
 * @param {import('express').Response} res - Respuesta.
 * @param {import('express').NextFunction} next - Error handler.
 */
async function getPagoById(req, res, next) {
  try {
    if (!handleValidation(req, res)) return;
    const id = parseInt(req.params.id, 10);
    const result = await pagosService.getPagoById(id);
    return responseHelper.success(res, result, "Detalle del recibo de caja obtenido.");
  } catch (error) {
    next(error);
  }
}

/**
 * Reconstruye el estado de cuenta y la colección completa de recibos parciales de una Factura.
 * @param {import('express').Request} req - ID paramatrizado de la Factura.
 * @param {import('express').Response} res - Respuesta.
 * @param {import('express').NextFunction} next - Error handler.
 */
async function getPagosFactura(req, res, next) {
  try {
    if (!handleValidation(req, res)) return;
    const facturaId = parseInt(req.params.id, 10);
    const result = await pagosService.getPagosFactura(facturaId);
    return responseHelper.success(res, result, "Historial de abonos ligados a la factura recuperados.");
  } catch (error) {
    next(error);
  }
}

/**
 * Ejecuta la suspensión (retroceso contable) de un pago emitido por error de sucursal.
 * @param {import('express').Request} req - ID paramatrizado y motivo causal.
 * @param {import('express').Response} res - Respuesta.
 * @param {import('express').NextFunction} next - Error handler.
 */
async function anular(req, res, next) {
  try {
    if (!handleValidation(req, res)) return;
    const id = parseInt(req.params.id, 10);
    const result = await pagosService.anular(id, req.body.motivo, req.user.id, req.user.rol);
    return responseHelper.success(res, result, "El pago ha sido anulado, se restauró el balance por cobrar.");
  } catch (error) {
    next(error);
  }
}

module.exports = { registrarPago, getDashboard, getPagos, getPagoById, getPagosFactura, anular };
