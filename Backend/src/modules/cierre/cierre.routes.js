/**
 * @file cierre.routes.js
 * @description Definición de rutas para el módulo de cierres mensuales.
 * Centraliza la administración de periodos contables, resúmenes financieros
 * y el histórico de capturas contables con protección administrativa.
 */

const router = require("express").Router();
const cierreController = require("./cierre.controller");
const { cerrarMesValidator, periodoParamValidator, anularValidator } = require("./cierre.validator");
const { authenticate, authorizeAction } = require("../../middlewares/authMiddleware");
const checkAdminIp = require("../../middlewares/checkAdminIp");

/** Todas las rutas requieren una sesión activa y conexión desde red autorizada */
router.use(authenticate);
router.use(checkAdminIp);

/**
 * @route POST /api/cierre
 * @desc Ejecutar un cierre mensual definitivo.
 */
router.post("/", authorizeAction("cierre.create"), cerrarMesValidator, cierreController.cerrarMes);

/**
 * @route GET /api/cierre
 * @desc Listado histórico de cierres realizados.
 */
router.get("/", authorizeAction("cierre.read"), cierreController.getCierres);

/**
 * @route GET /api/cierre/resumen/[:anio]/[:mes]
 * @desc Visualizar KPIs y transacciones de un periodo sin cerrarlo.
 */
router.get(
  "/resumen/:anio/:mes",
  authorizeAction("cierre.read"),
  periodoParamValidator,
  cierreController.getResumenPeriodo,
);

/**
 * @route GET /api/cierre/[:anio]/[:mes]
 * @desc Consultar los detalles de un cierre ya ejecutado.
 */
router.get("/:anio/:mes", authorizeAction("cierre.read"), periodoParamValidator, cierreController.getCierrePeriodo);

/**
 * @route PUT /api/cierre/[:anio]/[:mes]/anular
 * @desc Invalidar un cierre para permitir correcciones operativas.
 */
router.put(
  "/:anio/:mes/anular",
  authorizeAction("cierre.anular"),
  periodoParamValidator,
  anularValidator,
  cierreController.anular,
);

module.exports = router;


