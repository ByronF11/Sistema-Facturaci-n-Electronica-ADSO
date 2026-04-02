/**
 * @file almacen.routes.js
 * @description Definición de rutas API para el módulo de Almacenes.
 * Centraliza los endpoints de gestión de sedes físicas, aplicando seguridad
 * y validaciones en cada nivel.
 */

const { Router } = require("express");
const controller = require("./almacen.controller");
const validator = require("./almacen.validator");
const { authenticate, authorizeAction } = require("../../middlewares/authMiddleware");
const checkAdminIp = require("../../middlewares/checkAdminIp");

const router = Router();

// --- Middleware Global para el Módulo ---
// Se requiere autenticación válida y estar en una IP autorizada para acciones administrativas
router.use(authenticate);
router.use(checkAdminIp);

/**
 * @route GET /api/almacenes
 * @desc Obtener lista paginada de almacenes.
 */
router.get("/", authorizeAction("almacenes.read"), controller.findAll);

/**
 * @route GET /api/almacenes/:id
 * @desc Obtener detalle de un almacén por ID.
 */
router.get("/:id", authorizeAction("almacenes.read"), validator.idParamValidator, controller.findById);

/**
 * @route POST /api/almacenes
 * @desc Crear un nuevo almacén.
 */
router.post("/", authorizeAction("almacenes.create"), validator.createValidator, controller.create);

/**
 * @route PUT /api/almacenes/:id
 * @desc Actualizar datos de un almacén existente.
 */
router.put(
  "/:id",
  authorizeAction("almacenes.update"),
  validator.idParamValidator,
  validator.updateValidator,
  controller.update,
);

/**
 * @route PATCH /api/almacenes/:id/estado
 * @desc Activar o desactivar un almacén (Toggle).
 */
router.patch("/:id/estado", authorizeAction("almacenes.update"), validator.idParamValidator, controller.toggleStatus);

/**
 * @route DELETE /api/almacenes/:id
 * @desc Eliminar un almacén del sistema.
 */
router.delete("/:id", authorizeAction("almacenes.delete"), validator.idParamValidator, controller.remove);

module.exports = router;


