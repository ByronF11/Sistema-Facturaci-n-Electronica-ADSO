/**
 * @file impuesto.controller.js
 * @description Controlador para el mantenimiento del catálogo de impuestos.
 * Maneja las peticiones HTTP relacionadas a la base gravable aplicable
 * a los productos (ej: IVA, ICA, ReteFuente).
 */

const impuestoService = require("./impuesto.service");
const responseHelper = require("../../utils/responseHelper");
const { handleValidation } = require("../../utils/validationHelper");
const { parsePagination, buildMeta } = require("../../utils/paginationHelper");

/**
 * Obtiene el listado completo o paginado de tarifas impositivas.
 * @param {import('express').Request} req - Petición con criterios de paginación.
 * @param {import('express').Response} res - Respuesta Express.
 * @param {import('express').NextFunction} next - Error handler.
 */
async function findAll(req, res, next) {
  try {
    const pagination = parsePagination(req.query);
    const { items, total } = await impuestoService.findAll(pagination);
    const meta = buildMeta(pagination.page, pagination.limit, total);
    return responseHelper.success(res, { items, meta }, "Catálogo de impuestos obtenido exitosamente.");
  } catch (error) {
    next(error);
  }
}

/**
 * Recupera el registro detallado de un impuesto por su identificador.
 * @param {import('express').Request} req - Petición con el ID del impuesto.
 * @param {import('express').Response} res - Respuesta Express.
 * @param {import('express').NextFunction} next - Error handler.
 */
async function findById(req, res, next) {
  try {
    const impuesto = await impuestoService.findById(req.params.id);
    return responseHelper.success(res, impuesto, "Detalle del impuesto obtenido.");
  } catch (error) {
    next(error);
  }
}

/**
 * Registra una nueva configuración de impuesto/tarifa en el sistema.
 * @param {import('express').Request} req - Datos del impuesto.
 * @param {import('express').Response} res - Respuesta Express.
 * @param {import('express').NextFunction} next - Error handler.
 */
async function create(req, res, next) {
  try {
    if (!handleValidation(req, res)) return;
    const impuesto = await impuestoService.create(req.body, req.user.id, req.user.rol);
    return responseHelper.created(res, impuesto, "Impuesto creado y disponible en el catálogo.");
  } catch (error) {
    next(error);
  }
}

/**
 * Modifica las particularidades de un impuesto que aún no se ha cruzado masivamente.
 * @param {import('express').Request} req - ID y datos a modificar.
 * @param {import('express').Response} res - Respuesta Express.
 * @param {import('express').NextFunction} next - Error handler.
 */
async function update(req, res, next) {
  try {
    if (!handleValidation(req, res)) return;
    const impuesto = await impuestoService.update(req.params.id, req.body, req.user.id, req.user.rol);
    return responseHelper.success(res, impuesto, "Impuesto actualizado correctamente.");
  } catch (error) {
    next(error);
  }
}

/**
 * Procesa la eliminación/inactivación del impuesto para retirarlo del catálogo activo.
 * @param {import('express').Request} req - ID del impuesto.
 * @param {import('express').Response} res - Respuesta Express.
 * @param {import('express').NextFunction} next - Error handler.
 */
async function remove(req, res, next) {
  try {
    await impuestoService.remove(req.params.id, req.user.rol, req.user.id);
    return responseHelper.success(res, null, "Impuesto retirado exitosamente del sistema.");
  } catch (error) {
    next(error);
  }
}

/**
 * Permite cambiar conmutativamente el estado comercial activo/inactivo (Soft Delete rápido).
 * @param {import('express').Request} req - ID y validación del estado entrante.
 * @param {import('express').Response} res - Respuesta Express.
 * @param {import('express').NextFunction} next - Error handler.
 */
async function toggleStatus(req, res, next) {
  try {
    if (!handleValidation(req, res)) return;
    const impuesto = await impuestoService.toggleStatus(req.params.id, req.body.activo, req.user.id, req.user.rol);
    return responseHelper.success(res, impuesto, "Actualización de visibilidad aplicada.");
  } catch (error) {
    next(error);
  }
}

module.exports = { findAll, findById, create, update, remove, toggleStatus };
