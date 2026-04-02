/**
 * @file proveedor.routes.js
 * @description Mapas de acción HTTP relativas al padrón externo corporativo.
 * Acopla middlewares de protección y enrutadores predefinidos asegurando la autorización
 * del esquema Role-Based Access Control (RBAC).
 */

const express = require("express");
const router = express.Router();
const proveedorController = require("./proveedor.controller");
const { createValidator, updateValidator, idParamValidator } = require("./proveedor.validator");
const { authenticate, authorizeAction } = require("../../middlewares/authMiddleware");
const checkAdminIp = require("../../middlewares/checkAdminIp");

/** Middleware corporativo mandatorio en etapa anterior al ruteo interno */
router.use(authenticate);
router.use(checkAdminIp);

/**
 * @route GET /api/proveedores
 * @desc Explora el catálogo total de representantes logísticos inscritos.
 */
router.get("/", authorizeAction("proveedores.read"), proveedorController.getAll);

/**
 * @route GET /api/proveedores/:id
 * @desc Detalle macroscópico con contacto bancario y plazo operativo contable negociado.
 */
router.get("/:id", authorizeAction("proveedores.read"), idParamValidator, proveedorController.getById);

/**
 * @route POST /api/proveedores
 * @desc Incorporacion estandarizada de nuevas líneas de reabastecedores.
 */
router.post("/", authorizeAction("proveedores.create"), createValidator, proveedorController.create);

/**
 * @route PUT /api/proveedores/:id
 * @desc Inserciones fragmentadas y acomodamientos estructurales a los datos de la razón social.
 */
router.put("/:id", authorizeAction("proveedores.update"), idParamValidator, updateValidator, proveedorController.update);

/**
 * @route DELETE /api/proveedores/:id
 * @desc Ejecuta suspensión suave. Las dependencias externas ya compradas sobreviven al borrado físico.
 */
router.delete("/:id", authorizeAction("proveedores.delete"), idParamValidator, proveedorController.remove);

module.exports = router;
