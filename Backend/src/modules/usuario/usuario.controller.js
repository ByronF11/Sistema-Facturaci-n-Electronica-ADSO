/**
 * @file usuario.controller.js
 * @description Controlador HTTP del módulo de usuarios.
 */

const usuarioService = require("./usuario.service");
const responseHelper = require("../../utils/responseHelper");
const { handleValidation } = require("../../utils/validationHelper");
const { parsePagination, buildMeta } = require("../../utils/paginationHelper");

/**
 * Lista usuarios con paginación.
 */
async function findAll(req, res, next) {
  try {
    const pagination = parsePagination(req.query);
    const { items, total } = await usuarioService.findAll(pagination);
    const meta = buildMeta(pagination.page, pagination.limit, total);
    return responseHelper.success(res, { items, meta }, "Usuarios consultados correctamente.");
  } catch (error) {
    next(error);
  }
}

/**
 * Obtiene el detalle de un usuario.
 */
async function findById(req, res, next) {
  try {
    const usuario = await usuarioService.findById(req.params.id);
    return responseHelper.success(res, usuario, "Detalle de usuario obtenido correctamente.");
  } catch (error) {
    next(error);
  }
}

/**
 * Crea un nuevo usuario.
 */
async function create(req, res, next) {
  try {
    if (!handleValidation(req, res)) return;
    const usuario = await usuarioService.create(req.body, req.user.id, req.user.rol);
    return responseHelper.created(res, usuario, "Usuario creado correctamente.");
  } catch (error) {
    next(error);
  }
}

/**
 * Actualiza la información de un usuario.
 */
async function update(req, res, next) {
  try {
    if (!handleValidation(req, res)) return;
    const usuario = await usuarioService.update(req.params.id, req.body, req.user.id, req.user.rol);
    return responseHelper.success(res, usuario, "Usuario actualizado correctamente.");
  } catch (error) {
    next(error);
  }
}

/**
 * Elimina o desactiva un usuario según la política del servicio.
 */
async function remove(req, res, next) {
  try {
    const result = await usuarioService.remove(req.params.id, req.user.rol, req.user.id);
    const message = result.action === "hard_delete"
      ? "Usuario eliminado de forma permanente."
      : "Usuario desactivado correctamente.";
    return responseHelper.success(res, null, message);
  } catch (error) {
    next(error);
  }
}

module.exports = { findAll, findById, create, update, remove };
