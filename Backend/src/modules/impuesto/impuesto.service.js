/**
 * @file impuesto.service.js
 * @description Servicio de negocio para la administración del catálogo de impuestos.
 */

const impuestoRepository = require("./impuesto.repository");
const audit = require("../../utils/auditLogger");
const { NotFoundError, ForbiddenError, ConflictError } = require("../../utils/AppError");

/**
 * Lista los impuestos con paginación.
 *
 * @param {Object} pagination
 * @returns {Promise<Object>}
 */
async function findAll(pagination) {
  const [items, total] = await Promise.all([impuestoRepository.findAll(pagination), impuestoRepository.count()]);
  return { items, total };
}

/**
 * Obtiene un impuesto por identificador.
 *
 * @param {number|string} id
 * @returns {Promise<Object>}
 */
async function findById(id) {
  const impuesto = await impuestoRepository.findById(id);
  if (!impuesto) throw new NotFoundError("El impuesto solicitado no existe.");
  return impuesto;
}

/**
 * Crea un nuevo impuesto y registra auditoría.
 *
 * @param {Object} data
 * @param {number|string} userId
 * @param {string} userRole
 * @returns {Promise<Object>}
 */
async function create(data, userId, userRole) {
  const id = await impuestoRepository.create(data);
  const created = await impuestoRepository.findById(id);
  await audit.registrar(userId, "CREAR", "impuesto", id, created, userRole);
  return created;
}

/**
 * Actualiza un impuesto existente y deja trazabilidad.
 *
 * @param {number|string} id
 * @param {Object} data
 * @param {number|string} userId
 * @param {string} userRole
 * @returns {Promise<Object>}
 */
async function update(id, data, userId, userRole) {
  const existing = await impuestoRepository.findById(id);
  if (!existing) throw new NotFoundError("El impuesto indicado no existe.");

  await impuestoRepository.update(id, data);
  const updated = await impuestoRepository.findById(id);
  await audit.registrar(userId, "ACTUALIZAR", "impuesto", id, { antes: existing, despues: updated }, userRole);
  return updated;
}

/**
 * Elimina o inactiva un impuesto según el rol que ejecuta la acción.
 *
 * @param {number|string} id
 * @param {string} userRole
 * @param {number|string} userId
 * @returns {Promise<Object>}
 * @throws {ConflictError}
 */
async function remove(id, userRole, userId) {
  const existing = await impuestoRepository.findById(id);
  if (!existing) throw new NotFoundError("El impuesto indicado no existe.");

  if (userRole === "SUPERUSUARIO") {
    try {
      await impuestoRepository.hardDelete(id);
    } catch (error) {
      if (error?.code === "ER_ROW_IS_REFERENCED_2" || error?.code === "ER_ROW_IS_REFERENCED") {
        throw new ConflictError(
          "El impuesto ya está siendo utilizado en productos o documentos. Solo es posible inactivarlo.",
        );
      }
      throw error;
    }
    await audit.registrar(userId, "ELIMINAR_FISICO", "impuesto", id, existing, userRole);
    return { action: "hard_delete" };
  }

  if (userRole === "ADMIN") {
    await impuestoRepository.remove(id);
    await audit.registrar(userId, "DESACTIVAR", "impuesto", id, existing, userRole);
    return { action: "soft_delete" };
  }

  throw new ForbiddenError("No tienes permisos para eliminar impuestos.");
}

/**
 * Cambia el estado operativo del impuesto.
 *
 * @param {number|string} id
 * @param {boolean} status
 * @param {number|string} userId
 * @param {string} userRole
 * @returns {Promise<Object>}
 */
async function toggleStatus(id, status, userId, userRole) {
  const existing = await impuestoRepository.findById(id);
  if (!existing) throw new NotFoundError("El impuesto indicado no existe.");

  if (userRole !== "SUPERUSUARIO" && userRole !== "ADMIN") {
    throw new ForbiddenError("No tienes permisos para cambiar el estado de un impuesto.");
  }

  await impuestoRepository.toggleStatus(id, status);
  const updated = await impuestoRepository.findById(id);
  await audit.registrar(userId, "CAMBIAR_ESTADO", "impuesto", id, { antes: existing, despues: updated }, userRole);
  return updated;
}

module.exports = { findAll, findById, create, update, remove, toggleStatus };
