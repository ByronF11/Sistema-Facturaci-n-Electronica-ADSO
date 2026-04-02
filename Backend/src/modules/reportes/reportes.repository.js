/**
 * @file reportes.repository.js
 * @description Repositorio de consultas analíticas, operativas y de auditoría.
 */

const db = require('../../config/database');

function toPositiveInt(value, fallback) {
  const n = parseInt(value, 10);
  return Number.isInteger(n) && n > 0 ? n : fallback;
}

function toDateString(value) {
  return new Date(value).toISOString().slice(0, 10);
}

function normalizeDateInput(value, fallback) {
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return value;
  }
  return fallback;
}

function buildPeriodo(filters = {}) {
  const now = new Date();
  const today = toDateString(now);
  const periodo = String(filters.periodo || filters.period || 'HOY').toUpperCase();

  if (periodo === 'ESTE_MES' || periodo === 'MES') {
    const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
    const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    return {
      periodo: 'ESTE_MES',
      desde: toDateString(firstDay),
      hasta: toDateString(lastDay),
      etiqueta: 'Este mes',
    };
  }

  if (periodo === 'RANGO' || periodo === 'PERSONALIZADO') {
    const desde = normalizeDateInput(filters.desde, today);
    const hasta = normalizeDateInput(filters.hasta, desde);
    return {
      periodo: 'RANGO',
      desde: desde <= hasta ? desde : hasta,
      hasta: desde <= hasta ? hasta : desde,
      etiqueta: 'Rango personalizado',
    };
  }

  return {
    periodo: 'HOY',
    desde: today,
    hasta: today,
    etiqueta: 'Hoy',
  };
}

function buildDateSeries(desde, hasta) {
  const series = [];
  let cursor = new Date(`${desde}T00:00:00`);
  const end = new Date(`${hasta}T00:00:00`);

  while (cursor <= end) {
    series.push(toDateString(cursor));
    cursor.setDate(cursor.getDate() + 1);
  }

  return series;
}

function shiftDateString(dateString, amount) {
  const base = new Date(`${dateString}T00:00:00`);
  base.setDate(base.getDate() + amount);
  return toDateString(base);
}

function diffDaysInclusive(desde, hasta) {
  const start = new Date(`${desde}T00:00:00`);
  const end = new Date(`${hasta}T00:00:00`);
  const diff = Math.round((end.getTime() - start.getTime()) / 86400000);
  return Math.max(diff + 1, 1);
}

function buildDashboardPeriodo(filters = {}) {
  const now = new Date();
  const today = toDateString(now);
  const selected = String(filters.periodo || filters.period || 'HOY').toUpperCase();

  if (selected === 'ULTIMOS_7_DIAS' || selected === '7_DIAS' || selected === 'SEMANA') {
    return {
      periodo: 'ULTIMOS_7_DIAS',
      desde: shiftDateString(today, -6),
      hasta: today,
      etiqueta: 'Últimos 7 días',
    };
  }

  if (selected === 'ESTE_MES' || selected === 'MES') {
    const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
    return {
      periodo: 'ESTE_MES',
      desde: toDateString(firstDay),
      hasta: today,
      etiqueta: 'Este mes',
    };
  }

  if (selected === 'RANGO' || selected === 'PERSONALIZADO') {
    const desde = normalizeDateInput(filters.desde, today);
    const hasta = normalizeDateInput(filters.hasta, desde);
    const start = desde <= hasta ? desde : hasta;
    const end = desde <= hasta ? hasta : desde;
    return {
      periodo: 'RANGO',
      desde: start,
      hasta: end,
      etiqueta: 'Rango personalizado',
    };
  }

  return {
    periodo: 'HOY',
    desde: today,
    hasta: today,
    etiqueta: 'Hoy',
  };
}

function pagination(filters = {}) {
  const page = toPositiveInt(filters.page, 1);
  const limit = Math.min(toPositiveInt(filters.limit, 25), 100);
  const offset = (page - 1) * limit;
  return { page, limit, offset };
}

/**
 * Consulta indicadores mensuales de ventas y finanzas.
 *
 * @param {Object} filters
 * @returns {Promise<Array>}
 */
async function getVentasMensuales(filters = {}) {
  let query = 'SELECT * FROM vw_kpi_finanzas_mensuales';
  const params = [];
  const conditions = [];

  if (filters.anio) {
    conditions.push('SUBSTRING(mes, 1, 4) = ?');
    params.push(filters.anio);
  }

  if (filters.mes) {
    conditions.push('SUBSTRING(mes, 6, 2) = ?');
    params.push(filters.mes);
  }

  if (conditions.length > 0) {
    query += ' WHERE ' + conditions.join(' AND ');
  }

  const p = pagination(filters);
  query += ` ORDER BY mes DESC LIMIT ${p.limit} OFFSET ${p.offset}`;

  const [rows] = await db.pool.execute(query, params);
  return rows;
}

/**
 * Obtiene el ranking de productos con mayor rotación.
 *
 * @param {Object} filters
 * @returns {Promise<Array>}
 */
async function getProductosTop(filters = {}) {
  const limit = Math.min(toPositiveInt(filters.limit, 20), 100);
  const [rows] = await db.pool.execute(
    `SELECT *
     FROM vw_top_products
     ORDER BY total_unidades_vendidas DESC
     LIMIT ${limit}`
  );
  return rows;
}

/**
 * Consulta cartera pendiente y antigüedad de saldos por cliente y factura.
 *
 * @param {Object} filters
 * @returns {Promise<Array>}
 */
async function getEstadoCartera(filters = {}) {
  let query = 'SELECT cliente_id, cliente_nombre, cliente_documento AS documento, factura_id, total, total_pagado, saldo_pendiente, DATEDIFF(CURDATE(), fecha_venta) AS dias_antiguedad FROM vw_sales_summary WHERE saldo_pendiente > 0';
  const params = [];
  const conditions = [];

  if (filters.cliente_id) {
    conditions.push('cliente_id = ?');
    params.push(filters.cliente_id);
  }

  if (filters.dias_min) {
    conditions.push('dias_antiguedad >= ?');
    params.push(filters.dias_min);
  }

  if (conditions.length > 0) {
    query += ' WHERE ' + conditions.join(' AND ');
  }

  const p = pagination(filters);
  query += ` ORDER BY saldo_pendiente DESC, dias_antiguedad DESC LIMIT ${p.limit} OFFSET ${p.offset}`;

  const [rows] = await db.pool.execute(query, params);
  return rows;
}

