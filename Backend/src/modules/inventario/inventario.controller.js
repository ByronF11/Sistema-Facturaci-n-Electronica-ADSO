/**
 * @file inventario.controller.js
 * @description Controlador de inventario.
 * Gestiona los endpoints para ajustes manuales de stock, traslados entre almacenes
 * y reportes de existencias y movimientos.
 */

const inventarioService = require("./inventario.service");
const responseHelper = require("../../utils/responseHelper");
const { handleValidation } = require("../../utils/validationHelper");
const { parsePagination, buildMeta } = require("../../utils/paginationHelper");

/**
 * Endpoint para forzar o registrar ajustes manuales (entradas/salidas).
 * @param {import('express').Request} req - Petición con detalles del ajuste.
 * @param {import('express').Response} res - Respuesta Express.
 * @param {import('express').NextFunction} next - Error handler.
 */
async function ajustarStock(req, res, next) {
  try {
    if (!handleValidation(req, res)) return;
    const result = await inventarioService.ajustarStock(req.body, req.user.id, req.user.rol);
    return responseHelper.created(res, result, "Ajuste de inventario aplicado exitosamente.");
  } catch (error) {
    next(error);
  }
}

/**
 * Endpoint para mover mercancía entre dos almacenes físicos.
 * @param {import('express').Request} req - Petición con origen y destino.
 * @param {import('express').Response} res - Respuesta Express.
 * @param {import('express').NextFunction} next - Error handler.
 */
async function trasladarStock(req, res, next) {
  try {
    if (!handleValidation(req, res)) return;
    const result = await inventarioService.trasladarStock(req.body, req.user.id, req.user.rol);
    return responseHelper.created(res, result, "Traslado de mercancía completado con éxito.");
  } catch (error) {
    next(error);
  }
}

/**
 * Obtiene las existencias actuales de productos, opcionalmente filtradas por almacén.
 * @param {import('express').Request} req - Query params (almacen_id, paginación).
 * @param {import('express').Response} res - Respuesta Express.
 * @param {import('express').NextFunction} next - Error handler.
 */
async function getStock(req, res, next) {
  try {
    const pagination = parsePagination(req.query);
    pagination.almacen_id = req.query.almacen_id || "all";
    const { items, total } = await inventarioService.getStock(pagination);
    const meta = buildMeta(pagination.page, pagination.limit, total);
    return responseHelper.success(res, { items, meta }, "Consulta de existencias (stock) procesada.");
  } catch (error) {
    next(error);
  }
}

/**
 * Obtiene métricas globales de valorización y alertas de stock bajo.
 * @param {import('express').Request} req - Petición.
 * @param {import('express').Response} res - Respuesta Express.
 * @param {import('express').NextFunction} next - Error handler.
 */
async function getResumen(req, res, next) {
  try {
    const result = await inventarioService.getResumen();
    return responseHelper.success(res, result, "KPIs y métricas de inventario recuperados.");
  } catch (error) {
    next(error);
  }
}

/**
 * Obtiene el kardex o log histórico de movimientos de inventario.
 * @param {import('express').Request} req - Query params (paginación).
 * @param {import('express').Response} res - Respuesta Express.
 * @param {import('express').NextFunction} next - Error handler.
 */
async function getMovimientos(req, res, next) {
  try {
    const pagination = parsePagination(req.query);
    const { items, total } = await inventarioService.getMovimientos(pagination);
    const meta = buildMeta(pagination.page, pagination.limit, total);
    return responseHelper.success(res, { items, meta }, "Historial de movimientos de kardex obtenido.");
  } catch (error) {
    next(error);
  }
}

module.exports = { ajustarStock, trasladarStock, getStock, getMovimientos, getResumen };
