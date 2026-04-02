/**
 * @file producto.routes.js
 * @description Rutas HTTP del módulo de productos.
 */

const { Router } = require("express");
const controller = require("./producto.controller");
const validator = require("./producto.validator");
const { authenticate, authorizeAction } = require("../../middlewares/authMiddleware");
const checkAdminIp = require("../../middlewares/checkAdminIp");

const router = Router();

/** Protege todas las rutas del módulo antes de exponer operaciones de inventario comercial. */
router.use(authenticate);
router.use(checkAdminIp);

/**
 * @route GET /api/productos
 * @desc Lista productos con paginación.
 */
router.get("/", authorizeAction("productos.read"), controller.findAll);

/**
 * @route GET /api/productos/analiticas
 * @desc Expone indicadores analíticos del catálogo de productos.
 */
router.get("/analiticas", authorizeAction("productos.read"), controller.getAnaliticas);

/**
 * @route GET /api/productos/:id
 * @desc Obtiene el detalle de un producto.
 */
router.get("/:id", authorizeAction("productos.read"), validator.idParamValidator, controller.findById);

/**
 * @route POST /api/productos
 * @desc Crea un nuevo producto.
 */
router.post("/", authorizeAction("productos.create"), validator.createValidator, controller.create);

/**
 * @route PUT /api/productos/:id
 * @desc Actualiza la información comercial de un producto.
 */
router.put(
  "/:id",
  authorizeAction("productos.update"),
  validator.idParamValidator,
  validator.updateValidator,
  controller.update,
);

/**
 * @route DELETE /api/productos/:id
 * @desc Elimina o inactiva un producto según la política del servicio.
 */
router.delete("/:id", authorizeAction("productos.delete"), validator.idParamValidator, controller.remove);

module.exports = router;
