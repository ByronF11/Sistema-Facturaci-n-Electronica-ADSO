/**
 * @file almacen.controller.js
 * @description Controlador para la gestión de almacenes y sedes físicas.
 * Maneja las peticiones HTTP, validaciones de entrada y la interacción con el servicio de almacén.
 */

const almacenService = require("./almacen.service");
const responseHelper = require("../../utils/responseHelper");
const { handleValidation } = require("../../utils/validationHelper");
const { parsePagination, buildMeta } = require("../../utils/paginationHelper");

/**
 * Obtiene la lista paginada de todos los almacenes.
 * @param {import('express').Request} req - Petición Express con query params de paginación.
 * @param {import('express').Response} res - Respuesta Express.
 * @param {import('express').NextFunction} next - Función de error.
 */
async function findAll(req, res, next) {
  try {
    const pagination = parsePagination(req.query);
    const { items, total } = await almacenService.findAll(pagination);
    const meta = buildMeta(pagination.page, pagination.limit, total);
    return responseHelper.success(res, { items, meta }, "Lista de almacenes obtenida correctamente");
  } catch (error) {
    next(error);
  }
}

/**
 * Obtiene un almacén específico por su ID.
 * @param {import('express').Request} req - Petición con parámetro :id.
 * @param {import('express').Response} res - Respuesta Express.
 * @param {import('express').NextFunction} next - Función de error.
 */
async function findById(req, res, next) {
  try {
    const almacen = await almacenService.findById(req.params.id);
    return responseHelper.success(res, almacen, "Datos del almacén obtenidos");
  } catch (error) {
    next(error);
  }
}

/**
 * Crea un nuevo almacén en el sistema.
 * @param {import('express').Request} req - Petición con los datos del almacén en el body.
 * @param {import('express').Response} res - Respuesta Express.
 * @param {import('express').NextFunction} next - Función de error.
 */
async function create(req, res, next) {
  try {
    // Validar esquema de entrada
    if (!handleValidation(req, res)) return;

    // Inyectar contexto de usuario para auditoría
    const almacen = await almacenService.create(req.body, req.user.id, req.user.rol);
    return responseHelper.created(res, almacen, "Almacén creado exitosamente");
  } catch (error) {
    next(error);
  }
}

/**
 * Actualiza la información de un almacén existente.
 * @param {import('express').Request} req - Petición con :id y datos en el body.
 * @param {import('express').Response} res - Respuesta Express.
 * @param {import('express').NextFunction} next - Función de error.
 */
async function update(req, res, next) {
  try {
    if (!handleValidation(req, res)) return;

    const almacen = await almacenService.update(req.params.id, req.body, req.user.id, req.user.rol);
    return responseHelper.success(res, almacen, "Almacén actualizado correctamente");
  } catch (error) {
    next(error);
  }
}

/**
 * Elimina un almacén (Físicamente si no tiene historial, lógicamente si lo tiene).
 * @param {import('express').Request} req - Petición con :id.
 * @param {import('express').Response} res - Respuesta Express.
 * @param {import('express').NextFunction} next - Función de error.
 */
async function remove(req, res, next) {
  try {
    await almacenService.remove(req.params.id, req.user.rol, req.user.id);
    return responseHelper.success(res, null, "Almacén eliminado del sistema");
  } catch (error) {
    next(error);
  }
}

/**
 * Activa o desactiva un almacén para su uso operativo.
 * @param {import('express').Request} req - Petición con :id y { activo: boolean } en el body.
 * @param {import('express').Response} res - Respuesta Express.
 * @param {import('express').NextFunction} next - Función de error.
 */
async function toggleStatus(req, res, next) {
  try {
    const { activo } = req.body;
    const updated = await almacenService.toggleStatus(req.params.id, activo, req.user.id, req.user.rol);
    return responseHelper.success(res, updated, "Estado de disponibilidad del almacén actualizado");
  } catch (error) {
    next(error);
  }
}

module.exports = { findAll, findById, create, update, remove, toggleStatus };

