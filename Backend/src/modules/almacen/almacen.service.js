/**
 * @file almacen.service.js
 * @description Capa de lógica de negocio para la gestión de almacenes.
 * Centraliza las reglas relativas a la creación, actualización, asignación de personal
 * y auditoría de cambios en sedes físicas.
 */

const almacenRepository = require("./almacen.repository");
const audit = require("../../utils/auditLogger");
const { NotFoundError, ForbiddenError, ConflictError } = require("../../utils/AppError");
const usuarioRepository = require("../usuario/usuario.repository");

/**
 * Obtiene todos los almacenes con soporte para paginación.
 * @param {Object} pagination - Parámetros de paginación (limit, offset, etc).
 * @returns {Promise<{ items: Array, total: number }>}
 */
async function findAll(pagination) {
  const [items, total] = await Promise.all([almacenRepository.findAll(pagination), almacenRepository.count()]);
  return { items, total };
}

/**
 * Busca un almacén por su ID único.
 * @param {number|string} id - Identificador del almacén.
 * @returns {Promise<Object>}
 * @throws {NotFoundError} Si el almacén no existe.
 */
async function findById(id) {
  const almacen = await almacenRepository.findById(id);
  if (!almacen) throw new NotFoundError("Almacén no encontrado");
  return almacen;
}

/**
 * Genera un código corto legible para nuevos almacenes cuando no se proporciona uno.
 * Toma las iniciales del nombre y un sufijo temporal.
 * @param {string} nombre - Nombre del almacén.
 * @returns {string} Código generado (ej: 'AL-12345').
 */
const generateCodigo = (nombre) => {
  const base = String(nombre || "ALM")
    .replace(/[^A-Za-z0-9 ]+/g, "")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0])
    .join("")
    .toUpperCase();
  const suffix = String(Date.now()).slice(-5);
  return `${base || "ALM"}-${suffix}`;
};

/**
 * Normaliza el identificador del encargado. Soporta diversos formatos de entrada (JSON, Arrays, Numbers).
 * @param {any} value - Valor recibido desde el cliente.
 * @returns {number|null} ID numérico limpio o null.
 */
const normalizeEncargadoId = (value) => {
  if (value === undefined || value === null || value === "") return null;
  if (Array.isArray(value)) return value.length ? Number(value[0]) : null;
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value === "string") {
    try {
      const parsed = JSON.parse(value);
      if (Array.isArray(parsed)) return parsed.length ? Number(parsed[0]) : null;
      if (parsed !== null && parsed !== undefined) return Number(parsed);
    } catch (e) {
      const num = Number(value);
      return Number.isFinite(num) ? num : null;
    }
  }
  return null;
};

/**
 * Crea un nuevo almacén, asigna personal y registra la acción en la auditoría.
 * @param {Object} data - Datos del almacén.
 * @param {number|string} userId - ID del usuario que crea.
 * @param {string} userRole - Rol del usuario.
 * @returns {Promise<Object>} Almacén creado.
 */
async function create(data, userId, userRole) {
  const { personal_ids, responsable_ids, ...almacenData } = data;

  // Generar código automático si no viene especificado
  if (!almacenData.codigo) {
    almacenData.codigo = generateCodigo(almacenData.nombre);
  }

  // Normalizar personal para persistencia rápida en formato JSON
  if (personal_ids) {
    almacenData.personal = JSON.stringify(personal_ids);
  }

  // Normalizar el responsable principal
  if (responsable_ids) {
    almacenData.id_usuario_encargado = normalizeEncargadoId(responsable_ids);
  } else if (almacenData.id_usuario_encargado !== undefined) {
    almacenData.id_usuario_encargado = normalizeEncargadoId(almacenData.id_usuario_encargado);
  }

  // Persistir en DB
  const id = await almacenRepository.create(almacenData);

  // Vincular usuarios al almacén en la tabla de usuarios
  if (personal_ids) {
    await usuarioRepository.updateAlmacenAssignment(id, personal_ids);
  }

  const created = await almacenRepository.findById(id);
  await audit.registrar(userId, "CREAR", "almacen", id, created, userRole);
  return created;
}

