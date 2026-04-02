/**
 * @file producto.repository.js
 * @description Repositorio centralizado de Artículos y Servicios.
 * Consolida reportes pesados computacionales para utilidades brutas y operacionales,
 * delegándole a MySQL el mapeo matemático de rentabilidades.
 */

const db = require("../../config/database");

/** Vector blanqueado para ordenamiento visual previniendo SQL injection */
const ALLOWED_SORT = ["id", "nombre", "precio", "precio_venta", "stock_actual", "stock_minimo", "created_at"];

/**
 * Extracción del universo tabular comercial.
 * @param {Object} param - Controladores limit y filtro búsqueda libre.
 * @returns {Promise<Array>} ResultSet estructurado.
 */
async function findAll({ limit = 20, offset = 0, sort = "id", order = "DESC", search }) {
  const col = ALLOWED_SORT.includes(sort) ? sort : "id";
  const safeOrder = String(order || "").toUpperCase() === "ASC" ? "ASC" : "DESC";
  
  // Left Join para salvaguardar productos sin base tributaria obligatoria
  let query = `SELECT p.*, i.nombre AS impuesto_nombre, i.porcentaje AS impuesto_porcentaje
               FROM producto p
               LEFT JOIN impuesto i ON p.impuesto_id = i.id`;
  const params = [];

  if (search) {
    query += " WHERE p.nombre LIKE ? OR p.sku LIKE ?";
    params.push(`%${search}%`, `%${search}%`);
  }

  // Filtrado algorítimico de protección numérica contra "String Concatenation"
  const safeLimit = Math.max(1, parseInt(limit, 10)) || 20;
  const safeOffset = Math.max(0, parseInt(offset, 10)) || 0;

  const sortCol = col === "created_at" ? "creado_en" : col;
  query += ` ORDER BY p.${sortCol} ${safeOrder} LIMIT ${safeLimit} OFFSET ${safeOffset}`;

  const [rows] = await db.pool.execute(query, params);
  return rows;
}

/** Paginador ciego */
async function count(search) {
  let query = "SELECT COUNT(*) AS total FROM producto";
  const params = [];
  if (search) {
    query += " WHERE nombre LIKE ? OR sku LIKE ?";
    params.push(`%${search}%`, `%${search}%`);
  }
  const [rows] = await db.pool.execute(query, params);
  return rows[0].total;
}

/** Descarga singular de una entidad del maestro */
async function findById(id) {
  const [rows] = await db.pool.execute(
    `SELECT p.*, i.nombre AS impuesto_nombre, i.porcentaje AS impuesto_porcentaje
     FROM producto p
     LEFT JOIN impuesto i ON p.impuesto_id = i.id
     WHERE p.id = ?`,
    [id],
  );
  return rows[0] || null;
}

/**
 * Empuja datos estandarizados a Base de Datos.
 * Resulve nulos y cast implícito.
 */
async function create(data, userId) {
  const [result] = await db.pool.execute(
    "INSERT INTO producto (nombre, descripcion, categoria, sku, precio, precio_compra, precio_venta, stock_actual, stock_minimo, impuesto_id, usuario_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
    [
      data.nombre,
      data.descripcion || null,
      data.categoria || null,
      data.sku || null,
      data.precio,
      data.precio_compra ?? 0,
      data.precio_venta ?? data.precio,
      data.stock_inicial ?? data.stock_actual ?? 0,
      data.stock_minimo ?? 0,
      data.impuesto_id || null,
      userId || null,
    ],
  );
  return result.insertId;
}

