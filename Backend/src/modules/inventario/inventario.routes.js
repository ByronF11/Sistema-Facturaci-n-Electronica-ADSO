/**
 * @file inventario.routes.js
 * @description Definición de las rutas seguras del módulo logístico (Kardex).
 * Maneja las operaciones físicas como ajustes extraordinarios, traslados, y lectura
 * general del estado contable de recursos.
 */

const { Router } = require("express");
const controller = require("./inventario.controller");
const validator = require("./inventario.validator");
const { authenticate, authorizeAction } = require("../../middlewares/authMiddleware");
const checkAdminIp = require("../../middlewares/checkAdminIp");

const router = Router();

/** Control perimetral estricto por sesión e IP (Kardex Crítico) */
router.use(authenticate);
router.use(checkAdminIp);

/**
 * @route POST /api/inventario/ajuste
 * @desc Sobrescritura justificada de saldo unitario (Sumas y Restas Manuales).
 */
router.post("/ajuste", authorizeAction("inventario.ajuste"), validator.ajusteValidator, controller.ajustarStock);

/**
 * @route POST /api/inventario/traslado
 * @desc Mover volúmenes físicos entre Almacenes 1 y N.
 */
router.post(
  "/traslado",
  authorizeAction("inventario.traslado"),
  validator.trasladoValidator,
  controller.trasladarStock,
);

/**
 * @route GET /api/inventario/stock
 * @desc Listado neto consolidado en tiempo real.
 */
router.get("/stock", authorizeAction("inventario.stock.read"), controller.getStock);

/**
 * @route GET /api/inventario/resumen
 * @desc Extracción de KPI valorizado para inteligencia de tablero.
 */
router.get("/resumen", authorizeAction("inventario.stock.read"), controller.getResumen);

/**
 * @route GET /api/inventario/movimientos
 * @desc Consulta paginada del diario inmutable (Bitácora logística).
 */
router.get("/movimientos", authorizeAction("inventario.movimientos.read"), controller.getMovimientos);

module.exports = router;