/**
 * Actualiza los datos de un almacén y sincroniza sus vinculaciones de personal.
 * @param {number|string} id - ID del almacén.
 * @param {Object} data - Nuevos datos.
 * @param {number|string} userId - ID del usuario que actualiza.
 * @param {string} userRole - Rol del usuario.
 * @returns {Promise<Object>} Almacén actualizado.
 */
async function update(id, data, userId, userRole) {
  const existing = await almacenRepository.findById(id);
  if (!existing) throw new NotFoundError("Almacén no encontrado");

  const { personal_ids, responsable_ids, ...almacenData } = data;

  if (personal_ids) {
    almacenData.personal = JSON.stringify(personal_ids);
  }
  if (responsable_ids) {
    almacenData.id_usuario_encargado = normalizeEncargadoId(responsable_ids);
  } else if (almacenData.id_usuario_encargado !== undefined) {
    almacenData.id_usuario_encargado = normalizeEncargadoId(almacenData.id_usuario_encargado);
  }

  await almacenRepository.update(id, almacenData);

  // Sincronizar cambios en el personal vinculado
  if (personal_ids) {
    await usuarioRepository.updateAlmacenAssignment(id, personal_ids);
  }

  const updated = await almacenRepository.findById(id);
  await audit.registrar(userId, "ACTUALIZAR", "almacen", id, { antes: existing, despues: updated }, userRole);
  return updated;
}

/**
 * Gestiona la eliminación de un almacén según el nivel de privilegios.
 * El SUPERUSUARIO puede borrar físicamente si no hay dependencias de integridad.
 * @param {number|string} id - ID del almacén.
 * @param {string} userRole - Rol de quien opera.
 * @param {number|string} userId - ID de quien opera.
 * @returns {Promise<{ action: string }>} Resumen de la acción realizada.
 */
async function remove(id, userRole, userId) {
  const existing = await almacenRepository.findById(id);
  if (!existing) throw new NotFoundError("Almacén no encontrado");

  // Eliminación física para Super Usuarios
  if (userRole === "SUPERUSUARIO") {
    try {
      await almacenRepository.hardDelete(id);
    } catch (error) {
      if (error?.code === "ER_ROW_IS_REFERENCED_2" || error?.code === "ER_ROW_IS_REFERENCED") {
        throw new ConflictError(
          "El almacén tiene historial transaccional vinculado y no puede eliminarse físicamente. Se recomienda inactivarlo.",
        );
      }
      throw error;
    }
    await audit.registrar(userId, "ELIMINAR_FISICO", "almacen", id, existing, userRole);
    return { action: "hard_delete" };
  }

  // Eliminación lógica (Inactivación) para Administradores
  if (userRole === "ADMIN") {
    await almacenRepository.remove(id);
    await audit.registrar(userId, "DESACTIVAR", "almacen", id, existing, userRole);
    return { action: "soft_delete" };
  }

  throw new ForbiddenError("Privilegios insuficientes para eliminar este recurso");
}

/**
 * Alterna el estado de disponibilidad activo/inactivo de un almacén.
 * @param {number|string} id - ID del almacén.
 * @param {boolean|number} status - Nuevo estado.
 * @param {number|string} userId - ID del usuario.
 * @param {string} userRole - Rol del usuario.
 * @returns {Promise<Object>}
 */
async function toggleStatus(id, status, userId, userRole) {
  const existing = await almacenRepository.findById(id);
  if (!existing) throw new NotFoundError("Almacén no encontrado");

  if (userRole !== "SUPERUSUARIO" && userRole !== "ADMIN") {
    throw new ForbiddenError("No tiene permisos para cambiar el estado de este almacén");
  }

  await almacenRepository.toggleStatus(id, status);
  const updated = await almacenRepository.findById(id);
  await audit.registrar(userId, "CAMBIAR_ESTADO", "almacen", id, { antes: existing, despues: updated }, userRole);
  return updated;
}

module.exports = { findAll, findById, create, update, remove, toggleStatus };

