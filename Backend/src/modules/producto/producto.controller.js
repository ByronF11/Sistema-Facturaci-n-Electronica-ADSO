/**
 * @file producto.controller.js
 * @description Controlador del Catálogo de Productos y Servicios.
 * Administra el alta, baja, actualización y consulta de artículos, 
 * junto con la extracción de Inteligencia de Negocios (Analíticas).
 */

const productoService = require("./producto.service");
const responseHelper = require("../../utils/responseHelper");
const { handleValidation } = require("../../utils/validationHelper");
const { parsePagination, buildMeta } = require("../../utils/paginationHelper");

/**
 * Recopila el Maestro de Artículos (Paginado).
 * @param {import('express').Request} req - Petición con criterios de búsqueda (search).
 * @param {import('express').Response} res - Respuesta Express.
 * @param {import('express').NextFunction} next - Error handler.
 */
async function findAll(req, res, next) {
  try {
    const pagination = parsePagination(req.query);
    const { items, total } = await productoService.findAll(pagination);
    const meta = buildMeta(pagination.page, pagination.limit, total);
    return responseHelper.success(res, { items, meta }, "Catálogo de artículos obtenido con éxito.");
  } catch (error) {
    next(error);
  }
}

/**
 * Consulta minuciosa de la ficha comercial de un único artículo corporativo.
 * @param {import('express').Request} req - ID paramatrizado base.
 * @param {import('express').Response} res - Respuesta Express.
 * @param {import('express').NextFunction} next - Error handler.
 */
async function findById(req, res, next) {
  try {
    const producto = await productoService.findById(req.params.id);
    return responseHelper.success(res, producto, "Ficha del producto extraída.");
  } catch (error) {
    next(error);
  }
}

/**
 * Ingreso formal de un nuevo SKU o Referencia al inventario vendible.
 * Inicializa contadores de stock si se configura la primera inyección logística.
 * @param {import('express').Request} req - JSON descriptor del artículo.
 * @param {import('express').Response} res - Respuesta Express.
 * @param {import('express').NextFunction} next - Error handler.
 */
async function create(req, res, next) {
  try {
    if (!handleValidation(req, res)) return;
    const producto = await productoService.create(req.body, req.user.id, req.user.rol);
    return responseHelper.created(res, producto, "Referencia comercial catalogada en firme.");
  } catch (error) {
    next(error);
  }
}

/**
 * Aplica correcciones a precios, gravamen o descripciones de artículos existentes.
 * @param {import('express').Request} req - Atributos alterados.
 * @param {import('express').Response} res - Respuesta Express.
 * @param {import('express').NextFunction} next - Error handler.
 */
async function update(req, res, next) {
  try {
    if (!handleValidation(req, res)) return;
    const producto = await productoService.update(req.params.id, req.body, req.user.id, req.user.rol);
    return responseHelper.success(res, producto, "Modificación en maestro de artículos guardada.");
  } catch (error) {
    next(error);
  }
}

/**
 * Deshabilita o suprime definitivamente (dependiendo del historial contable) un producto.
 * @param {import('express').Request} req - ID de destino.
 * @param {import('express').Response} res - Respuesta Express.
 * @param {import('express').NextFunction} next - Error handler.
 */
async function remove(req, res, next) {
  try {
    await productoService.remove(req.params.id, req.user.rol, req.user.id);
    return responseHelper.success(res, null, "Resolución de baja de producto aplicada satisfactoriamente.");
  } catch (error) {
    next(error);
  }
}

/**
 * Generador de Big Data. Evalúa rentabilidad y salud técnica del inventario en masa.
 * @param {import('express').Request} req - Petición estándar.
 * @param {import('express').Response} res - Respuesta Express.
 * @param {import('express').NextFunction} next - Error handler.
 */
async function getAnaliticas(req, res, next) {
  try {
    console.log(`[Auditoría] Reporte Inteligencia Comercial solicitado por Operador #${req.user.id}`);
    const analiticas = await productoService.getAnaliticas();
    return responseHelper.success(res, analiticas, "Reportes de Inteligencia Operativa y Financiera computados.");
  } catch (error) {
    next(error);
  }
}

module.exports = { findAll, findById, create, update, remove, getAnaliticas };
