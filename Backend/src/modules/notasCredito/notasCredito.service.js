/**
 * @file notasCredito.service.js
 * @description Lógica de negocio (Servicio) de Notas de Crédito.
 * Audita financieramente las devoluciones, validando roles, existencias devueltas
 * contra existencias facturadas, y coordina el cruce hacia la capa de datos.
 */

const notasCreditoRepository = require("./notasCredito.repository");
const audit = require("../../utils/auditLogger");
const { NotFoundError, ConflictError, ForbiddenError } = require("../../utils/AppError");

/**
 * Instrumenta la devolución (parcial o total) mediante Nota de Crédito validada.
 * Activa las funciones del repositorio que ejecutan lógica acoplada.
 * @param {Object} data - Información de factura de orígen, motivo y array de ítems.
 * @param {number|string} userId - Usuario.
 * @param {string} userRole - Rol.
 * @returns {Promise<Object>} Resumen transaccional.
 */
async function generarNotaCredito(data, userId, userRole) {
  const result = await notasCreditoRepository.createNotaCredito({
    factura_id: data.factura_id,
    usuario_id: userId,
    motivo: data.motivo,
    detalles: data.detalles,
  });

  await audit.registrar(
    userId,
    "GENERAR_NOTA_CREDITO",
    "nota_credito",
    result.nota_credito_id,
    {
      factura_id: data.factura_id,
      subtotal: result.subtotal,
      impuesto_total: result.impuesto_total,
      total: result.total,
      motivo: data.motivo,
      detalles: data.detalles,
    },
    userRole,
  );

  return result;
}

/**
 * Escanea el motor de base de datos buscando una factura apta para crédito,
 * arrojando tanto el desglose inicial como cualquier devolución ya procesada.
 * @param {string} numero - Número correlativo impreso (ej. FAC-0001).
 * @returns {Promise<Object>} Estructura compuesta con métricas de devolución.
 * @throws {NotFoundError}
 */
async function buscarFacturaPorNumero(numero) {
  const factura = await notasCreditoRepository.findFacturaByNumero(numero);
  if (!factura) throw new NotFoundError("Identificador de factura no hallado en almacenes de datos.");

  const detalles = await notasCreditoRepository.findFacturaDetallesForCredit(factura.id);
  const notas = await notasCreditoRepository.findByFacturaId(factura.id);
  return { ...factura, detalles, notas_credito: notas.notas, devoluciones: notas.devoluciones };
}

/**
 * Llamada simple de colección a repositorio para listar el diario de devoluciones.
 * @returns {Promise<Array>}
 */
async function getNotasCredito() {
  return notasCreditoRepository.findAll();
}

/**
 * Búsqueda directa por ID principal asegurando la existencia del documento.
 * @param {number} id - PK nota de crédito.
 * @returns {Promise<Object>}
 */
async function getNotaCreditoById(id) {
  const nota = await notasCreditoRepository.findById(id);
  if (!nota) throw new NotFoundError("Resolución de Nota de Crédito inencontrable.");
  return nota;
}

/**
 * Concentra el historial particular atado a una obligación financiera (factura).
 * @param {number} facturaId - ID Matriz.
 * @returns {Promise<Object>}
 */
async function getNotasCreditoByFactura(facturaId) {
  return notasCreditoRepository.findByFacturaId(facturaId);
}

/**
 * Invalida legalmente los efectos de la Nota de Crédito.
 * Requiere nivel administrativo. Detiene la transacción sobre documentos ya anulados.
 * @param {number} id - PK.
 * @param {string} motivo - Expresión de justificación.
 * @param {number|string} userId - Usuario.
 * @param {string} userRole - Rol jerárquico.
 * @returns {Promise<Object>} Estado actual del documento rectificativo.
 * @throws {ForbiddenError|NotFoundError|ConflictError}
 */
async function anular(id, motivo, userId, userRole) {
  if (userRole !== "SUPERUSUARIO" && userRole !== "ADMIN") {
    throw new ForbiddenError("Privilegios restringidos: Requiere escalafón jerárquico administrador (ADMIN).");
  }

  const nota = await notasCreditoRepository.findById(id);
  if (!nota) throw new NotFoundError("La Nota de Crédito no se encuentra generada.");
  if (nota.estado === "ANULADA") throw new ConflictError("Trámite duplicado: La nota ya presenta estado pasivo/anulada.");

  await notasCreditoRepository.anular(id);

  await audit.registrar(
    userId,
    "ANULAR",
    "nota_credito",
    id,
    {
      factura_id: nota.factura_id,
      total: nota.total,
      motivo: motivo || null,
    },
    userRole,
  );

  return notasCreditoRepository.findById(id);
}

module.exports = {
  generarNotaCredito,
  buscarFacturaPorNumero,
  getNotasCredito,
  getNotaCreditoById,
  getNotasCreditoByFactura,
  anular,
};
