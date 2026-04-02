/**
 * @file inventario.repository.js
 * @description Repositorio de soporte para la integridad de inventarios.
 * Se apoya grandemente en transacciones SQL y Procedimientos Almacenados (SPs)
 * para evitar "Race Conditions" o condiciones de carrera al mover stock.
 */

const db = require("../../config/database");
const { UnprocessableEntityError, NotFoundError } = require("../../utils/AppError");

const ALLOWED_SORT_STOCK = ["id", "producto_id", "almacen_id", "cantidad", "updated_at"];
const ALLOWED_SORT_MOV = ["id", "producto_id", "almacen_id", "tipo", "cantidad", "created_at"];

/**
 * Normalizador seguro contra inyecciones vía campo de ordenamiento.
 */
function normalizeOrder(order) {
  const upper = String(order || "").toUpperCase();
  return upper === "DESC" ? "DESC" : "ASC";
}

/**
 * Invoca el SP de ajustes de stock, delegando la responsabilidad atómica
 * de no permitir saldos fantasmas directamente a la base de datos MySQL.
 * @param {Object} params - Contexto del ajuste.
 * @returns {Promise<Object>} Nuevo estado post-ejecución.
 */
async function callAjustarStock(params) {
  const connection = await db.getConnection();
  try {
    await connection.execute("CALL sp_ajustar_stock(?, ?, ?, ?, ?, ?, ?)", [
      params.producto_id,
      params.almacen_id,
      params.cantidad,
      params.tipo,
      params.tipo_movimiento || params.tipo || "AJUSTE",
      params.usuario_id || null,
      params.motivo || params.referencia || "Operación Manual",
    ]);

    const [stockRows] = await connection.execute(
      "SELECT cantidad AS stock_actual FROM producto_stock WHERE producto_id = ? AND almacen_id = ? LIMIT 1",
      [params.producto_id, params.almacen_id],
    );

    return {
      producto_id: params.producto_id,
      almacen_id: params.almacen_id,
      stock_actual: Number(stockRows[0]?.stock_actual || 0),
    };
  } finally {
    connection.release();
  }
}

/**
 * Engarza deductiva y aditiva el movimiento entre bodegas mediante
 * un procedimiento almacenado seguro, revirtiendo si el origen no basta.
 * @param {Object} params - Coordenadas y magnitud a mover.
 * @returns {Promise<Object>} Estado dual.
 */
