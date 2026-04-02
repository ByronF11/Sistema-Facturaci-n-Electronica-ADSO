/**
 * @file roles.routes.js
 * @description Rutas HTTP para la administración de roles y asignaciones de permisos.
 */

const express = require("express");
const controller = require("./seguridad.controller");
const validator = require("./seguridad.validator");
const { authenticate, authorizeAction } = require("../../middlewares/authMiddleware");
const checkAdminIp = require("../../middlewares/checkAdminIp");

const router = express.Router();

router.use(authenticate);
router.use(checkAdminIp);

/** Consultas de roles, matrices y trazabilidad de seguridad. */
router.get("/", authorizeAction("seguridad.roles.read"), controller.getRoles);
router.get("/matriz", authorizeAction("seguridad.roles.read"), controller.getRolePermissionMatrix);
router.get("/auditoria", authorizeAction("reportes.auditoria"), controller.getSecurityAuditTrail);
router.get("/:id", authorizeAction("seguridad.roles.read"), validator.idParamValidator, controller.getRoleById);

/** Ciclo de vida principal del rol. */
router.post("/", authorizeAction("seguridad.roles.create"), validator.rolePayloadValidator, controller.createRole);
router.put("/:id", authorizeAction("seguridad.roles.update"), validator.roleUpdateValidator, controller.updateRole);
router.delete("/:id", authorizeAction("seguridad.roles.delete"), validator.idParamValidator, controller.removeRole);

/** Gestión de permisos asignados a cada rol. */
router.get("/:id/permisos", authorizeAction("seguridad.asignaciones.read"), validator.idParamValidator, controller.getRolePermissions);
router.post(
  "/:id/permisos",
  authorizeAction("seguridad.asignaciones.update"),
  validator.assignRolePermissionValidator,
  controller.assignPermissionToRole,
);
router.delete(
  "/:id/permisos/:permisoId",
  authorizeAction("seguridad.asignaciones.update"),
  [...validator.idParamValidator, ...validator.permissionIdParamValidator],
  controller.removePermissionFromRole,
);

module.exports = router;
