/**
 * @file permisos.routes.js
 * @description Sub-enrutador de micro-privilegios (Granularidad de permisos).
 * Limita el acceso estricto a la matriz de "Lectura/Actualización" de permisos en el sistema.
 */

const express = require("express");
const controller = require("./seguridad.controller");
const validator = require("./seguridad.validator");
const { authenticate, authorizeAction } = require("../../middlewares/authMiddleware");
const checkAdminIp = require("../../middlewares/checkAdminIp");

const router = express.Router();

router.use(authenticate);
router.use(checkAdminIp);

/** Accionable por RBAC: Lectura global de aristas aisladas */
router.get("/", authorizeAction("seguridad.permisos.read"), controller.getPermissions);
router.get("/:id", authorizeAction("seguridad.permisos.read"), validator.idParamValidator, controller.getPermissionById);

/** Definición y alteración atómica de un nuevo Permiso */
router.post("/", authorizeAction("seguridad.permisos.create"), validator.permissionPayloadValidator, controller.createPermission);
router.put(
  "/:id",
  authorizeAction("seguridad.permisos.update"),
  validator.permissionUpdateValidator,
  controller.updatePermission,
);

/** Deshabilitación por Baja Lógica */
router.delete("/:id", authorizeAction("seguridad.permisos.delete"), validator.idParamValidator, controller.removePermission);

module.exports = router;