async function callTrasladarStock(params) {
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();
    await connection.execute("CALL sp_trasladar_stock(?, ?, ?, ?, ?, ?)", [
      params.producto_id,
      params.almacen_origen_id,
      params.almacen_destino_id,
      params.cantidad,
      params.usuario_id,
      params.referencia || null,
    ]);

    const [stockRows] = await connection.execute(
      `SELECT almacen_id, cantidad
       FROM producto_stock
       WHERE producto_id = ? AND almacen_id IN (?, ?)`,
      [params.producto_id, params.almacen_origen_id, params.almacen_destino_id],
    );

    await connection.commit();
    const stockMap = new Map(stockRows.map((row) => [Number(row.almacen_id), Number(row.cantidad || 0)]));
    return {
      producto_id: params.producto_id,
      almacen_origen_id: params.almacen_origen_id,
      almacen_destino_id: params.almacen_destino_id,
      stock_origen: stockMap.get(Number(params.almacen_origen_id)) || 0,
      stock_destino: stockMap.get(Number(params.almacen_destino_id)) || 0,
    };
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

/**
 * Recupera el Dashboard rápido de Bodega (Valorizado global).
 */
async function getResumen() {
  const [rows] = await db.pool.execute(`
    SELECT 
      COALESCE(SUM(ps.cantidad * p.precio_compra), 0) AS total_valor,
      COALESCE(SUM(ps.cantidad), 0) AS unidades_totales,
      (SELECT COUNT(*) FROM producto WHERE activo = 1 AND stock_actual <= stock_minimo) AS alertas_stock
    FROM producto p
    LEFT JOIN producto_stock ps ON p.id = ps.producto_id
    WHERE p.activo = 1
  `);
  return rows[0];
}

/**
 * Genera la vista consolidada de unidades repartidas entre dependencias.
 */
async function findAllStock({ limit, offset, sort, order, almacen_id }) {
  const col = ALLOWED_SORT_STOCK.includes(sort) ? sort : "ps.id";
  const safeOrder = normalizeOrder(order);

  // Evitar inputs NaN al límite que detonen fallos SQL.
  const safeLimit = Math.max(1, parseInt(limit, 10) || 10);
  const safeOffset = Math.max(0, parseInt(offset, 10) || 0);

  let sql = `SELECT ps.*, p.nombre AS producto_nombre, p.sku AS producto_sku, 
                      p.precio AS producto_precio, p.precio_venta AS producto_precio_venta,
                      p.precio_compra AS producto_precio_compra,
                      p.stock_minimo AS producto_stock_minimo, a.nombre AS almacen_nombre
               FROM producto_stock ps
               JOIN producto p ON ps.producto_id = p.id
               JOIN almacen a ON ps.almacen_id = a.id
               WHERE p.activo = 1 AND a.activo = 1`;
  const params = [];

  if (almacen_id && almacen_id !== "all" && !isNaN(parseInt(almacen_id))) {
    sql += " AND ps.almacen_id = ?";
    params.push(parseInt(almacen_id, 10));
  }

  sql += ` ORDER BY ${col} ${safeOrder} LIMIT ${safeLimit} OFFSET ${safeOffset}`;

  const [rows] = await db.pool.execute(sql, params);
  return rows;
}

/** Total de relaciones P-A */
async function countStock(almacen_id) {
  let sql = `SELECT COUNT(*) AS total 
             FROM producto_stock ps 
             JOIN producto p ON ps.producto_id = p.id 
             JOIN almacen a ON ps.almacen_id = a.id
             WHERE p.activo = 1 AND a.activo = 1`;
  const params = [];

  if (almacen_id && almacen_id !== "all" && !isNaN(parseInt(almacen_id))) {
    sql += " AND ps.almacen_id = ?";
    params.push(parseInt(almacen_id, 10));
  }

  const [rows] = await db.pool.execute(sql, params);
  return rows[0].total;
}

/**
 * Detalla el diario de entradas/salidas crudas (Kardex manual + automático).
 */
async function findAllMovimientos({ limit, offset, sort, order }) {
  const col = ALLOWED_SORT_MOV.includes(sort) ? sort : "mi.id";
  const safeOrder = normalizeOrder(order);

  const safeLimit = Math.max(1, parseInt(limit, 10) || 10);
  const safeOffset = Math.max(0, parseInt(offset, 10) || 0);

  const [rows] = await db.pool.execute(
    `SELECT mi.*, p.nombre AS producto_nombre, a.nombre AS almacen_nombre, u.nombre AS usuario_nombre
     FROM movimiento_inventario mi
     JOIN producto p ON mi.producto_id = p.id
     JOIN almacen a ON mi.almacen_id = a.id
     LEFT JOIN usuario u ON mi.usuario_id = u.id
     ORDER BY ${col} ${safeOrder} LIMIT ${safeLimit} OFFSET ${safeOffset}`,
  );
  return rows;
}

/** Cuantía general de apuntes */
async function countMovimientos() {
  const [rows] = await db.pool.execute("SELECT COUNT(*) AS total FROM movimiento_inventario");
  return rows[0].total;
}

/** Normalizador local de operaciones de inventario */
function resolveLegacyTipo(tipoMovimiento, tipo) {
  if (tipo) return tipo;
  switch (tipoMovimiento) {
    case "VENTA":
      return "SALIDA";
    case "DEVOLUCION":
      return "ENTRADA";
    case "ENTRADA":
    case "SALIDA":
    case "AJUSTE":
      return tipoMovimiento;
    default:
      return "AJUSTE";
  }
}

/** Convierte a número natural con signo dependiente del origen (Salida / Entrada) */
function resolveDelta(tipoMovimiento, cantidad) {
  if (tipoMovimiento === "ENTRADA" || tipoMovimiento === "DEVOLUCION") return cantidad;
  if (tipoMovimiento === "SALIDA" || tipoMovimiento === "VENTA") return -cantidad;
  return cantidad;
}

/**
 * Función manual y detallada empleada cuando no podemos o no queremos usar SP.
 * Emplea Select FOR UPDATE para exclusión mutua de bloqueos.
 * @param {Object} params - Config del insertado.
 * @returns {Promise<Object>}
 * @throws {UnprocessableEntityError} Ante un déficit forzado de stock.
 */
async function updateStockWithLog(params) {
  const connection = await db.getConnection();
  try {
    await connection.beginTransaction();

    const [productRows] = await connection.execute("SELECT stock_actual FROM producto WHERE id = ? FOR UPDATE", [
      params.producto_id,
    ]);
    if (productRows.length === 0) {
      throw new NotFoundError("Producto no encontrado en inventario general.");
    }

    await connection.execute(
      "INSERT INTO producto_stock (producto_id, almacen_id, cantidad) VALUES (?, ?, 0) ON DUPLICATE KEY UPDATE id = id",
      [params.producto_id, params.almacen_id],
    );

    const [stockRows] = await connection.execute(
      "SELECT cantidad FROM producto_stock WHERE producto_id = ? AND almacen_id = ? FOR UPDATE",
      [params.producto_id, params.almacen_id],
    );

    const stockAnterior = Number(stockRows[0]?.cantidad || 0);
    const delta = resolveDelta(params.tipo_movimiento, Number(params.cantidad));
    const stockNuevo = stockAnterior + delta;

    if (stockNuevo < 0) {
      throw new UnprocessableEntityError("Integridad fallida: Esta acción derivaría en un número de stock negativo.");
    }

    await connection.execute("UPDATE producto_stock SET cantidad = ? WHERE producto_id = ? AND almacen_id = ?", [
      stockNuevo,
      params.producto_id,
      params.almacen_id,
    ]);

    await connection.execute("UPDATE producto SET stock_actual = ? WHERE id = ?", [stockNuevo, params.producto_id]);

    await connection.execute(
      `INSERT INTO movimiento_inventario
        (producto_id, almacen_id, usuario_id, tipo, tipo_movimiento, cantidad, stock_anterior, stock_nuevo, motivo, referencia)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        params.producto_id,
        params.almacen_id,
        params.usuario_id,
        resolveLegacyTipo(params.tipo_movimiento, params.tipo),
        params.tipo_movimiento,
        params.cantidad,
        stockAnterior,
        stockNuevo,
        params.motivo || "ACTUALIZACION_STOCK",
        params.referencia || null,
      ],
    );

    await connection.commit();
    return { stock_anterior: stockAnterior, stock_nuevo: stockNuevo };
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

module.exports = {
  callAjustarStock,
  callTrasladarStock,
  findAllStock,
  countStock,
  findAllMovimientos,
  countMovimientos,
  updateStockWithLog,
  getResumen,
};
