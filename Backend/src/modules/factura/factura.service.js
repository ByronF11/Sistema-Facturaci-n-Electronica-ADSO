/**
 * @file factura.service.js
 * @description Capa de servicios para la lógica de negocio de facturación.
 * Asegura las transacciones, la validación de estados y la integración
 * con la bitácora de auditoría de seguridad.
 */

const db = require("../../config/database");
const facturaRepository = require("./factura.repository");
const audit = require("../../utils/auditLogger");
const { NotFoundError, ConflictError } = require("../../utils/AppError");

/**
 * Obtiene las facturas bajo criterios de paginación y filtrado.
 * @param {Object} pagination - Parámetros de paginación y filtros.
 * @returns {Promise<Object>} Items resueltos y total de registros.
 */
async function findAll(pagination) {
  const [items, total] = await Promise.all([
    facturaRepository.findAll(pagination),
    facturaRepository.count(pagination),
  ]);
  return { items, total };
}

/**
 * Obtiene una factura y sus detalles por su clave primaria.
 * @param {number} id - Identificador de la factura.
 * @returns {Promise<Object>} Factura completa.
 * @throws {NotFoundError} Si no existe.
 */
async function findById(id) {
  const factura = await facturaRepository.findById(id);
  if (!factura) throw new NotFoundError("La factura solicitada no existe.");

  const detalles = await facturaRepository.findDetalles(id);
  return { ...factura, detalles };
}

/**
 * Inicia una nueva factura para un cliente en estado BORRADOR.
 * @param {Object|number} data - Estructura de datos o ID del cliente.
 * @param {number|string} userId - Usuario que la crea.
 * @param {string} userRole - Rol del usuario.
 * @returns {Promise<Object>}
 */
async function create(data, userId, userRole) {
  const clienteId = typeof data === "object" ? data.cliente_id : data;

  const id = await facturaRepository.create(clienteId, userId);
  const factura = await facturaRepository.findById(id);

  await audit.registrar(userId, "CREAR", "factura", id, factura, userRole);
  return factura;
}

/**
 * Agrega un nuevo registro al detalle de una factura de forma transaccional.
 * Valida que la factura se mantenga en estado BORRADOR.
 * @param {number} facturaId - Factura a modificar.
 * @param {Object} data - Información del ítem (producto, cantidad, almacen).
 * @param {number|string} userId - Usuario responsable.
 * @param {string} userRole - Rol del usuario.
 * @returns {Promise<Object>} Factura procesada.
 */
async function addDetalle(facturaId, data, userId, userRole) {
  const factura = await facturaRepository.findById(facturaId);
  if (!factura) throw new NotFoundError("La factura indicada no existe.");
  if (factura.estado !== "BORRADOR") {
    throw new ConflictError("Regla de negocio: Solo es posible agregar detalles a facturas en estado BORRADOR.");
  }

  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();

    const detalleId = await facturaRepository.addDetalle(connection, {
      factura_id: facturaId,
      producto_id: data.producto_id,
      almacen_id: data.almacen_id,
      cantidad: data.cantidad,
    });

    await connection.commit();

    const updatedFactura = await facturaRepository.findById(facturaId);
    const detalles = await facturaRepository.findDetalles(facturaId);

    // Auditoría de movimientos detallados.
    await audit.registrar(
      userId,
      "AGREGAR_DETALLE",
      "detalle_factura",
      detalleId,
      {
        factura_id: facturaId,
        producto_id: data.producto_id,
        almacen_id: data.almacen_id,
        cantidad: data.cantidad,
      },
      userRole,
    );

    return { ...updatedFactura, detalles };
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

/**
 * Elimina transaccionalmente un ítem específico del detalle de factura.
 * @param {number} facturaId - Identificador de la factura.
 * @param {number} detalleId - Identificador del ítem.
 * @param {number|string} userId - Usuario que acciona.
 * @param {string} userRole - Rol de seguridad.
 * @returns {Promise<Object>} Estado posterior de la factura.
 */
async function deleteDetalle(facturaId, detalleId, userId, userRole) {
  const factura = await facturaRepository.findById(facturaId);
  if (!factura) throw new NotFoundError("La factura indicada no existe.");
  if (factura.estado !== "BORRADOR") {
    throw new ConflictError("Regla de negocio: Solo se pueden remover detalles en facturas no emitidas (BORRADOR).");
  }

  const detalle = await facturaRepository.findDetalleById(detalleId, facturaId);
  if (!detalle) throw new NotFoundError("El ítem a remover no fue encontrado en esta factura.");

  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();
    await facturaRepository.deleteDetalle(connection, detalleId, facturaId);
    await connection.commit();

    await audit.registrar(userId, "ELIMINAR_DETALLE", "detalle_factura", detalleId, detalle, userRole);

    const updatedFactura = await facturaRepository.findById(facturaId);
    const detalles = await facturaRepository.findDetalles(facturaId);
    return { ...updatedFactura, detalles };
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

/**
 * Procede a hacer oficial (Emitir) una factura, consolidando obligaciones.
 * @param {number} facturaId - ID correspondiente.
 * @param {number|string} userId - Quien emite.
 * @param {string} userRole - Rol administrativo.
 * @returns {Promise<Object>} Factura asegurada.
 */
async function confirmar(facturaId, userId, userRole) {
  const factura = await facturaRepository.findById(facturaId);
  if (!factura) throw new NotFoundError("La factura indicada no existe.");

  if (factura.estado !== "BORRADOR") {
    throw new ConflictError("La factura ya ha sido emitida o anulada previamente.");
  }

  const detalles = await facturaRepository.findDetalles(facturaId);
  if (detalles.length === 0) {
    throw new ConflictError("Inconsistencia: Es imposible confirmar una factura sin ítems o productos.");
  }

  await facturaRepository.updateEstado(facturaId, "CONFIRMADA");

  await audit.registrar(
    userId,
    "CONFIRMAR",
    "factura",
    facturaId,
    {
      estado_anterior: "BORRADOR",
      estado_nuevo: "CONFIRMADA",
      total: factura.total,
    },
    userRole,
  );

  return facturaRepository.findById(facturaId);
}

/**
 * Ejecuta el proceso de anulación si la factura cumple con las normativas (no pagada).
 * @param {number} facturaId - Factura blanco.
 * @param {string} motivo - Explicación de anulación.
 * @param {number|string} userId - Responsable de la anulación.
 * @param {string} userRole - Privilegios directos.
 * @returns {Promise<Object>}
 */
async function anular(facturaId, motivo, userId, userRole) {
  const factura = await facturaRepository.findById(facturaId);
  if (!factura) throw new NotFoundError("La factura indicada no existe en el sistema.");

  if (factura.estado === "ANULADA") {
    throw new ConflictError("La transacción ya había sido anulada previamente.");
  }
  if (factura.estado === "PAGADA") {
    throw new ConflictError("Obligación cruzada: Para anular una factura pagada debe generar una Nota de Crédito.");
  }

  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();
    await facturaRepository.anularFacturaWithConnection(connection, {
      factura_id: facturaId,
      usuario_id: userId,
      motivo,
    });
    await connection.commit();

    await audit.registrar(
      userId,
      "ANULAR",
      "factura",
      facturaId,
      {
        estado_anterior: factura.estado,
        estado_nuevo: "ANULADA",
        total: factura.total,
        motivo: motivo || null,
      },
      userRole,
    );

    return facturaRepository.findById(facturaId);
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

module.exports = { findAll, findById, create, addDetalle, deleteDetalle, confirmar, anular };