/**
 * Lista movimientos de inventario por periodo y tipo.
 *
 * @param {Object} filters
 * @returns {Promise<Array>}
 */
async function getMovimientosInventarioMensual(filters = {}) {
  let query = 'SELECT * FROM vw_inventory_movements';
  const params = [];
  const conditions = [];

  if (filters.anio) {
    conditions.push('YEAR(fecha_movimiento) = ?');
    params.push(filters.anio);
  }

  if (filters.mes) {
    conditions.push('MONTH(fecha_movimiento) = ?');
    params.push(filters.mes);
  }

  if (filters.tipo) {
    conditions.push('tipo = ?');
    params.push(filters.tipo);
  }

  if (conditions.length > 0) {
    query += ' WHERE ' + conditions.join(' AND ');
  }

  const p = pagination(filters);
  query += ` ORDER BY fecha_movimiento DESC LIMIT ${p.limit} OFFSET ${p.offset}`;

  const [rows] = await db.pool.execute(query, params);
  return rows;
}

async function getFacturaResumen(filters = {}) {
  let query = 'SELECT * FROM vw_sales_summary';
  const params = [];
  const conditions = [];

  if (filters.estado) {
    conditions.push('estado = ?');
    params.push(filters.estado);
  }

  if (filters.cliente_nombre) {
    conditions.push('cliente_nombre LIKE ?');
    params.push(`%${filters.cliente_nombre}%`);
  }

  if (conditions.length > 0) {
    query += ' WHERE ' + conditions.join(' AND ');
  }

  const p = pagination(filters);
  query += ` ORDER BY fecha_venta DESC LIMIT ${p.limit} OFFSET ${p.offset}`;

  const [rows] = await db.pool.execute(query, params);
  return rows;
}

/**
 * Consulta existencias actuales por producto y almacén.
 *
 * @param {Object} filters
 * @returns {Promise<Array>}
 */
async function getStockActual(filters = {}) {
  let query = 'SELECT * FROM vw_products_stock';
  const params = [];
  const conditions = [];

  if (filters.almacen_id) {
    conditions.push('almacen_id = ?');
    params.push(filters.almacen_id);
  }

  if (filters.producto_id) {
    conditions.push('producto_id = ?');
    params.push(filters.producto_id);
  }

  if (conditions.length > 0) {
    query += ' WHERE ' + conditions.join(' AND ');
  }

  query += ' ORDER BY almacen_id ASC, producto_id ASC';

  const p = pagination(filters);
  query += ` LIMIT ${p.limit} OFFSET ${p.offset}`;

  const [rows] = await db.pool.execute(query, params);
  return rows;
}

/**
 * Consulta la bitácora histórica del sistema.
 * Excluye artefactos de pruebas internas para no contaminar la auditoría visible.
 *
 * @param {Object} filters
 * @returns {Promise<Array>}
 */
async function getAuditoria(filters = {}) {
  let query = `SELECT
                 rh.*,
                 u.nombre AS usuario_nombre,
                 u.email AS usuario_email,
                 u.rol AS usuario_rol
               FROM reporte_historico rh
               LEFT JOIN usuario u ON u.id = rh.usuario_id`;
  const params = [];
  const conditions = [
    `(
      COALESCE(rh.descripcion, '') NOT REGEXP 'QA_ROLE_|Cliente QA |Producto QA |Almacen QA |IVA QA |DOCQA|cliente\\.qa\\.|qa\\.(reg|user)\\.'
      AND COALESCE(rh.tipo_reporte, '') NOT REGEXP 'QA_ROLE_|Cliente QA |Producto QA |Almacen QA |IVA QA |DOCQA|cliente\\.qa\\.|qa\\.(reg|user)\\.'
      AND COALESCE(rh.entidad, '') NOT REGEXP 'QA_ROLE_|Cliente QA |Producto QA |Almacen QA |IVA QA |DOCQA|cliente\\.qa\\.|qa\\.(reg|user)\\.'
      AND COALESCE(rh.contenido_json, '') NOT REGEXP 'QA_ROLE_|Cliente QA |Producto QA |Almacen QA |IVA QA |DOCQA|cliente\\.qa\\.|qa\\.(reg|user)\\.'
    )`,
  ];

  if (filters.usuario_id) {
    conditions.push('rh.usuario_id = ?');
    params.push(filters.usuario_id);
  }

  if (filters.entidad) {
    conditions.push('(rh.tipo_reporte = ? OR rh.entidad = ?)');
    params.push(filters.entidad);
    params.push(filters.entidad);
  }

  if (filters.accion) {
    conditions.push('(rh.descripcion LIKE ? OR rh.accion LIKE ?)');
    params.push(`%${filters.accion}%`);
    params.push(`%${filters.accion}%`);
  }

  if (conditions.length > 0) {
    query += ' WHERE ' + conditions.join(' AND ');
  }

  query += ' ORDER BY rh.fecha_generado DESC, rh.id DESC';

  const p = pagination(filters);
  query += ` LIMIT ${p.limit} OFFSET ${p.offset}`;

  const [rows] = await db.pool.execute(query, params);
  return rows;
}

/**
 * Resume ventas agrupadas por cliente.
 *
 * @param {Object} filters
 * @returns {Promise<Array>}
 */
