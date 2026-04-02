/**
 * @file usuario.routes.js
 * @description Módulo integrador de rutas operacionales para Administradores de Cuentas Humanas.
 * Permite listar operadores, alterarlos e inyectar sub-peticiones del módulo de Seguridad
 * (Polimorfismo para gestión de Roles y Accesos desde el mismo nodo).
 */

const { Router } = require("express");
const controller = require("./usuario.controller");
const validator = require("./usuario.validator");
const seguridadController = require("../seguridad/seguridad.controller");
const seguridadValidator = require("../seguridad/seguridad.validator");
const { authenticate, authorizeAction } = require("../../middlewares/authMiddleware");
const checkAdminIp = require("../../middlewares/checkAdminIp");

const router = Router();

router.use(authenticate);
router.use(checkAdminIp);

/** Fichas de Identidad y Base Referencial */
router.get("/", authorizeAction("usuarios.read"), controller.findAll);
router.get("/:id", authorizeAction("usuarios.read"), validator.idParamValidator, controller.findById);

/**
 * Bifurcadores de Sistema hacia CORE RBAC (Módulo Seguridad).
 * Acceso cruzado en rutas anidadas para administrar privilegios inter-operativos
 * directamente enlazadas a la Entidad Usuario.
 */
router.get(
  "/:id/roles",
  authorizeAction("seguridad.asignaciones.read"),
  seguridadValidator.idParamValidator,
  seguridadController.getUserRoles,
);
router.get(
  "/:id/acceso-efectivo",
  authorizeAction("seguridad.asignaciones.read"),
  seguridadValidator.idParamValidator,
  seguridadController.getEffectiveAccess,
);
router.post(
  "/:id/roles",
  authorizeAction("seguridad.asignaciones.update"),
  seguridadValidator.assignUserRoleValidator,
  seguridadController.assignRoleToUser,
);
router.delete(
  "/:id/roles/:rolId",
  authorizeAction("seguridad.asignaciones.update"),
  [...seguridadValidator.idParamValidator, ...seguridadValidator.roleIdParamValidator],
  seguridadController.removeRoleFromUser,
);

/** Altas, Bajas y Modificaciones */
router.put("/:id", authorizeAction("usuarios.update"), validator.idParamValidator, validator.updateValidator, controller.update);
router.delete("/:id", authorizeAction("usuarios.delete"), validator.idParamValidator, controller.remove);

module.exports = router;
