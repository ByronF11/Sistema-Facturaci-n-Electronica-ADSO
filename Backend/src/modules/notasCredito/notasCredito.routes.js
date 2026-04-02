/**
 * @file notasCredito.routes.js
 * @description Rutas HTTP encargadas del ciclo de vida contable de las desviaciones 
 * económicas dictadas por devoluciones o errores operacionales.
 */

const router = require("express").Router();
const notasCreditoController = require("./notasCredito.controller");
const {
  generarNotaCreditoValidator,
  numeroQueryValidator,
  idParamValidator,
  facturaIdParamValidator,
  anularValidator,
} = require("./notasCredito.validator");
const { authenticate, authorizeAction } = require("../../middlewares/authMiddleware");
const checkAdminIp = require("../../middlewares/checkAdminIp");

/** Middleware preemocional garantizado */
router.use(authenticate);
router.use(checkAdminIp);

/**
 * @route GET /api/notas-credito/buscar-factura
 * @desc Predispone al UI entregando métricas pre-devueltas segun facturable original.
 */
router.get(
  "/buscar-factura",
  authorizeAction("notasCredito.readByFactura"),
  numeroQueryValidator,
  notasCreditoController.buscarFactura,
);

/**
 * @route POST /api/notas-credito
 * @desc Punto de cruce total para legalizar nuevas notas atadas.
 */
router.post(
  "/",
  authorizeAction("notasCredito.create"),
  generarNotaCreditoValidator,
  notasCreditoController.generarNotaCredito,
);

/**
 * @route GET /api/notas-credito
 * @desc Lectura del padrón matriz de cancelaciones a crédito emitidas.
 */
router.get("/", authorizeAction("notasCredito.read"), notasCreditoController.getNotasCredito);

/**
 * @route GET /api/notas-credito/factura/:facturaId
 * @desc Reportería atada por subordinación al identificador primario comercial.
 */
router.get(
  "/factura/:facturaId",
  authorizeAction("notasCredito.readByFactura"),
  facturaIdParamValidator,
  notasCreditoController.getNotasCreditoByFactura,
);

/**
 * @route GET /api/notas-credito/:id
 * @desc Análisis microscópo de transacción y su efecto en la billetera de saldos cliente.
 */
router.get(
  "/:id",
  authorizeAction("notasCredito.read"),
  idParamValidator,
  notasCreditoController.getNotaCreditoById,
);

/**
 * @route PUT /api/notas-credito/:id/anular
 * @desc Eliminación indirecta para reparar equívocos de digitadores internos.
 */
router.put(
  "/:id/anular",
  authorizeAction("notasCredito.anular"),
  idParamValidator,
  anularValidator,
  notasCreditoController.anular,
);

module.exports = router;
