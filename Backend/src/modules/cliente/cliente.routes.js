/**
 * @file cliente.routes.js
 * @description Definición de rutas para la gestión del maestro de clientes.
 * Centraliza los puntos de acceso para la administración de clientes y
 * la consulta de sus cuentas por cobrar y saldos a favor.
 */

const { Router } = require("express");
const controller = require("./cliente.controller");
const validator = require("./cliente.validator");
const { authenticate, authorizeAction } = require("../../middlewares/authMiddleware");
const checkAdminIp = require("../../middlewares/checkAdminIp");

const router = Router();

/** Todas las rutas de clientes requieren sesión activa y conexión desde red segura */
router.use(authenticate);
router.use(checkAdminIp);

/**
 * @route GET /api/clientes
 * @desc Listado paginado de clientes.
 */
router.get("/", authorizeAction("clientes.read"), controller.findAll);

/**
 * @route GET /api/clientes/:id/saldos-favor
 * @desc Consulta detallada de saldos a favor de un cliente específico.
 */
router.get("/:id/saldos-favor", authorizeAction("clientes.read"), validator.idParamValidator, controller.findSaldoFavor);

/**
 * @route GET /api/clientes/:id
 * @desc Obtener perfil completo de un cliente.
 */
router.get("/:id", authorizeAction("clientes.read"), validator.idParamValidator, controller.findById);

/**
 * @route POST /api/clientes
 * @desc Crear un nuevo registro de cliente.
 */
router.post("/", authorizeAction("clientes.create"), validator.createValidator, controller.create);

/**
 * @route PUT /api/clientes/:id
 * @desc Actualizar información de un cliente existente.
 */
router.put(
  "/:id",
  authorizeAction("clientes.update"),
  validator.idParamValidator,
  validator.updateValidator,
  controller.update,
);

/**
 * @route DELETE /api/clientes/:id
 * @desc Eliminar o inactivar un cliente según privilegios.
 */
router.delete("/:id", authorizeAction("clientes.delete"), validator.idParamValidator, controller.remove);

module.exports = router;