async function getVentasPorCliente(filters = {}) {
  let query = `SELECT cliente_id, cliente_nombre,
                      COUNT(*) AS total_facturas,
                      SUM(total) AS total_ventas,
                      AVG(total) AS ticket_promedio
               FROM vw_sales_summary`;
  const params = [];
  const conditions = [];

  if (filters.desde) {
    conditions.push('DATE(fecha_venta) >= ?');
    params.push(filters.desde);
  }

  if (filters.hasta) {
    conditions.push('DATE(fecha_venta) <= ?');
    params.push(filters.hasta);
  }

  if (conditions.length > 0) {
    query += ' WHERE ' + conditions.join(' AND ');
  }

  query += ' GROUP BY cliente_id, cliente_nombre ORDER BY total_ventas DESC';

  const p = pagination(filters);
  query += ` LIMIT ${p.limit} OFFSET ${p.offset}`;

  const [rows] = await db.pool.execute(query, params);
  return rows;
}

async function getVentasPorVendedor(filters = {}) {
  let query = `SELECT vendedor_id, vendedor_nombre,
                      COUNT(*) AS total_facturas,
                      SUM(total) AS total_ventas,
                      AVG(total) AS ticket_promedio
               FROM vw_sales_summary`;
  const params = [];
  const conditions = [];

  if (filters.desde) {
    conditions.push('DATE(fecha_venta) >= ?');
    params.push(filters.desde);
  }

  if (filters.hasta) {
    conditions.push('DATE(fecha_venta) <= ?');
    params.push(filters.hasta);
  }

  if (conditions.length > 0) {
    query += ' WHERE ' + conditions.join(' AND ');
  }

  query += ' GROUP BY vendedor_id, vendedor_nombre ORDER BY total_ventas DESC';

  const p = pagination(filters);
  query += ` LIMIT ${p.limit} OFFSET ${p.offset}`;

  const [rows] = await db.pool.execute(query, params);
  return rows;
}

/**
 * Obtiene el resumen de ventas del día actual.
 *
 * @returns {Promise<Object>}
 */
async function getVentasDiarias() {
  const [rows] = await db.pool.execute(
    `SELECT DATE(fecha_venta) AS fecha,
            COUNT(*) AS total_facturas,
            SUM(total) AS total_ventas,
            SUM(impuestos) AS total_impuestos
     FROM vw_sales_summary
     WHERE DATE(fecha_venta) = CURDATE()
     GROUP BY DATE(fecha_venta)`
  );

  return rows[0] || {
    fecha: null,
    total_facturas: 0,
    total_ventas: 0,
    total_impuestos: 0,
  };
}

async function getVentasRango(filters = {}) {
  const desde = filters.desde || '1970-01-01';
  const hasta = filters.hasta || '2999-12-31';

  const [rows] = await db.pool.execute(
    `SELECT DATE(fecha_venta) AS fecha,
            COUNT(*) AS total_facturas,
            SUM(total) AS total_ventas,
            SUM(impuestos) AS total_impuestos
     FROM vw_sales_summary
     WHERE DATE(fecha_venta) BETWEEN ? AND ?
     GROUP BY DATE(fecha_venta)
     ORDER BY fecha ASC`,
    [desde, hasta]
  );

  return rows;
}

/**
 * Lista productos con stock igual o inferior al mínimo configurado.
 *
 * @returns {Promise<Array>}
 */
async function getInventarioStockBajo() {
  const [rows] = await db.pool.execute(
    `SELECT *
     FROM vw_products_stock
     WHERE stock_actual <= stock_minimo
     ORDER BY (stock_minimo - stock_actual) DESC`
  );
  return rows;
}

/**
 * Valora el inventario actual por almacén y a nivel global.
 *
 * @returns {Promise<Object>}
 */
async function getInventarioValoracion() {
  const [rows] = await db.pool.execute(
    `SELECT almacen_id, almacen_nombre,
            SUM(stock_actual * precio_venta) AS valor_total_inventario,
            SUM(stock_actual) AS unidades_totales
     FROM vw_products_stock
     GROUP BY almacen_id, almacen_nombre
     ORDER BY valor_total_inventario DESC`
  );

  const [totals] = await db.pool.execute(
    'SELECT SUM(stock_actual * precio_venta) AS valor_global FROM vw_products_stock'
  );

  return {
    por_almacen: rows,
    valor_global: totals[0]?.valor_global || 0,
  };
}

async function getClientesTop(filters = {}) {
  const limit = Math.min(toPositiveInt(filters.limit, 10), 100);
  const [rows] = await db.pool.execute(
    `SELECT *
     FROM vw_clients_summary
     ORDER BY total_gastado DESC
     LIMIT ${limit}`
  );
  return rows;
}

async function getClientesCartera(filters = {}) {
  let query = `SELECT cliente_id, cliente_nombre, cliente_documento AS documento,
                      COUNT(*) AS facturas_pendientes,
                      SUM(saldo_pendiente) AS saldo_total,
                      MAX(DATEDIFF(CURDATE(), fecha_venta)) AS max_dias_mora
               FROM vw_sales_summary WHERE saldo_pendiente > 0`;
  const params = [];
  const conditions = [];

  if (filters.dias_min) {
    conditions.push('dias_antiguedad >= ?');
    params.push(filters.dias_min);
  }

  if (conditions.length > 0) {
    query += ' WHERE ' + conditions.join(' AND ');
  }

  query += ' GROUP BY cliente_id, cliente_nombre, cliente_documento ORDER BY saldo_total DESC';

  const p = pagination(filters);
  query += ` LIMIT ${p.limit} OFFSET ${p.offset}`;

  const [rows] = await db.pool.execute(query, params);
  return rows;
}

/**
 * Resume métricas ejecutivas base para el tablero principal.
 *
 * @returns {Promise<Object>}
 */
