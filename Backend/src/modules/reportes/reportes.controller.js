/**
 * @file reportes.controller.js
 * @description Controlador del Motor de Reportes y Visualización de BI (Business Intelligence).
 * Agrupa todos los endpoints encargados de generar vistas, cortes transaccionales,
 * reportes periódicos y cuadres de caja.
 */

const reportesService = require("./reportes.service");

/**
 * Reporte: Histórico de Ventas Mensuales (Agrupación de facturas por mes/año).
 */
async function getVentasMensuales(req, res, next) {
  try {
    const data = await reportesService.getVentasMensuales(req.query);
    return res.status(200).json({ success: true, message: "Ventas mensuales obtenidas con éxito.", data, errors: [] });
  } catch (error) {
    next(error);
  }
}

/**
 * Reporte: Productos Top / Más Vendidos.
 */
async function getProductosTop(req, res, next) {
  try {
    const data = await reportesService.getProductosTop(req.query);
    return res.status(200).json({ success: true, message: "Ranking de productos top obtenido.", data, errors: [] });
  } catch (error) {
    next(error);
  }
}

/**
 * Reporte: Estado de Cartera (Cuentas por cobrar a clientes).
 */
async function getEstadoCartera(req, res, next) {
  try {
    const data = await reportesService.getEstadoCartera(req.query);
    return res.status(200).json({ success: true, message: "Relación de estado de cartera obtenida.", data, errors: [] });
  } catch (error) {
    next(error);
  }
}

/**
 * Reporte: Auditoría e historial de Movimientos de Inventario (Kardex).
 */
async function getMovimientosInventario(req, res, next) {
  try {
    const data = await reportesService.getMovimientosInventarioMensual(req.query);
    return res.status(200).json({ success: true, message: "Kardex y movimientos de inventario obtenidos.", data, errors: [] });
  } catch (error) {
    next(error);
  }
}

/**
 * Reporte: Resumen General de Facturación.
 */
async function getFacturaResumen(req, res, next) {
  try {
    const data = await reportesService.getFacturaResumen(req.query);
    return res.status(200).json({ success: true, message: "Resumen documental de facturación obtenido.", data, errors: [] });
  } catch (error) {
    next(error);
  }
}

/**
 * Reporte: Existencias y Stock Actual por producto y almacén.
 */
async function getStockActual(req, res, next) {
  try {
    const data = await reportesService.getStockActual(req.query);
    return res.status(200).json({ success: true, message: "Inventario físico actual mapeado y obtenido.", data, errors: [] });
  } catch (error) {
    next(error);
  }
}

/**
 * Reporte: Trazas de Auditoría (Logs de usuarios, logins, y operaciones).
 */
async function getAuditoria(req, res, next) {
  try {
    const data = await reportesService.getAuditoria(req.query);
    return res.status(200).json({ success: true, message: "Registro histórico y auditoría del sistema obtenido.", data, errors: [] });
  } catch (error) {
    next(error);
  }
}

/**
 * Reporte: Análisis de Ventas Centralizadas por Cliente.
 */
async function getVentasPorCliente(req, res, next) {
  try {
    const data = await reportesService.getVentasPorCliente(req.query);
    return res.status(200).json({ success: true, message: "Segmentación de ventas por cliente obtenidas.", data, errors: [] });
  } catch (error) {
    next(error);
  }
}

/**
 * Reporte: Rendimiento Comercial y Ventas por Vendedor u Operador.
 */
async function getVentasPorVendedor(req, res, next) {
  try {
    const data = await reportesService.getVentasPorVendedor(req.query);
    return res.status(200).json({ success: true, message: "Métricas de venta por operador extraídas.", data, errors: [] });
  } catch (error) {
    next(error);
  }
}

/**
 * Reporte: Foto inmediata de recaudos y ventas del día en curso (Diarias).
 */
async function getVentasDiarias(req, res, next) {
  try {
    const data = await reportesService.getVentasDiarias();
    return res.status(200).json({ success: true, message: "Corte diario de ventas transaccionales computado.", data, errors: [] });
  } catch (error) {
    next(error);
  }
}

/**
 * Reporte: Búsqueda flexible de ventas filtradas en un rango de fechas.
 */
async function getVentasRango(req, res, next) {
  try {
    const data = await reportesService.getVentasRango(req.query);
    return res.status(200).json({ success: true, message: "Comportamiento de ventas por rango obtenido.", data, errors: [] });
  } catch (error) {
    next(error);
  }
}

