/**
 * @file reportes.routes.js
 * @description Defensoría y canalización de tráfico para visualización e impresión
 * de indicadores y analíticas finacieras.
 * Toda vía es protegida por CheckAdminIp y requiere estrictamente el permiso formal definido en RBAC.
 */

const router = require("express").Router();
const reportesController = require("./reportes.controller");
const { authenticate, authorizeAction } = require("../../middlewares/authMiddleware");
const checkAdminIp = require("../../middlewares/checkAdminIp");

/** Middleware obligatorio contra anonimato */
router.use(authenticate);
router.use(checkAdminIp);

/** Enrutamiento Base de Estadísticas */
router.get("/ventas-mensuales", authorizeAction("reportes.ventasMensuales"), reportesController.getVentasMensuales);
router.get("/productos-top", authorizeAction("reportes.productosTop"), reportesController.getProductosTop);
router.get("/inventario", authorizeAction("reportes.inventario"), reportesController.getMovimientosInventario);
router.get("/cartera", authorizeAction("reportes.cartera"), reportesController.getEstadoCartera);

/** Enrutamiento a Reportes por Agente / Operario Comercial */
router.get("/ventas-por-cliente", authorizeAction("reportes.ventasPorCliente"), reportesController.getVentasPorCliente);
router.get("/ventas-por-vendedor", authorizeAction("reportes.ventasPorVendedor"), reportesController.getVentasPorVendedor);

/** Cortes Funcionales Periodizados */
router.get("/ventas/diarias", authorizeAction("reportes.ventasDiarias"), reportesController.getVentasDiarias);
router.get("/ventas/rango", authorizeAction("reportes.ventasRango"), reportesController.getVentasRango);

/** Análisis de Infraestructura Lógica Mermante (Costos e Inventario) */
router.get("/inventario/stock-bajo", authorizeAction("reportes.stockBajo"), reportesController.getInventarioStockBajo);
router.get("/inventario/valoracion", authorizeAction("reportes.valoracion"), reportesController.getInventarioValoracion);

/** Explotación Externa (Clients Data) */
router.get("/clientes/top", authorizeAction("reportes.clientesTop"), reportesController.getClientesTop);
router.get("/clientes/cartera", authorizeAction("reportes.clientesCartera"), reportesController.getClientesCartera);

/** Motores Integradores para Dashboards / UI de Alto Rendimiento Gerencial */
router.get("/dashboard/totales", authorizeAction("reportes.dashboardTotales"), reportesController.getDashboardTotales);
router.get("/dashboard", authorizeAction("reportes.dashboard"), reportesController.getDashboardReport);

/** Operación de Cajero e Indices Maestros */
router.get("/cierre", authorizeAction("reportes.cierre"), reportesController.getCierreConsolidado);
router.get("/facturas", authorizeAction("reportes.facturas"), reportesController.getFacturaResumen);
router.get("/stock", authorizeAction("reportes.stock"), reportesController.getStockActual);
router.get("/auditoria", authorizeAction("reportes.auditoria"), reportesController.getAuditoria);

module.exports = router;