async function getDashboardTotales() {
  const [sales] = await db.pool.execute(
    `SELECT COUNT(*) AS total_facturas,
            SUM(total) AS total_ventas,
            SUM(total_pagado) AS total_pagado,
            SUM(saldo_pendiente) AS total_pendiente
     FROM vw_sales_summary
     WHERE DATE(fecha_venta) >= DATE_SUB(CURDATE(), INTERVAL 30 DAY)`
  );

  const [clients] = await db.pool.execute(
    'SELECT (SELECT COUNT(*) FROM cliente WHERE activo = 1) AS total_clientes, (SELECT COUNT(*) FROM cliente WHERE activo = 0) AS total_inactivos'
  );

  const [products] = await db.pool.execute(
    'SELECT COUNT(*) AS total_productos FROM producto WHERE activo = 1'
  );

  // La valorización del tablero usa la misma fuente de verdad del resumen de inventario.
  const [stock] = await db.pool.execute(
    `SELECT COALESCE(SUM(ps.cantidad * p.precio_compra), 0) AS valor_inventario
     FROM producto_stock ps
     JOIN producto p ON p.id = ps.producto_id
     WHERE p.activo = 1`
  );

  const [kpi] = await db.pool.execute(
    'SELECT * FROM vw_kpi_finanzas_mensuales ORDER BY mes DESC LIMIT 1'
  );

  return {
    ventas_30_dias: sales[0] || {},
    clientes: clients[0] || {},
    productos: products[0] || {},
    inventario: stock[0] || {},
    ultimo_kpi_mensual: kpi[0] || null,
  };
}

/**
 * Construye el dashboard analítico completo para un periodo dado.
 * Incluye ventas, recaudo, cartera, impuestos, productos, clientes y tendencia.
 *
 * @param {Object} filters
 * @returns {Promise<Object>}
 */
