/**
 * @file factura.controller.js
 * @description Controlador para la gestión principal de facturas de venta.
 * Expone endpoints para la búsqueda, creación, edición de detalles en borrador,
 * confirmación y anulación de facturas comerciales.
 */

const facturaService = require("./factura.service");
const responseHelper = require("../../utils/responseHelper");
const { handleValidation } = require("../../utils/validationHelper");
const { parsePagination, buildMeta } = require("../../utils/paginationHelper");

/**
 * Obtiene el listado paginado de facturas aplicando filtros avanzados.
 * @param {import('express').Request} req - Petición con query params (estado, cliente, fechas, etc).
 * @param {import('express').Response} res - Respuesta Express.
 * @param {import('express').NextFunction} next - Error handler.
 */
async function getAll(req, res, next) {
  try {
    const pagination = parsePagination(req.query);
    pagination.estado = req.query.estado || null;
    pagination.cliente_id = req.query.cliente_id || null;
    pagination.numero = req.query.numero || null;
    pagination.fecha_desde = req.query.fecha_desde || null;
    pagination.fecha_hasta = req.query.fecha_hasta || null;
    pagination.origen = req.query.origen || null;

    const { items, total } = await facturaService.findAll(pagination);
    const meta = buildMeta(pagination.page, pagination.limit, total);

    return responseHelper.success(res, { items, meta }, "Listado de facturas obtenido correctamente.");
  } catch (error) {
    next(error);
  }
}

/**
 * Recupera el detalle completo de una factura, incluyendo sus ítems.
 * @param {import('express').Request} req - Petición con el ID de la factura.
 * @param {import('express').Response} res - Respuesta Express.
 * @param {import('express').NextFunction} next - Error handler.
 */
async function getById(req, res, next) {
  try {
    if (!handleValidation(req, res)) return;
    const id = parseInt(req.params.id, 10);
    const factura = await facturaService.findById(id);
    return responseHelper.success(res, factura, "Detalle de la factura obtenido exitosamente.");
  } catch (error) {
    next(error);
  }
}

/**
 * Inicializa una nueva factura en estado BORRADOR.
 * @param {import('express').Request} req - Petición con cliente_id.
 * @param {import('express').Response} res - Respuesta Express.
 * @param {import('express').NextFunction} next - Error handler.
 */
async function create(req, res, next) {
  try {
    if (!handleValidation(req, res)) return;

    const result = await facturaService.create(req.body, req.user.id, req.user.rol);
    return responseHelper.created(res, result, "Factura iniciada como borrador exitosamente.");
  } catch (error) {
    next(error);
  }
}

/**
 * Agrega un nuevo ítem (producto) a una factura que se encuentra en BORRADOR.
 * @param {import('express').Request} req - Petición con producto, cantidad, almacen.
 * @param {import('express').Response} res - Respuesta Express.
 * @param {import('express').NextFunction} next - Error handler.
 */
async function addDetalle(req, res, next) {
  try {
    if (!handleValidation(req, res)) return;
    const facturaId = parseInt(req.params.id, 10);
    const detalle = await facturaService.addDetalle(facturaId, req.body, req.user.id, req.user.rol);
    return responseHelper.success(res, detalle, "Ítem agregado a la factura correctamente.");
  } catch (error) {
    next(error);
  }
}

/**
 * Elimina un ítem específico de una factura en estado BORRADOR.
 * @param {import('express').Request} req - Petición con ID de factura y detalle.
 * @param {import('express').Response} res - Respuesta Express.
 * @param {import('express').NextFunction} next - Error handler.
 */
async function deleteDetalle(req, res, next) {
  try {
    if (!handleValidation(req, res)) return;
    const facturaId = parseInt(req.params.id, 10);
    const detalleId = parseInt(req.params.detalleId, 10);
    const factura = await facturaService.deleteDetalle(facturaId, detalleId, req.user.id, req.user.rol);
    return responseHelper.success(res, factura, "Ítem removido de la factura.");
  } catch (error) {
    next(error);
  }
}

/**
 * Confirma (emite) definitivamente una factura, consolidando sus totales y saldos.
 * @param {import('express').Request} req - Petición con el ID de la factura.
 * @param {import('express').Response} res - Respuesta Express.
 * @param {import('express').NextFunction} next - Error handler.
 */
async function confirmar(req, res, next) {
  try {
    if (!handleValidation(req, res)) return;
    const id = parseInt(req.params.id, 10);
    const factura = await facturaService.confirmar(id, req.user.id, req.user.rol);
    return responseHelper.success(res, factura, "Factura confirmada y emitida con éxito.");
  } catch (error) {
    next(error);
  }
}

/**
 * Anula una factura que no ha sido pagada, registrando el motivo.
 * @param {import('express').Request} req - Petición con ID de factura y motivo.
 * @param {import('express').Response} res - Respuesta Express.
 * @param {import('express').NextFunction} next - Error handler.
 */
async function anular(req, res, next) {
  try {
    if (!handleValidation(req, res)) return;
    const id = parseInt(req.params.id, 10);
    const motivo = req.body?.motivo || null;
    const factura = await facturaService.anular(id, motivo, req.user.id, req.user.rol);
    return responseHelper.success(res, factura, "La factura ha sido anulada.");
  } catch (error) {
    next(error);
  }
}

module.exports = { getAll, getById, create, addDetalle, deleteDetalle, confirmar, anular };
