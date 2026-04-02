/**
 * @file cliente.controller.js
 * @description Controlador para la gestión del maestro de clientes.
 * Proporciona endpoints para la administración de datos demográficos,
 * consulta de estados financieros y gestión de saldos a favor.
 */

const clienteService = require("./cliente.service");
const responseHelper = require("../../utils/responseHelper");
const { handleValidation } = require("../../utils/validationHelper");
const { parsePagination, buildMeta } = require("../../utils/paginationHelper");

/**
 * Obtiene el listado paginado de todos los clientes.
 * @param {import('express').Request} req - Petición con parámetros de paginación y búsqueda.
 * @param {import('express').Response} res - Respuesta Express.
 * @param {import('express').NextFunction} next - Error handler.
 */
async function findAll(req, res, next) {
  try {
    const pagination = parsePagination(req.query);
    const { items, total } = await clienteService.findAll(pagination);
    const meta = buildMeta(pagination.page, pagination.limit, total);
    return responseHelper.success(res, { items, meta }, "Listado de clientes obtenido correctamente.");
  } catch (error) {
    next(error);
  }
}

/**
 * Obtiene el detalle completo de un cliente por su ID único.
 * @param {import('express').Request} req - Petición con :id.
 * @param {import('express').Response} res - Respuesta Express.
 * @param {import('express').NextFunction} next - Error handler.
 */
async function findById(req, res, next) {
  try {
    const cliente = await clienteService.findById(req.params.id);
    return responseHelper.success(res, cliente, "Datos del cliente recuperados exitosamente.");
  } catch (error) {
    next(error);
  }
}

/**
 * Consulta el historial de saldos a favor generados para un cliente.
 * @param {import('express').Request} req - Petición con :id.
 * @param {import('express').Response} res - Respuesta Express.
 * @param {import('express').NextFunction} next - Error handler.
 */
async function findSaldoFavor(req, res, next) {
  try {
    const data = await clienteService.findSaldoFavorByCliente(req.params.id);
    return responseHelper.success(res, data, "Información de saldos a favor obtenida.");
  } catch (error) {
    next(error);
  }
}

/**
 * Registra un nuevo cliente en el sistema.
 * @param {import('express').Request} req - Datos del cliente en el body.
 * @param {import('express').Response} res - Respuesta Express.
 * @param {import('express').NextFunction} next - Error handler.
 */
async function create(req, res, next) {
  try {
    if (!handleValidation(req, res)) return;
    const data = {
      ...req.body,
      // Soporte para alias de campos comunes en integraciones
      numero_documento: req.body.numero_documento || req.body.documento,
    };
    const cliente = await clienteService.create(data, req.user.id, req.user.rol);
    return responseHelper.created(res, cliente, "El cliente ha sido registrado satisfactoriamente.");
  } catch (error) {
    next(error);
  }
}

/**
 * Actualiza la información de un cliente existente.
 * @param {import('express').Request} req - ID en params y datos nuevos en body.
 * @param {import('express').Response} res - Respuesta Express.
 * @param {import('express').NextFunction} next - Error handler.
 */
async function update(req, res, next) {
  try {
    if (!handleValidation(req, res)) return;
    const cliente = await clienteService.update(req.params.id, req.body, req.user.id, req.user.rol);
    return responseHelper.success(res, cliente, "Información del cliente actualizada correctamente.");
  } catch (error) {
    next(error);
  }
}

/**
 * Elimina o desactiva un cliente según los privilegios del usuario.
 * @param {import('express').Request} req - ID en params.
 * @param {import('express').Response} res - Respuesta Express.
 * @param {import('express').NextFunction} next - Error handler.
 */
async function remove(req, res, next) {
  try {
    await clienteService.remove(req.params.id, req.user.rol, req.user.id);
    return responseHelper.success(res, null, "Cliente procesado para eliminación/inactivación exitosa.");
  } catch (error) {
    next(error);
  }
}

module.exports = { findAll, findById, findSaldoFavor, create, update, remove };