async function getDashboardReport(filters = {}) {
  const periodo = buildDashboardPeriodo(filters);
  const params = [periodo.desde, periodo.hasta];

  const [summaryRows] = await db.pool.execute(
    `SELECT
       COUNT(*) AS total_facturas,
       COALESCE(SUM(f.total), 0) AS total_facturado,
       COALESCE(SUM(CASE WHEN f.estado = 'PAGADA' THEN f.total ELSE 0 END), 0) AS total_pagado_facturas,
       COALESCE(SUM(CASE WHEN f.estado IN ('BORRADOR', 'EMITIDA', 'CONFIRMADA') THEN f.total ELSE 0 END), 0) AS total_pendiente_facturas
     FROM factura f
     WHERE f.estado <> 'ANULADA'
       AND DATE(f.fecha_emision) BETWEEN ? AND ?`,
    params
  );

  const [creditRows] = await db.pool.execute(
    `SELECT
       COUNT(*) AS total_notas_credito,
       COALESCE(SUM(nc.total), 0) AS valor_notas_credito
     FROM nota_credito nc
     WHERE nc.estado = 'ACTIVA'
       AND DATE(nc.fecha) BETWEEN ? AND ?`,
    params
  );

  const [paymentsRows] = await db.pool.execute(
    `SELECT COALESCE(SUM(p.monto), 0) AS recaudacion_real
     FROM pago p
     WHERE p.estado = 'ACTIVO'
       AND DATE(p.created_at) BETWEEN ? AND ?`,
    params
  );

  const [receivablesRows] = await db.pool.execute(
    `SELECT
       COALESCE(SUM(GREATEST(
         f.total
         - COALESCE((SELECT SUM(p.monto) FROM pago p WHERE p.factura_id = f.id AND p.estado = 'ACTIVO'), 0)
         - COALESCE((SELECT SUM(nc.total) FROM nota_credito nc WHERE nc.factura_id = f.id AND nc.estado = 'ACTIVA'), 0),
         0
       )), 0) AS cuentas_por_cobrar
     FROM factura f
     WHERE f.estado IN ('BORRADOR', 'EMITIDA', 'CONFIRMADA')
       AND DATE(f.fecha_emision) BETWEEN ? AND ?`,
    params
  );

  const [taxRows] = await db.pool.execute(
    `SELECT
       ROUND(df.impuesto_porcentaje, 2) AS tarifa,
       COALESCE(SUM(df.cantidad * df.precio_unitario), 0) AS base_gravable,
       COALESCE(SUM(df.cantidad * df.precio_unitario * (df.impuesto_porcentaje / 100)), 0) AS iva_generado
     FROM detalle_factura df
     JOIN factura f ON f.id = df.factura_id
     WHERE f.estado <> 'ANULADA'
       AND DATE(f.fecha_emision) BETWEEN ? AND ?
     GROUP BY ROUND(df.impuesto_porcentaje, 2)
     ORDER BY tarifa DESC`,
    params
  );

  const [paymentMethodsRows] = await db.pool.execute(
    `SELECT
       p.metodo_pago,
       COUNT(*) AS total_transacciones,
       COALESCE(SUM(p.monto), 0) AS monto
     FROM pago p
     WHERE p.estado = 'ACTIVO'
       AND DATE(p.created_at) BETWEEN ? AND ?
     GROUP BY p.metodo_pago
     ORDER BY monto DESC, p.metodo_pago ASC`,
    params
  );

  const [topProductsRows] = await db.pool.execute(
    `SELECT
       p.id AS producto_id,
       p.nombre AS producto_nombre,
       COALESCE(p.categoria, 'Sin categoria') AS categoria,
       SUM(df.cantidad) AS cantidad_vendida,
       COALESCE(SUM(df.total_linea), 0) AS total_vendido
     FROM detalle_factura df
     JOIN factura f ON f.id = df.factura_id
     JOIN producto p ON p.id = df.producto_id
     WHERE f.estado <> 'ANULADA'
       AND DATE(f.fecha_emision) BETWEEN ? AND ?
     GROUP BY p.id, p.nombre, p.categoria
     ORDER BY cantidad_vendida DESC, total_vendido DESC, p.nombre ASC
     LIMIT 5`,
    params
  );

  const [categoryRows] = await db.pool.execute(
    `SELECT
       COALESCE(p.categoria, 'Sin categoria') AS categoria,
       COALESCE(SUM(df.total_linea), 0) AS total_vendido,
       COALESCE(SUM(df.cantidad), 0) AS unidades_vendidas
     FROM detalle_factura df
     JOIN factura f ON f.id = df.factura_id
     JOIN producto p ON p.id = df.producto_id
     WHERE f.estado <> 'ANULADA'
       AND DATE(f.fecha_emision) BETWEEN ? AND ?
     GROUP BY COALESCE(p.categoria, 'Sin categoria')
     ORDER BY total_vendido DESC, categoria ASC`,
    params
  );

  const [vipClientsRows] = await db.pool.execute(
    `SELECT
       c.id AS cliente_id,
       c.nombre AS cliente_nombre,
       COUNT(*) AS facturas,
       COALESCE(SUM(f.total), 0) AS total_facturado
     FROM factura f
     JOIN cliente c ON c.id = f.cliente_id
     WHERE f.estado <> 'ANULADA'
       AND DATE(f.fecha_emision) BETWEEN ? AND ?
     GROUP BY c.id, c.nombre
     ORDER BY total_facturado DESC, facturas DESC, c.nombre ASC
     LIMIT 5`,
    params
  );

  const trendEnd = periodo.hasta;
  const trendStart = shiftDateString(trendEnd, -29);
  const [trendRows] = await db.pool.execute(
    `SELECT
       fecha,
       SUM(venta_bruta) AS venta_bruta,
       SUM(valor_notas_credito) AS valor_notas_credito
     FROM (
       SELECT DATE(f.fecha_emision) AS fecha, SUM(f.total) AS venta_bruta, 0 AS valor_notas_credito
       FROM factura f
       WHERE f.estado <> 'ANULADA'
         AND DATE(f.fecha_emision) BETWEEN ? AND ?
       GROUP BY DATE(f.fecha_emision)

       UNION ALL

       SELECT DATE(nc.fecha) AS fecha, 0 AS venta_bruta, SUM(nc.total) AS valor_notas_credito
       FROM nota_credito nc
       WHERE nc.estado = 'ACTIVA'
         AND DATE(nc.fecha) BETWEEN ? AND ?
       GROUP BY DATE(nc.fecha)
     ) movimientos
     GROUP BY fecha
     ORDER BY fecha ASC`,
    [trendStart, trendEnd, trendStart, trendEnd]
  );

  const previousRangeDays = diffDaysInclusive(periodo.desde, periodo.hasta);
  const previousHasta = shiftDateString(periodo.desde, -1);
  const previousDesde = shiftDateString(previousHasta, -(previousRangeDays - 1));

  const [previousSummaryRows] = await db.pool.execute(
    `SELECT
       COALESCE(SUM(f.total), 0) AS total_facturado,
       COALESCE((
         SELECT SUM(nc.total)
         FROM nota_credito nc
         WHERE nc.estado = 'ACTIVA'
           AND DATE(nc.fecha) BETWEEN ? AND ?
       ), 0) AS valor_notas_credito
     FROM factura f
     WHERE f.estado <> 'ANULADA'
       AND DATE(f.fecha_emision) BETWEEN ? AND ?`,
    [previousDesde, previousHasta, previousDesde, previousHasta]
  );

  const summary = summaryRows[0] || {};
  const credit = creditRows[0] || {};
  const payments = paymentsRows[0] || {};
  const receivables = receivablesRows[0] || {};

  const ventasNetas = Number(summary.total_facturado || 0) - Number(credit.valor_notas_credito || 0);
  const ventasNetasPrevias = Number(previousSummaryRows[0]?.total_facturado || 0) - Number(previousSummaryRows[0]?.valor_notas_credito || 0);
  const tendenciaVentas = ventasNetasPrevias === 0
    ? (ventasNetas > 0 ? 100 : 0)
    : (((ventasNetas - ventasNetasPrevias) / ventasNetasPrevias) * 100);

  const trendMap = new Map(
    trendRows.map((row) => [
      toDateString(row.fecha),
      {
        venta_bruta: Number(row.venta_bruta || 0),
        valor_notas_credito: Number(row.valor_notas_credito || 0),
      },
    ])
  );

  const serieTemporal = buildDateSeries(trendStart, trendEnd).map((fecha) => {
    const current = trendMap.get(fecha) || { venta_bruta: 0, valor_notas_credito: 0 };
    return {
      fecha,
      venta_bruta: current.venta_bruta,
      valor_notas_credito: current.valor_notas_credito,
      ventas_netas: current.venta_bruta - current.valor_notas_credito,
    };
  });

  const impuestos = taxRows.map((row) => ({
    tarifa: Number(row.tarifa || 0),
    base_gravable: Number(row.base_gravable || 0),
    iva_generado: Number(row.iva_generado || 0),
  }));

  return {
    periodo: {
      ...periodo,
      comparativo_desde: previousDesde,
      comparativo_hasta: previousHasta,
    },
    resumen: {
      total_facturas: Number(summary.total_facturas || 0),
      total_notas_credito: Number(credit.total_notas_credito || 0),
      ventas_brutas: Number(summary.total_facturado || 0),
      valor_notas_credito: Number(credit.valor_notas_credito || 0),
      ventas_netas: ventasNetas,
      ventas_netas_periodo_anterior: ventasNetasPrevias,
      tendencia_ventas_pct: Number(tendenciaVentas.toFixed(2)),
      recaudacion_real: Number(payments.recaudacion_real || 0),
      cuentas_por_cobrar: Number(receivables.cuentas_por_cobrar || 0),
      impuestos_recaudados: impuestos.reduce((acc, item) => acc + item.iva_generado, 0),
      total_pagado_facturas: Number(summary.total_pagado_facturas || 0),
      total_pendiente_facturas: Number(summary.total_pendiente_facturas || 0),
    },
    impuestos,
    metodos_pago: paymentMethodsRows.map((row) => ({
      metodo_pago: row.metodo_pago,
      total_transacciones: Number(row.total_transacciones || 0),
      monto: Number(row.monto || 0),
    })),
    top_productos: topProductsRows.map((row) => ({
      producto_id: row.producto_id,
      producto_nombre: row.producto_nombre,
      categoria: row.categoria,
      cantidad_vendida: Number(row.cantidad_vendida || 0),
      total_vendido: Number(row.total_vendido || 0),
    })),
    categorias: categoryRows.map((row) => ({
      categoria: row.categoria,
      total_vendido: Number(row.total_vendido || 0),
      unidades_vendidas: Number(row.unidades_vendidas || 0),
    })),
    top_clientes_vip: vipClientsRows.map((row) => ({
      cliente_id: row.cliente_id,
      cliente_nombre: row.cliente_nombre,
      facturas: Number(row.facturas || 0),
      total_facturado: Number(row.total_facturado || 0),
    })),
    serie_temporal: serieTemporal,
    meta: {
      has_data: ventasNetas > 0 || Number(payments.recaudacion_real || 0) > 0 || Number(summary.total_facturas || 0) > 0,
      generated_at: new Date().toISOString(),
    },
  };
}


