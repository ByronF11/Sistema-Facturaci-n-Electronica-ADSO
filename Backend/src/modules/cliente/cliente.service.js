/**
 * @file cliente.service.js
 * @description Capa de lógica de negocio para la administración de clientes.
 * Gestiona el ciclo de vida de los registros de clientes, incluyendo su
 * creación, auditoría de cambios y políticas de borrado físico vs lógico.
 */

const clienteRepository = require("./cliente.repository");
const audit = require("../../utils/auditLogger");
const { NotFoundError, ForbiddenError, ConflictError } = require("../../utils/AppError");

/**
 * Obtiene todos los clientes registrados bajo los criterios de paginación.
 * @param {Object} pagination - Parámetros de paginación (limit, page, etc).
 * @returns {Promise<Object>} Objeto con lista de items y total de registros.
 */
async function findAll(pagination) {
  const [items, total] = await Promise.all([clienteRepository.findAll(pagination), clienteRepository.count()]);
  return { items, total };
}

/**
 * Busca un cliente específico validando su existencia.
 * @param {number|string} id - ID del cliente.
 * @returns {Promise<Object>}
 * @throws {NotFoundError} Si el cliente no existe.
 */
async function findById(id) {
  const cliente = await clienteRepository.findById(id);
  if (!cliente) throw new NotFoundError("El cliente solicitado no existe en nuestros registros.");
  return cliente;
}

/**
 * Recupera el balance de saldos a favor del cliente y el desglose de movimientos.
 * @param {number|string} id - ID del cliente.
 * @returns {Promise<Object>} Resumen financiero del cliente.
 */
async function findSaldoFavorByCliente(id) {
  const cliente = await clienteRepository.findById(id);
  if (!cliente) throw new NotFoundError("No es posible consultar saldos para un cliente inexistente.");

  const movimientos = await clienteRepository.findSaldoFavorByCliente(id);
  return {
    cliente: {
      id: cliente.id,
      nombre: cliente.nombre,
      numero_documento: cliente.numero_documento,
      total_saldo_favor: Number(cliente.total_saldo_favor || 0),
      saldo_favor_disponible: Number(cliente.saldo_favor_disponible || 0),
      saldos_favor_activos: Number(cliente.saldos_favor_activos || 0),
    },
    movimientos: movimientos.map((item) => ({
      ...item,
      // Asegurar precisión numérica para el frontend
      monto: Number(item.monto || 0),
      saldo_disponible: Number(item.saldo_disponible || 0),
    })),
  };
}

/**
 * Registra un cliente y genera rastro de auditoría.
 * @param {Object} data - Atributos del cliente.
 * @param {number|string} userId - Usuario que realiza la acción.
 * @param {string} userRole - Rol del usuario.
 * @returns {Promise<Object>} Cliente creado.
 */
async function create(data, userId, userRole) {
  const id = await clienteRepository.create(data);
  const created = await clienteRepository.findById(id);
  await audit.registrar(userId, "CREAR", "cliente", id, created, userRole);
  return created;
}

/**
 * Actualiza los datos de un cliente comparando estados para auditoría.
 * @param {number|string} id - ID del cliente.
 * @param {Object} data - Nuevos campos.
 * @param {number|string} userId - Usuario actuante.
 * @param {string} userRole - Rol actuante.
 * @returns {Promise<Object>} Cliente persistido.
 */
async function update(id, data, userId, userRole) {
  const existing = await clienteRepository.findById(id);
  if (!existing) throw new NotFoundError("Imposible actualizar: Cliente no encontrado.");

  await clienteRepository.update(id, data);
  const updated = await clienteRepository.findById(id);
  await audit.registrar(userId, "ACTUALIZAR", "cliente", id, { antes: existing, despues: updated }, userRole);
  return updated;
}

/**
 * Gestiona la eliminación de clientes aplicando políticas de seguridad:
 * - SUPERUSUARIO: Intenta borrado físico (Hard Delete).
 * - ADMIN: Borrado lógico (Inactivación).
 * @param {number|string} id - ID del cliente.
 * @param {string} userRole - Rol de quien solicita.
 * @param {number|string} userId - Usuario solicitante.
 * @returns {Promise<Object>} Resultado de la acción.
 * @throws {ConflictError} Si el registro tiene integridad contable que impide el borrado físico.
 */
async function remove(id, userRole, userId) {
  const existing = await clienteRepository.findById(id);
  if (!existing) throw new NotFoundError("El cliente que intenta eliminar no existe.");

  if (userRole === "SUPERUSUARIO") {
    try {
      await clienteRepository.hardDelete(id);
    } catch (error) {
      // Manejo de restricciones de clave foránea en MySQL
      if (error?.code === "ER_ROW_IS_REFERENCED_2" || error?.code === "ER_ROW_IS_REFERENCED") {
        throw new ConflictError(
          "Transacción bloqueada: El cliente posee historial de facturación o contabilidad vinculada. Se recomienda inactivar el registro en su lugar.",
        );
      }
      throw error;
    }
    await audit.registrar(userId, "ELIMINAR_FISICO", "cliente", id, existing, userRole);
    return { action: "hard_delete" };
  }

  if (userRole === "ADMIN") {
    await clienteRepository.remove(id);
    await audit.registrar(userId, "DESACTIVAR", "cliente", id, existing, userRole);
    return { action: "soft_delete" };
  }

  throw new ForbiddenError("No posee los niveles de acceso requeridos para eliminar registros del maestro de clientes.");
}

/**
 * Alterna el estado operativo de un cliente (Activo/Inactivo).
 * @param {number|string} id - ID del cliente.
 * @param {boolean} status - Estado destino.
 * @param {number|string} userId - Usuario actuante.
 * @param {string} userRole - Rol actuante.
 * @returns {Promise<Object>} Cliente resultante.
 */
async function toggleStatus(id, status, userId, userRole) {
  const existing = await clienteRepository.findById(id);
  if (!existing) throw new NotFoundError("Cliente no encontrado para el cambio de estado.");

  if (userRole !== "SUPERUSUARIO" && userRole !== "ADMIN") {
    throw new ForbiddenError("Su rol no permite la gestión de estados para registros del sistema.");
  }

  await clienteRepository.toggleStatus(id, status);
  const updated = await clienteRepository.findById(id);
  await audit.registrar(userId, "CAMBIAR_ESTADO", "cliente", id, { antes: existing, despues: updated }, userRole);
  return updated;
}

module.exports = { findAll, findById, findSaldoFavorByCliente, create, update, remove, toggleStatus };
