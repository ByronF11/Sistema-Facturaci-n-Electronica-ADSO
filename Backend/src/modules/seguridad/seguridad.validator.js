/**
 * @file seguridad.validator.js
 * @description Filtros de validación estructural (Express-Validator) contra payloads maliciosos o malformados en peticiones RBAC.
 */

const { body, param } = require("express-validator");

/** Filtros de URLs puramente numéricas para Entidades maestras. */
const idParamValidator = [param("id").isInt({ min: 1 }).withMessage("ID de entidad inválido. Debe ser hipervínculo numérico.")];
const roleIdParamValidator = [param("rolId").isInt({ min: 1 }).withMessage("Sub-puntero para Rol inválido en URL paramétrica.")];
const permissionIdParamValidator = [param("permisoId").isInt({ min: 1 }).withMessage("Sub-puntero para Permiso inválido.")];

/** 
 * Bloque riguroso para la Creación de la Entidad Rol.
 * Exige identificador estricto sin espacios, controlando las mayúsculas (Ej: ADMIN_CAJA). 
 */
const rolePayloadValidator = [
  body("codigo")
    .trim()
    .isLength({ min: 3, max: 80 })
    .withMessage("El Código Sistémico de Rol debe poseer entre 3 y 80 caracteres.")
    .matches(/^[A-Z0-9_]+$/)
    .withMessage("Seguridad: El nombre de rol estructural solo admite MAYÚSCULAS, números indivisibles y GUIONES BAJOS (_)."),
  body("nombre")
    .trim()
    .isLength({ min: 3, max: 120 })
    .withMessage("La Denominación (Nombre Público) del Rol exige 3 a 120 caracteres."),
  body("descripcion")
    .optional({ nullable: true })
    .trim()
    .isLength({ max: 255 })
    .withMessage("Saturación descriptiva no admitida. Longitud máxima: 255 letras."),
  body("activo").optional().isBoolean().withMessage("El estatus flagelado debe ser booleano (true/false)."),
];

/** Actualización parcial admitida para Roles (Bypass inteligente de condicionales con .optional()). */
const roleUpdateValidator = [
  ...idParamValidator,
  body("codigo")
    .optional()
    .trim()
    .isLength({ min: 3, max: 80 })
    .withMessage("El Código Sistémico de Rol debe poseer entre 3 y 80 caracteres.")
    .matches(/^[A-Z0-9_]+$/)
    .withMessage("Seguridad: El nombre de rol estructural solo admite MAYÚSCULAS, números indivisibles y GUIONES BAJOS (_)."),
  body("nombre")
    .optional()
    .trim()
    .isLength({ min: 3, max: 120 })
    .withMessage("La Denominación (Nombre Público) del Rol exige 3 a 120 caracteres."),
  body("descripcion")
    .optional({ nullable: true })
    .trim()
    .isLength({ max: 255 })
    .withMessage("Saturación descriptiva no admitida. Longitud máxima: 255 letras."),
  body("activo").optional().isBoolean().withMessage("El estatus flagelado debe ser booleano (true/false)."),
];

/**
 * Validador atómico de la entidad Micro-Permiso.
 * Revisa semánticas para dominios y submódulos (ej: "facturacion.read").
 */
const permissionPayloadValidator = [
  body("codigo")
    .trim()
    .isLength({ min: 5, max: 120 })
    .withMessage("El nombre semántico (ej: app.module.delete) debe comprender entre 5 y 120 caracteres.")
    .matches(/^[a-zA-Z0-9._-]+$/)
    .withMessage("Sintaxis de Acceso rebotada. Solo valen letras limplias, puntos divisorios y guiones bajos."),
  body("nombre")
    .trim()
    .isLength({ min: 3, max: 160 })
    .withMessage("El Título público del Permiso debe medir entre 3 y 160 letras."),
  body("descripcion")
    .optional({ nullable: true })
    .trim()
    .isLength({ max: 255 })
    .withMessage("Capacidad Descriptiva Excedida. Tope 255 caracteres."),
  body("modulo")
    .trim()
    .isLength({ min: 3, max: 80 })
    .withMessage("Saturación relacional. El Módulo padre debe encajar entre 3 a 80 dígitos lógicos.")
    .matches(/^[a-zA-Z0-9._-]+$/)
    .withMessage("Identificador de Módulo Padre presenta sintaxis corrupta (Caracteres especiales inválidos)."),
  body("activo").optional().isBoolean().withMessage("El flag de actividad ha de ser transado como binario (Booleano)."),
];

/** Actualización asincrónica u opcional para las celdas de Permisos. */
const permissionUpdateValidator = [
  ...idParamValidator,
  body("codigo")
    .optional()
    .trim()
    .isLength({ min: 5, max: 120 })
    .withMessage("El nombre semántico (ej: app.module.delete) debe comprender entre 5 y 120 caracteres.")
    .matches(/^[a-zA-Z0-9._-]+$/)
    .withMessage("Sintaxis de Acceso rebotada. Solo valen letras limplias, puntos divisorios y guiones bajos."),
  body("nombre")
    .optional()
    .trim()
    .isLength({ min: 3, max: 160 })
    .withMessage("El Título público del Permiso debe medir entre 3 y 160 letras."),
  body("descripcion")
    .optional({ nullable: true })
    .trim()
    .isLength({ max: 255 })
    .withMessage("Capacidad Descriptiva Excedida. Tope 255 caracteres."),
  body("modulo")
    .optional()
    .trim()
    .isLength({ min: 3, max: 80 })
    .withMessage("Saturación relacional. El Módulo padre debe encajar entre 3 a 80 dígitos lógicos.")
    .matches(/^[a-zA-Z0-9._-]+$/)
    .withMessage("Identificador de Módulo Padre presenta sintaxis corrupta (Caracteres especiales inválidos)."),
  body("activo").optional().isBoolean().withMessage("El flag de actividad ha de ser transado como binario (Booleano)."),
];

/** Aprobador para inyectarle un ROL predeterminado a un Humano/Usuario. */
const assignUserRoleValidator = [
  ...idParamValidator,
  body("rol_id").isInt({ min: 1 }).withMessage("ID de la Ficha del Rol requerida (Debe ser numérico)."),
  body("principal").optional().isBoolean().withMessage("Flag PrimaryRole inyectado con malformaciones. Es binario estricto."),
];

/** Aprobador para insertar poderes nativos a un Rol Base. */
const assignRolePermissionValidator = [
  ...idParamValidator,
  body("permiso_id").isInt({ min: 1 }).withMessage("Puntero cardinal de Permiso omitido o dañado (Ej: 3)."),
];

module.exports = {
  idParamValidator,
  roleIdParamValidator,
  permissionIdParamValidator,
  rolePayloadValidator,
  roleUpdateValidator,
  permissionPayloadValidator,
  permissionUpdateValidator,
  assignUserRoleValidator,
  assignRolePermissionValidator,
};