async function getResumenVentas() {
  const [rows] = await db.pool.execute('SELECT * FROM vw_sales_summary');
  return rows;
}

async function getProductosAgotandose() {
  const [rows] = await db.pool.execute('SELECT * FROM vw_productos_agotandose');
  return rows;
}

async function getRankingProductos() {
  const [rows] = await db.pool.execute('SELECT * FROM vw_top_products LIMIT 5');
  return rows;
}

/**
 * Consolida la información financiera y operativa necesaria para cierre de periodo.
 *
 * @param {Object} filters
 * @param {number|string} userId
 * @returns {Promise<Object>}
 */
async function getCierreConsolidado(filters = {}, userId = null) {
  const periodo = buildPeriodo(filters);
  const params = [periodo.desde, periodo.hasta];

  const [ventasRows] = await db.pool.execute(
    `SELECT
       COUNT(*) AS facturas_emitidas,
       COALESCE(SUM(f.total), 0) AS venta_bruta
     FROM factura f
     WHERE f.estado <> 'ANULADA'
       AND DATE(f.fecha_emision) BETWEEN ? AND ?`,
    params
  );

  const [notasRows] = await db.pool.execute(
    `SELECT
       COUNT(*) AS notas_emitidas,
       COALESCE(SUM(nc.total), 0) AS devoluciones
     FROM nota_credito nc
     WHERE nc.estado = 'ACTIVA'
       AND DATE(nc.fecha) BETWEEN ? AND ?`,
    params
  );

  const [recaudoRows] = await db.pool.execute(
    `SELECT
       p.metodo_pago,
       COUNT(*) AS total_movimientos,
       COALESCE(SUM(p.monto), 0) AS total_recaudado
     FROM pago p
     WHERE p.estado = 'ACTIVO'
       AND DATE(p.created_at) BETWEEN ? AND ?
     GROUP BY p.metodo_pago
     ORDER BY total_recaudado DESC, p.metodo_pago ASC`,
    params
  );

  const [impuestosVentaRows] = await db.pool.execute(
    `SELECT
       ROUND(df.impuesto_porcentaje, 2) AS tarifa,
       COALESCE(SUM(df.total_linea), 0) AS base_gravable,
       COALESCE(SUM(df.total_linea * (df.impuesto_porcentaje / 100)), 0) AS impuesto_generado
     FROM detalle_factura df
     JOIN factura f ON f.id = df.factura_id
     WHERE f.estado <> 'ANULADA'
       AND DATE(f.fecha_emision) BETWEEN ? AND ?
     GROUP BY ROUND(df.impuesto_porcentaje, 2)
     ORDER BY tarifa DESC`,
    params
  );

  const [impuestosNotaRows] = await db.pool.execute(
    `SELECT
       ROUND(dnc.impuesto_porcentaje, 2) AS tarifa,
       COALESCE(SUM(dnc.total_linea), 0) AS base_devuelta,
       COALESCE(SUM(dnc.total_linea * (dnc.impuesto_porcentaje / 100)), 0) AS impuesto_devuelto
     FROM detalle_nota_credito dnc
     JOIN nota_credito nc ON nc.id = dnc.nota_credito_id
     WHERE nc.estado = 'ACTIVA'
       AND DATE(nc.fecha) BETWEEN ? AND ?
     GROUP BY ROUND(dnc.impuesto_porcentaje, 2)
     ORDER BY tarifa DESC`,
    params
  );

  const [carteraRows] = await db.pool.execute(
    `SELECT COALESCE(SUM(GREATEST(
       f.total
       - COALESCE((SELECT SUM(p.monto) FROM pago p WHERE p.factura_id = f.id AND p.estado = 'ACTIVO'), 0)
       - COALESCE((SELECT SUM(nc.total) FROM nota_credito nc WHERE nc.factura_id = f.id AND nc.estado = 'ACTIVA'), 0),
       0
     )), 0) AS cartera_pendiente
     FROM factura f
     WHERE f.estado <> 'ANULADA'
       AND DATE(f.fecha_emision) BETWEEN ? AND ?`,
    params
  );

  const [costosVentasRows] = await db.pool.execute(
    `SELECT
       COALESCE(SUM(df.cantidad * COALESCE(p.precio_compra, 0)), 0) AS total_costos_vendidos
     FROM detalle_factura df
     JOIN factura f ON f.id = df.factura_id
     JOIN producto p ON p.id = df.producto_id
     WHERE f.estado <> 'ANULADA'
       AND DATE(f.fecha_emision) BETWEEN ? AND ?`,
    params
  );

  const [costosDevueltosRows] = await db.pool.execute(
    `SELECT
       COALESCE(SUM(dnc.cantidad * COALESCE(p.precio_compra, 0)), 0) AS total_costos_devueltos
     FROM detalle_nota_credito dnc
     JOIN nota_credito nc ON nc.id = dnc.nota_credito_id
     JOIN producto p ON p.id = dnc.producto_id
     WHERE nc.estado = 'ACTIVA'
       AND DATE(nc.fecha) BETWEEN ? AND ?`,
    params
  );

  const [topProductosRows] = await db.pool.execute(
    `SELECT *
     FROM (
       SELECT
         sold.producto_id,
         sold.producto_nombre,
         sold.categoria,
         GREATEST(sold.cantidad_vendida - COALESCE(dev.cantidad_devuelta, 0), 0) AS cantidad_neta,
         ROUND(sold.ingreso_bruto - COALESCE(dev.valor_devuelto, 0), 2) AS venta_neta,
         ROUND(
           (sold.ingreso_bruto - COALESCE(dev.valor_devuelto, 0))
           - (GREATEST(sold.cantidad_vendida - COALESCE(dev.cantidad_devuelta, 0), 0) * sold.costo_unitario),
           2
         ) AS rentabilidad
       FROM (
         SELECT
           df.producto_id,
           p.nombre AS producto_nombre,
           COALESCE(p.categoria, 'Sin categoria') AS categoria,
           COALESCE(p.precio_compra, 0) AS costo_unitario,
           SUM(df.cantidad) AS cantidad_vendida,
           SUM(df.total_linea) AS ingreso_bruto
         FROM detalle_factura df
         JOIN factura f ON f.id = df.factura_id
         JOIN producto p ON p.id = df.producto_id
         WHERE f.estado <> 'ANULADA'
           AND DATE(f.fecha_emision) BETWEEN ? AND ?
         GROUP BY df.producto_id, p.nombre, p.categoria, p.precio_compra
       ) sold
       LEFT JOIN (
         SELECT
           dnc.producto_id,
           SUM(dnc.cantidad) AS cantidad_devuelta,
           SUM(dnc.total_linea) AS valor_devuelto
         FROM detalle_nota_credito dnc
         JOIN nota_credito nc ON nc.id = dnc.nota_credito_id
         WHERE nc.estado = 'ACTIVA'
           AND DATE(nc.fecha) BETWEEN ? AND ?
         GROUP BY dnc.producto_id
       ) dev ON dev.producto_id = sold.producto_id
     ) resumen
     WHERE cantidad_neta > 0 OR venta_neta > 0
     ORDER BY cantidad_neta DESC, rentabilidad DESC, producto_nombre ASC
     LIMIT 5`,
    [...params, ...params]
  );

  const [topClientesRows] = await db.pool.execute(
    `SELECT *
     FROM (
       SELECT
         ventas.cliente_id,
         ventas.cliente_nombre,
         ventas.total_facturas,
         ROUND(ventas.venta_bruta - COALESCE(notas.total_devuelto, 0), 2) AS venta_neta,
         ROUND((ventas.venta_bruta - COALESCE(notas.total_devuelto, 0)) / NULLIF(ventas.total_facturas, 0), 2) AS ticket_promedio
       FROM (
         SELECT
           c.id AS cliente_id,
           c.nombre AS cliente_nombre,
           COUNT(*) AS total_facturas,
           SUM(f.total) AS venta_bruta
         FROM factura f
         JOIN cliente c ON c.id = f.cliente_id
         WHERE f.estado <> 'ANULADA'
           AND DATE(f.fecha_emision) BETWEEN ? AND ?
         GROUP BY c.id, c.nombre
       ) ventas
       LEFT JOIN (
         SELECT
           f.cliente_id,
           SUM(nc.total) AS total_devuelto
         FROM nota_credito nc
         JOIN factura f ON f.id = nc.factura_id
         WHERE nc.estado = 'ACTIVA'
           AND DATE(nc.fecha) BETWEEN ? AND ?
         GROUP BY f.cliente_id
       ) notas ON notas.cliente_id = ventas.cliente_id
     ) ranking
     WHERE venta_neta > 0
     ORDER BY venta_neta DESC, total_facturas DESC, cliente_nombre ASC
     LIMIT 5`,
    [...params, ...params]
  );

  const [tendenciaVentasRows] = await db.pool.execute(
    `SELECT
       fecha,
       SUM(venta_bruta) AS venta_bruta,
       SUM(devoluciones) AS devoluciones
     FROM (
       SELECT DATE(f.fecha_emision) AS fecha, SUM(f.total) AS venta_bruta, 0 AS devoluciones
       FROM factura f
       WHERE f.estado <> 'ANULADA'
         AND DATE(f.fecha_emision) BETWEEN ? AND ?
       GROUP BY DATE(f.fecha_emision)

       UNION ALL

       SELECT DATE(nc.fecha) AS fecha, 0 AS venta_bruta, SUM(nc.total) AS devoluciones
       FROM nota_credito nc
       WHERE nc.estado = 'ACTIVA'
         AND DATE(nc.fecha) BETWEEN ? AND ?
       GROUP BY DATE(nc.fecha)
     ) movimientos
     GROUP BY fecha
     ORDER BY fecha ASC`,
    [...params, ...params]
  );

  const [stockBajoRows] = await db.pool.execute(
    `SELECT
       p.id AS producto_id,
       p.nombre AS producto_nombre,
       COALESCE(p.categoria, 'Sin categoria') AS categoria,
       ps.almacen_id,
       a.nombre AS almacen_nombre,
       ps.cantidad AS stock_actual,
       p.stock_minimo,
       (p.stock_minimo - ps.cantidad) AS deficit
     FROM producto_stock ps
     JOIN producto p ON p.id = ps.producto_id
     JOIN almacen a ON a.id = ps.almacen_id
     WHERE p.activo = 1
       AND ps.cantidad <= p.stock_minimo
     ORDER BY deficit DESC, ps.cantidad ASC, p.nombre ASC
     LIMIT 10`
  );

  let cierreCaja = {
    tiene_sesion_abierta: false,
    sesion_id: null,
    cajero: null,
    fecha_apertura: null,
    monto_apertura: 0,
    efectivo_recibido: 0,
    recaudo_total: 0,
    recaudo_no_efectivo: 0,
    total_esperado_en_caja: 0,
    facturas_sesion: 0,
    ventas_sesion: 0,
  };

  if (userId) {
    const [sesionRows] = await db.pool.execute(
      `SELECT sc.id, sc.usuario_id, sc.monto_apertura, sc.fecha_apertura, u.nombre AS cajero
       FROM sesion_caja sc
       JOIN usuario u ON u.id = sc.usuario_id
       WHERE sc.usuario_id = ? AND sc.estado = 'ABIERTA'
       ORDER BY sc.id DESC
       LIMIT 1`,
      [userId]
    );

    const sesion = sesionRows[0];

    if (sesion) {
      const [movimientosCajaRows] = await db.pool.execute(
        `SELECT
           COALESCE(SUM(CASE WHEN p.metodo_pago = 'EFECTIVO' THEN p.monto ELSE 0 END), 0) AS efectivo_recibido,
           COALESCE(SUM(CASE WHEN p.metodo_pago <> 'EFECTIVO' THEN p.monto ELSE 0 END), 0) AS recaudo_no_efectivo,
           COALESCE(SUM(p.monto), 0) AS recaudo_total
         FROM pago p
         WHERE p.estado = 'ACTIVO'
           AND p.usuario_id = ?
           AND p.created_at >= ?`,
        [userId, sesion.fecha_apertura]
      );

      const [ventasSesionRows] = await db.pool.execute(
        `SELECT
           COUNT(*) AS facturas_sesion,
           COALESCE(SUM(total), 0) AS ventas_sesion
         FROM factura
         WHERE sesion_caja_id = ?
           AND estado <> 'ANULADA'`,
        [sesion.id]
      );

      const movimientosCaja = movimientosCajaRows[0] || {};
      cierreCaja = {
        tiene_sesion_abierta: true,
        sesion_id: sesion.id,
        cajero: sesion.cajero,
        fecha_apertura: sesion.fecha_apertura,
        monto_apertura: Number(sesion.monto_apertura || 0),
        efectivo_recibido: Number(movimientosCaja.efectivo_recibido || 0),
        recaudo_total: Number(movimientosCaja.recaudo_total || 0),
        recaudo_no_efectivo: Number(movimientosCaja.recaudo_no_efectivo || 0),
        total_esperado_en_caja: Number(sesion.monto_apertura || 0) + Number(movimientosCaja.efectivo_recibido || 0),
        facturas_sesion: Number(ventasSesionRows[0]?.facturas_sesion || 0),
        ventas_sesion: Number(ventasSesionRows[0]?.ventas_sesion || 0),
      };
    }
  }

  const impuestosMap = new Map();
  for (const row of impuestosVentaRows) {
    impuestosMap.set(String(row.tarifa), {
      tarifa: Number(row.tarifa || 0),
      base_gravable: Number(row.base_gravable || 0),
      impuesto_generado: Number(row.impuesto_generado || 0),
      impuesto_devuelto: 0,
      impuesto_neto: Number(row.impuesto_generado || 0),
    });
  }
  for (const row of impuestosNotaRows) {
    const key = String(row.tarifa);
    const current = impuestosMap.get(key) || {
      tarifa: Number(row.tarifa || 0),
      base_gravable: 0,
      impuesto_generado: 0,
      impuesto_devuelto: 0,
      impuesto_neto: 0,
    };
    current.impuesto_devuelto = Number(row.impuesto_devuelto || 0);
    current.impuesto_neto = Number(current.impuesto_generado || 0) - current.impuesto_devuelto;
    impuestosMap.set(key, current);
  }

  const ventaBruta = Number(ventasRows[0]?.venta_bruta || 0);
  const devoluciones = Number(notasRows[0]?.devoluciones || 0);
  const ventaNeta = ventaBruta - devoluciones;
  const totalCostos = Number(costosVentasRows[0]?.total_costos_vendidos || 0) - Number(costosDevueltosRows[0]?.total_costos_devueltos || 0);
  const margenUtilidad = ventaNeta - totalCostos;

  const tendenciaMap = new Map(
    tendenciaVentasRows.map((row) => [
      toDateString(row.fecha),
      {
        fecha: toDateString(row.fecha),
        venta_bruta: Number(row.venta_bruta || 0),
        devoluciones: Number(row.devoluciones || 0),
      },
    ])
  );

  const tendencia = buildDateSeries(periodo.desde, periodo.hasta).map((fecha) => {
    const current = tendenciaMap.get(fecha) || { venta_bruta: 0, devoluciones: 0 };
    return {
      fecha,
      venta_bruta: current.venta_bruta,
      devoluciones: current.devoluciones,
      venta_neta: current.venta_bruta - current.devoluciones,
    };
  });

  return {
    periodo,
    resumen: {
      facturas_emitidas: Number(ventasRows[0]?.facturas_emitidas || 0),
      notas_emitidas: Number(notasRows[0]?.notas_emitidas || 0),
      venta_bruta: ventaBruta,
      devoluciones,
      venta_neta: ventaNeta,
      total_costos: totalCostos,
      margen_utilidad: margenUtilidad,
      cartera_pendiente: Number(carteraRows[0]?.cartera_pendiente || 0),
      recaudacion_total: recaudoRows.reduce((acc, row) => acc + Number(row.total_recaudado || 0), 0),
      impuestos_neto: Array.from(impuestosMap.values()).reduce((acc, row) => acc + Number(row.impuesto_neto || 0), 0),
    },
    recaudacion_por_metodo: recaudoRows.map((row) => ({
      metodo_pago: row.metodo_pago,
      total_movimientos: Number(row.total_movimientos || 0),
      total_recaudado: Number(row.total_recaudado || 0),
    })),
    impuestos_a_pagar: Array.from(impuestosMap.values()).sort((a, b) => b.tarifa - a.tarifa),
    top_productos: topProductosRows.map((row) => ({
      producto_id: row.producto_id,
      producto_nombre: row.producto_nombre,
      categoria: row.categoria,
      cantidad_neta: Number(row.cantidad_neta || 0),
      venta_neta: Number(row.venta_neta || 0),
      rentabilidad: Number(row.rentabilidad || 0),
    })),
    top_clientes: topClientesRows.map((row) => ({
      cliente_id: row.cliente_id,
      cliente_nombre: row.cliente_nombre,
      total_facturas: Number(row.total_facturas || 0),
      venta_neta: Number(row.venta_neta || 0),
      ticket_promedio: Number(row.ticket_promedio || 0),
    })),
    tendencia_ventas: tendencia,
    inventario_alertas: stockBajoRows.map((row) => ({
      ...row,
      stock_actual: Number(row.stock_actual || 0),
      stock_minimo: Number(row.stock_minimo || 0),
      deficit: Number(row.deficit || 0),
    })),
    cierre_caja: cierreCaja,
  };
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
