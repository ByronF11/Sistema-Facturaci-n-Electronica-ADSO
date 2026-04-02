/**
 * @file cierre.service.js
 * @description Capa de servicios para la lógica de cierres contables.
 * Coordina la validación de periodos, la generación de resúmenes financieros
 * y la persistencia de auditoría tras cada operación de cierre.
 */

const cierreRepository = require("./cierre.repository");
const audit = require("../../utils/auditLogger");
const { NotFoundError, ConflictError, ForbiddenError } = require("../../utils/AppError");

/**
 * Procesa el cierre definitivo de un mes.
 * Valida que no existan documentos pendientes antes de proceder.
 * @param {Object} data - Objeto con anio e mes.
 * @param {number|string} userId - ID del usuario que ejecuta.
 * @param {string} userRole - Rol de quien ejecuta.
 * @returns {Promise<Object>} Resumen del cierre generado.
 */
async function cerrarMes(data, userId, userRole) {
  const result = await cierreRepository.cerrarMesTransaccional({
    anio: data.anio,
    mes: data.mes,
    usuario_id: userId,
  });

  // Registrar en bitácora de auditoría detallada
  await audit.registrar(
    userId,
    "CIERRE_MENSUAL",
    "cierre_mensual",
    result.cierre_id,
    {
      anio: data.anio,
      mes: data.mes,
      total_ventas: result.total_ventas,
      utilidad_bruta: result.utilidad_bruta,
    },
    userRole,
  );

  return result;
}

/**
 * Obtiene un resumen informativo (KPIs) de un periodo contable.
 * @param {number} anio - Año del periodo.
 * @param {number} mes - Mes del periodo.
 * @returns {Promise<Object>} Datos financieros del mes.
 */
async function getResumenPeriodo(anio, mes) {
  return cierreRepository.getPeriodoResumen(anio, mes);
}

/**
 * Busca los datos de un cierre ya ejecutado en la base de datos.
 * @param {number} anio - Año.
 * @param {number} mes - Mes.
 * @returns {Promise<Object>}
 * @throws {NotFoundError} Si no se encuentra el registro de cierre.
 */
async function getCierrePeriodo(anio, mes) {
  const data = await cierreRepository.findByPeriodo(anio, mes);
  if (!data) throw new NotFoundError("No se encontró un registro de cierre oficial para el periodo indicado.");
  return data;
}

/**
 * Obtiene la lista de cierres históricos con filtros.
 * @param {Object} filters - Filtros de búsqueda (anio, page, etc).
 * @returns {Promise<Array>}
 */
async function getCierres(filters) {
  return await cierreRepository.findAll(filters);
}

/**
 * Anula un cierre contable. Solo permitido para perfiles administrativos.
 * Cambia el estado del periodo a ANULADO para permitir re-contabilización.
 * @param {number} anio - Año.
 * @param {number} mes - Mes.
 * @param {string} motivo - Descripción de por qué se anula.
 * @param {number|string} userId - Usuario que anula.
 * @param {string} userRole - Rol del usuario.
 * @returns {Promise<Object>} Estado actualizado del periodo.
 */
async function anular(anio, mes, motivo, userId, userRole) {
  // Verificación de privilegios de alto nivel
  if (userRole !== "SUPERUSUARIO" && userRole !== "ADMIN") {
    throw new ForbiddenError("Privilegios insuficientes para realizar la anulación de un periodo contable.");
  }

  const data = await cierreRepository.findByPeriodo(anio, mes);
  if (!data) throw new NotFoundError("El periodo indicado no tiene un cierre registrado para anular.");
  if (data.cierre.estado === "ANULADO") throw new ConflictError("Este cierre ya se encuentra en estado ANULADO.");

  await cierreRepository.anular(anio, mes);

  await audit.registrar(
    userId,
    "ANULAR",
    "cierre_mensual",
    data.cierre.id,
    {
      anio,
      mes,
      motivo: motivo || "Sin motivo especificado",
    },
    userRole,
  );

  return cierreRepository.findByPeriodo(anio, mes);
}

module.exports = { cerrarMes, getResumenPeriodo, getCierrePeriodo, getCierres, anular };