/**
 * Reporte: Alertas de Logística para artículos en o bajo su punto de reorden (Stock Mínimo).
 */
async function getInventarioStockBajo(req, res, next) {
  try {
    const data = await reportesService.getInventarioStockBajo();
    return res.status(200).json({ success: true, message: "Alerta de inventarios críticos o con déficit generada.", data, errors: [] });
  } catch (error) {
    next(error);
  }
}

/**
 * Reporte: Cuantificación Monetaria de toda la bodega (Valoración).
 */
async function getInventarioValoracion(req, res, next) {
  try {
    const data = await reportesService.getInventarioValoracion();
    return res.status(200).json({ success: true, message: "Valoración financiera del inventario finalizada.", data, errors: [] });
  } catch (error) {
    next(error);
  }
}

/**
 * Reporte: Análisis y jerarquía de los Clientes más representativos económicamente.
 */
async function getClientesTop(req, res, next) {
  try {
    const data = await reportesService.getClientesTop(req.query);
    return res.status(200).json({ success: true, message: "Alineación de clientes VIP o de mayor impacto completada.", data, errors: [] });
  } catch (error) {
    next(error);
  }
}

/**
 * Reporte: Detalle relacional de deudas impagas fraccionadas por Cliente.
 */
async function getClientesCartera(req, res, next) {
  try {
    const data = await reportesService.getClientesCartera(req.query);
    return res.status(200).json({ success: true, message: "Totalización de la cartera distribuida por cliente originada.", data, errors: [] });
  } catch (error) {
    next(error);
  }
}

/**
 * Reporte Dashboard Core: Resumen Ejecutivo en bloque de Facturas, Pagos y Saldos recientes.
 */
async function getDashboardTotales(req, res, next) {
  try {
    const data = await reportesService.getDashboardTotales();
    return res.status(200).json({ success: true, message: "Indicadores clave de alto nivel (Dashboard) listos.", data, errors: [] });
  } catch (error) {
    next(error);
  }
}

/**
 * Reporte Dashboard Analítico: Gráficos de barra, tendencias contables y recaudación por método de pago.
 */
async function getDashboardReport(req, res, next) {
  try {
    const data = await reportesService.getDashboardReport(req.query);
    return res.status(200).json({ success: true, message: "Set completo analítico para el tablero de control emitido.", data, errors: [] });
  } catch (error) {
    next(error);
  }
}

/**
 * Reporte: Consolidación tabular de ventas y sus resúmenes de pago.
 */
async function getResumenVentas(req, res, next) {
  try {
    const data = await reportesService.getResumenVentas();
    return res.status(200).json({ success: true, message: "Totalidad del resumen contable histórico disponible.", data: Array.isArray(data) ? data : [], errors: [] });
  } catch (error) {
    next(error);
  }
}

/**
 * Reporte: Extensión para extracción de ítems con baja existencia, enfocado a compras.
 */
async function getProductosAgotandose(req, res, next) {
  try {
    const data = await reportesService.getProductosAgotandose();
    return res.status(200).json({ success: true, message: "Métricas de agotamiento detectadas correctamente.", data: Array.isArray(data) ? data : [], errors: [] });
  } catch (error) {
    next(error);
  }
}

/**
 * Reporte: Tabulador corto de artículos altamente rotativos.
 */
async function getRankingProductos(req, res, next) {
  try {
    const data = await reportesService.getRankingProductos();
    return res.status(200).json({ success: true, message: "Top relacional de ventas obtenido.", data: Array.isArray(data) ? data : [], errors: [] });
  } catch (error) {
    next(error);
  }
}

/**
 * Reporte Cuadre de Caja (Cierre Consolidado): Cómputo ultra avanzado que evalúa Efectivo Esperado
 * vs Efectivo Real, además de ganancias netas, costos, deudas y devoluciones de una jornada.
 */
async function getCierreConsolidado(req, res, next) {
  try {
    const data = await reportesService.getCierreConsolidado(req.query, req.user?.id || null);
    return res.status(200).json({ success: true, message: "Cuadre del Cierre de Caja financiero computado íntegramente.", data, errors: [] });
  } catch (error) {
    next(error);
  }
}

module.exports = {
  getVentasMensuales,
  getProductosTop,
  getEstadoCartera,
  getMovimientosInventario,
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