/** Update Dinámico iterando sobre los campos JSON vivos. */
async function update(id, data, userId) {
  const fields = [];
  const values = [];

  if (data.nombre !== undefined) {
    fields.push("nombre = ?");
    values.push(data.nombre);
  }
  if (data.descripcion !== undefined) {
    fields.push("descripcion = ?");
    values.push(data.descripcion);
  }
  if (data.categoria !== undefined) {
    fields.push("categoria = ?");
    values.push(data.categoria);
  }
  if (data.sku !== undefined) {
    fields.push("sku = ?");
    values.push(data.sku);
  }
  if (data.precio !== undefined) {
    fields.push("precio = ?");
    values.push(data.precio);
  }
  if (data.precio_compra !== undefined) {
    fields.push("precio_compra = ?");
    values.push(data.precio_compra);
  }
  if (data.precio_venta !== undefined) {
    fields.push("precio_venta = ?");
    values.push(data.precio_venta);
  }
  if (data.stock_actual !== undefined) {
    fields.push("stock_actual = ?");
    values.push(data.stock_actual);
  }
  if (data.impuesto_id !== undefined) {
    fields.push("impuesto_id = ?");
    values.push(data.impuesto_id);
  }
  if (data.usuario_id !== undefined) {
    fields.push("usuario_id = ?");
    values.push(data.usuario_id);
  }
  if (data.activo !== undefined) {
    fields.push("activo = ?");
    values.push(data.activo);
  }

  if (fields.length === 0) return false;

  values.push(id);
  await db.pool.execute(`UPDATE producto SET ${fields.join(", ")} WHERE id = ?`, values);
  return true;
}

/** Desactivación suave. */
async function remove(id) {
  await db.pool.execute("UPDATE producto SET activo = FALSE WHERE id = ?", [id]);
}

/** Muerte por comando de SuperUsuario */
async function hardDelete(id) {
  await db.pool.execute("DELETE FROM producto WHERE id = ?", [id]);
}

/**
 * Calculadora Corporativa. Procesa BigData de la tabla de detalles de factura, 
 * devolviendo rentabilidad y los márgenes matemáticos brutos para la compañía.
 * @returns {Promise<Object>} Múltiples matrices tabulares para frontend Graphed.
 */
async function getAnaliticas() {
  const [topRentables] = await db.pool.execute(`
    SELECT p.id, p.nombre, p.precio_compra, p.precio_venta, i.porcentaje as impuesto_porcentaje,
           (p.precio_venta / (1 + (i.porcentaje / 100)) - p.precio_compra) as utilidad,
           (((p.precio_venta / (1 + (i.porcentaje / 100)) - p.precio_compra) / (p.precio_venta / (1 + (i.porcentaje / 100)))) * 100) as margen,
           COALESCE(SUM(df.cantidad), 0) as unidades_vendidas
    FROM producto p
    JOIN impuesto i ON p.impuesto_id = i.id
    LEFT JOIN detalle_factura df ON p.id = df.producto_id
    WHERE p.activo = 1 AND p.precio_venta > 0
    GROUP BY p.id
    ORDER BY utilidad DESC
    LIMIT 5
  `);

  const [statsGlobales] = await db.pool.execute(`
    SELECT AVG((((p.precio_venta / (1 + (i.porcentaje / 100)) - p.precio_compra) / (p.precio_venta / (1 + (i.porcentaje / 100)))) * 100)) as margen_promedio
    FROM producto p
    JOIN impuesto i ON p.impuesto_id = i.id
    WHERE p.activo = 1 AND p.precio_venta > 0
  `);

  const [saludInventario] = await db.pool.execute(`
    SELECT 
      SUM(CASE WHEN stock_actual = 0 THEN 1 ELSE 0 END) as critico,
      SUM(CASE WHEN stock_actual > 0 AND stock_actual <= stock_minimo THEN 1 ELSE 0 END) as bajo,
      SUM(CASE WHEN stock_actual > stock_minimo THEN 1 ELSE 0 END) as optimo
    FROM producto
    WHERE activo = 1
  `);

  // Lógica unificada Financiera tomando como fuente verídica a producto_stock
  const [resumenFinanciero] = await db.pool.execute(`
    SELECT 
      COALESCE(SUM(ps.cantidad * p.precio_compra), 0) AS total_valor,
      COALESCE(SUM(ps.cantidad), 0) AS unidades_totales
    FROM producto p
    LEFT JOIN producto_stock ps ON p.id = ps.producto_id
    WHERE p.activo = 1
  `);

  return {
    topRentables,
    statsGlobales,
    saludInventario,
    resumen: resumenFinanciero[0],
  };
}

module.exports = { findAll, count, findById, create, update, remove, hardDelete, getAnaliticas };
