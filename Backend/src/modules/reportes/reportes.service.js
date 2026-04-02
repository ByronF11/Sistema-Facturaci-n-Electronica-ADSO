/**
 * @file reportes.service.js
 * @description Capa de Negociación y puente de conexión del Módulo de Interfaz de Reportes.
 * Facilita un acceso blindado, limpio y directo a las Querys monstruosas alojadas
 * en el repositorio de base de datos. Pasa el contexto del usuario (userId) para
 * reportes que ameriten vinculación como el «Cierre de Caja».
 */

const reportesRepository = require("./reportes.repository");

/** Colección cronometrada de ventas mensuales. */
async function getVentasMensuales(filters) {
  return reportesRepository.getVentasMensuales(filters);
}

/** Artículos de mayor rotación histórica. */
async function getProductosTop(filters) {
  return reportesRepository.getProductosTop(filters);
}

/** Cuentas pendientes a favor de la empresa. */
async function getEstadoCartera(filters) {
  return reportesRepository.getEstadoCartera(filters);
}

/** Historial Kardex de entradas y salidas. */
async function getMovimientosInventarioMensual(filters) {
  return reportesRepository.getMovimientosInventarioMensual(filters);
}

/** Listado abreviado global de expedición facturera. */
async function getFacturaResumen(filters) {
  return reportesRepository.getFacturaResumen(filters);
}

/** Conteo real cruzando el inventario disponible. */
async function getStockActual(filters) {
  return reportesRepository.getStockActual(filters);
}

/** Registros legales en la bitácora profunda del sistema. */
async function getAuditoria(filters) {
  return reportesRepository.getAuditoria(filters);
}

/** Ingresos brutos filtrados por perfil de comprador. */
async function getVentasPorCliente(filters) {
  return reportesRepository.getVentasPorCliente(filters);
}

/** Eficiencia y volumen tramitado por vendedor individual. */
async function getVentasPorVendedor(filters) {
  return reportesRepository.getVentasPorVendedor(filters);
}

/** Snapshot del progreso adquisitvo del día actual. */
async function getVentasDiarias() {
  return reportesRepository.getVentasDiarias();
}

/** Acumulados comerciales dentro de un marco de fechas. */
async function getVentasRango(filters) {
  return reportesRepository.getVentasRango(filters);
}

/** Detección de fisuras de abastecimiento (Stock límite/cero). */
async function getInventarioStockBajo() {
  return reportesRepository.getInventarioStockBajo();
}

/** Cálculo numérico multiplicando precios netos vs inventario en estantes. */
async function getInventarioValoracion() {
  return reportesRepository.getInventarioValoracion();
}

/** Consumidores que inyectan más utilidades brutas. */
async function getClientesTop(filters) {
  return reportesRepository.getClientesTop(filters);
}

/** Clientes en mora agrupados con sus remanentes sin cancelar. */
async function getClientesCartera(filters) {
  return reportesRepository.getClientesCartera(filters);
}

/** Resumen atómico rápido (Contadores directos). */
async function getDashboardTotales() {
  return reportesRepository.getDashboardTotales();
}

/** Resumen Estadístico denso, cruza proyecciones, impuestos recolectados y tendencias porcentuales. */
async function getDashboardReport(filters) {
  return reportesRepository.getDashboardReport(filters);
}

/** Volcado tabular absoluto. */
async function getResumenVentas() {
  return reportesRepository.getResumenVentas();
}

/** Punteros de escasez productiva para abastecedores. */
async function getProductosAgotandose() {
  return reportesRepository.getProductosAgotandose();
}

/** Simplificación de los más vendidos para Dashboards auxiliares. */
async function getRankingProductos() {
  return reportesRepository.getRankingProductos();
}

/** 
 * Gran Cierre Consolidado de Caja. Acumula flujo de efectivo en mano del operario en turno
 * con sus ganancias brutas, deudas cobradas, retornos y proyecciones formales. 
 */
async function getCierreConsolidado(filters, userId) {
  return reportesRepository.getCierreConsolidado(filters, userId);
}

module.exports = {
  getVentasMensuales,
  getProductosTop,
  getEstadoCartera,
  getMovimientosInventarioMensual,
  getFacturaResumen,
  getStockActual,
  getAuditoria,
  getVentasPorCliente,
  getVentasPorVendedor,
  getVentasDiarias,
  getVentasRango,
  getInventarioStockBajo,
  getInventarioValoracion,
  getClientesTop,
  getClientesCartera,
  getDashboardTotales,
  getDashboardReport,
  getResumenVentas,
  getProductosAgotandose,
  getRankingProductos,
  getCierreConsolidado,
};
