/**
 * @file impuesto.routes.js
 * @description Listado de rutas de alcance (Endpoints) para configuración tributaria.
 * Exigen sesiones activas, red permitida y autorización delegada en módulos.
 */

const { Router } = require("express");
const controller = require("./impuesto.controller");
const validator = require("./impuesto.validator");
const { authenticate, authorizeAction } = require("../../middlewares/authMiddleware");
const checkAdminIp = require("../../middlewares/checkAdminIp");

const router = Router();

/** Middlewares de protección universal per-módulo */
router.use(authenticate);
router.use(checkAdminIp);

/**
 * @route GET /api/impuestos
 * @desc Recuperar catálogo de impuestos en funcionamiento.
 */
router.get("/", authorizeAction("impuestos.read"), controller.findAll);

/**
 * @route GET /api/impuestos/:id
 * @desc Detallar metadatos de una base porcentual.
 */
router.get("/:id", authorizeAction("impuestos.read"), validator.idParamValidator, controller.findById);

/**
 * @route POST /api/impuestos
 * @desc Ingreso de nueva tarifa (Ej. Incrementos de IVA o Retenciones).
 */
router.post("/", authorizeAction("impuestos.create"), validator.createValidator, controller.create);

/**
 * @route PUT /api/impuestos/:id
 * @desc Corrección nominal sobre configuración gravable de uso actual.
 */
router.put(
  "/:id",
  authorizeAction("impuestos.update"),
  validator.idParamValidator,
  validator.updateValidator,
  controller.update,
);

/**
 * @route PATCH /api/impuestos/:id/estado
 * @desc Apagar/Encender rápidamente tarifa de catálogos comerciales.
 */
router.patch(
  "/:id/estado",
  authorizeAction("impuestos.update"),
  validator.idParamValidator,
  validator.updateValidator,
  controller.toggleStatus,
);

/**
 * @route DELETE /api/impuestos/:id
 * @desc Expulsión permanente (si amerita y posee rol suficiente) de la obligación impositiva.
 */
router.delete("/:id", authorizeAction("impuestos.delete"), validator.idParamValidator, controller.remove);

module.exports = router;
