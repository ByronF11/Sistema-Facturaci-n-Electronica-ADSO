/**
 * @file factura.routes.js
 * @description Definición de rutas del módulo operativo de facturación.
 * Centraliza y asegura los endpoints para administrar emisiones manuales (No-POS).
 */

const { Router } = require("express");
const controller = require("./factura.controller");
const validator = require("./factura.validator");
const { authenticate, authorizeAction } = require("../../middlewares/authMiddleware");
const checkAdminIp = require("../../middlewares/checkAdminIp");

const router = Router();

/** Base de control de autenticación y rastreo de IP restringida */
router.use(authenticate);
router.use(checkAdminIp);

/**
 * @route GET /api/facturas
 * @desc Consulta paginada y filtrada del histórico global.
 */
router.get("/", authorizeAction("facturas.read"), controller.getAll);

/**
 * @route GET /api/facturas/:id
 * @desc Perfil documental de factura particular.
 */
router.get("/:id", authorizeAction("facturas.read"), validator.idParamValidator, controller.getById);

/**
 * @route POST /api/facturas
 * @desc Crear borrador vacío en primera fase operativa.
 */
router.post("/", authorizeAction("facturas.create"), validator.createValidator, controller.create);

/**
 * @route POST /api/facturas/:id/detalles
 * @desc Adición progresiva de ítems de productos al documento temporal.
 */
router.post(
  "/:id/detalles",
  authorizeAction("facturas.detalles.create"),
  validator.idParamValidator,
  validator.addDetalleValidator,
  controller.addDetalle,
);

/**
 * @route DELETE /api/facturas/:id/detalles/:detalleId
 * @desc Sustracción de mercadería mal digitada antes del cierre.
 */
router.delete(
  "/:id/detalles/:detalleId",
  authorizeAction("facturas.detalles.delete"),
  validator.idParamValidator,
  validator.detalleIdParamValidator,
  controller.deleteDetalle,
);

/**
 * @route PUT /api/facturas/:id/confirmar
 * @desc Conversión definitiva a estado legal de crédito/contado.
 */
router.put("/:id/confirmar", authorizeAction("facturas.confirmar"), validator.idParamValidator, controller.confirmar);

/**
 * @route PUT /api/facturas/:id/anular
 * @desc Anulación total devolviendo stock íntegro previo abonos de nómina.
 */
router.put(
  "/:id/anular",
  authorizeAction("facturas.anular"),
  validator.idParamValidator,
  validator.anularValidator,
  controller.anular,
);

module.exports = router;
