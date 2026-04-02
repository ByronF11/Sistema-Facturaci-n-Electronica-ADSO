/**
 * @file pagos.routes.js
 * @description Módulo de acceso (Rutas) para Tesorería. Interviene recibos de saldo pendiente y 
 * visualización de comportamiento de deudores.
 */

const router = require("express").Router();
const pagosController = require("./pagos.controller");
const { registrarPagoValidator, idParamValidator, anularValidator } = require("./pagos.validator");
const { authenticate, authorizeAction } = require("../../middlewares/authMiddleware");
const checkAdminIp = require("../../middlewares/checkAdminIp");

/** Middleware común de perímetro y roles general.  */
router.use(authenticate);
router.use(checkAdminIp);

/**
 * @route POST /api/pagos
 * @desc Sienta registro base positivo a favor del sistema de contabilidad interno.
 */
router.post("/", authorizeAction("pagos.create"), registrarPagoValidator, pagosController.registrarPago);

/**
 * @route GET /api/pagos/dashboard
 * @desc Inyección analítica referencial evaluatoria de mora y balances a corto plazo.
 */
router.get("/dashboard", authorizeAction("pagos.read"), pagosController.getDashboard);

/**
 * @route GET /api/pagos
 * @desc Explorador genérico transaccional sobre pasivos cubiertos.
 */
router.get("/", authorizeAction("pagos.read"), pagosController.getPagos);

/**
 * @route GET /api/pagos/factura/:id
 * @desc Detalle escalonado de inyecciones a deuda unívoca a través de recibos.
 */
router.get("/factura/:id", authorizeAction("pagos.readByFactura"), idParamValidator, pagosController.getPagosFactura);

/**
 * @route GET /api/pagos/:id
 * @desc Identificador único de traza base y método legal (EFECTIVO, BANCOS) empleado.
 */
router.get("/:id", authorizeAction("pagos.read"), idParamValidator, pagosController.getPagoById);

/**
 * @route PUT /api/pagos/:id/anular
 * @desc Revocador oficial transaccional que restituye acreencia en tesorería.
 */
router.put("/:id/anular", authorizeAction("pagos.anular"), idParamValidator, anularValidator, pagosController.anular);

module.exports = router;
