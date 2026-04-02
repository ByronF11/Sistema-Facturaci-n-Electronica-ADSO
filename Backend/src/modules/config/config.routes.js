/**
 * @file config.routes.js
 * @description Ruteador de Configuración Global. Aplica cierres perimetrales exigiendo
 * Whitelists de IP o roles Gerenciales/Administrativos para evitar sabotajes contables.
 */

const { Router } = require("express");
const controller = require("./config.controller");
const validator = require("./config.validator");
const { authenticate } = require("../../middlewares/authMiddleware");
const checkAdminIp = require("../../middlewares/checkAdminIp");

const router = Router();

/** Enrutadores restringidos. */
router.get("/", authenticate, checkAdminIp, controller.getAll);

/** Actualización Masiva de Matriz Corporativa (Empresa, Resoluciones). */
router.put("/", authenticate, checkAdminIp, validator.updateSystemConfigValidator, controller.updateSystemConfig);

/** Alterador Atómico y Rápido del Impuesto Base (IVA). */
router.patch("/iva", authenticate, checkAdminIp, validator.updateIvaValidator, controller.updateIva);

module.exports = router;
