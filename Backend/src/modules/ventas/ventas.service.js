/**
 * @file ventas.service.js
 * @description Capa de Negocio para el ecosistema de Punto de Venta (POS) y Turnos de Caja.
 */

const ventasRepository = require('./ventas.repository');
const audit = require('../../utils/auditLogger');
const { ConflictError, NotFoundError } = require('../../utils/AppError');

/**
 * Obtiene el estado actual de la caja del usuario.
 * @param {number|string} userId - ID del Operador de Caja.
 * @returns {Promise<Object>} Objecto indicando condición resolutiva.
 */
async function obtenerEstadoCaja(userId) {
  const sesion = await ventasRepository.findActiveSession(userId);
  return {
    abierta: !!sesion,
    sesion: sesion || null
  };
}

/**
 * Abre una sesión de caja bloqueando colisiones por sesión simultánea.
 * @param {Object} data - Ficha de montos de apertura.
 * @param {number|string} userId - Autor de la petición.
 * @param {string} userRole - Rango Operativo.
 * @returns {Promise<Object>}
 */
async function abrirCaja(data, userId, userRole) {
  const sesionExistente = await ventasRepository.findActiveSession(userId);
  if (sesionExistente) {
    throw new ConflictError('Error Estratégico: Ya tienes una sesión de caja abierta. Ciérrala antes de abrir una nueva.');
  }

  const sesionId = await ventasRepository.abrirSesion({
    usuario_id: userId,
    monto_apertura: data.monto_apertura || 0
  });

  await audit.registrar(userId, 'APERTURA_CAJA', 'sesion_caja', sesionId, data, userRole);

  return { id: sesionId, estado: 'ABIERTA' };
}

/**
 * Cierra una sesión de caja exigiendo un cuadre y notas.
 * @param {Object} data - Ficha de cierre.
 * @param {number|string} userId - Autor.
 * @param {string} userRole - Rango.
 * @returns {Promise<Object>}
 */
async function cerrarCaja(data, userId, userRole) {
  const sesion = await ventasRepository.findActiveSession(userId);
  if (!sesion) {
    throw new NotFoundError('Error Logístico: No se encontró una sesión de caja abierta para proceder con el corte.');
  }

  const result = await ventasRepository.cerrarSesion(sesion.id, {
    monto_cierre: data.monto_cierre,
    notas: data.notas
  });

  await audit.registrar(userId, 'CIERRE_CAJA', 'sesion_caja', sesion.id, { ...data, ...result }, userRole);

  return { ...result, estado: 'CERRADA' };
}

/**
 * Procesa una Venta POS delegando la ACID transaction global a la base de datos.
 * @param {Object} data - Canasta de productos.
 * @param {number|string} userId - Cajero actuante.
 * @param {string} userRole - Rango actual.
 * @returns {Promise<Object>}
 */
async function procesarVenta(data, userId, userRole) {
  const result = await ventasRepository.crearVentaTransaccional({
    ...data,
    usuario_id: userId
  });

  await audit.registrar(
    userId,
    'VENTA_POS',
    'factura',
    result.factura_id,
    {
      numero: result.numero_factura,
      total: result.total,
      cliente_id: data.cliente_id
    },
    userRole
  );

  return result;
}

module.exports = {
  obtenerEstadoCaja,
  abrirCaja,
  cerrarCaja,
  procesarVenta
};
