/**
 * @file inventario.service.js
 * @description Capa de negocio para la logística y control de inventario.
 * Delega cálculos a base de datos pero orquesta restricciones de roles
 * (ej. forzar stock negativo) y asegura la traza de auditoría.
 */

const inventarioRepository = require("./inventario.repository");
const audit = require("../../utils/auditLogger");

/**
 * Modifica las cantidades de un producto específico en una bodega.
 * Privilegio: Solo SUPERUSUARIO tiene permiso de pasar un flag `forzar=true`.
 * @param {Object} data - Datos de ajuste.
 * @param {number|string} userId - Ejecutante.
 * @param {string} userRol - Rol para determinar capacidades extendidas.
 * @returns {Promise<Object>} Nuevo estado del balance del producto.
 */
async function ajustarStock(data, userId, userRol) {
  const forzar = data.forzar === true && userRol === "SUPERUSUARIO";

  const result = await inventarioRepository.callAjustarStock({
    producto_id: data.producto_id,
    almacen_id: data.almacen_id,
    cantidad: data.cantidad,
    tipo: data.tipo,
    usuario_id: userId,
    referencia: data.referencia,
    forzar,
  });

  await audit.registrar(
    userId,
    "AJUSTE_STOCK",
    "producto_stock",
    data.producto_id,
    {
      almacen_id: data.almacen_id,
      tipo: data.tipo,
      cantidad: data.cantidad,
      stock_resultante: result.stock_actual,
      forzado: forzar,
      referencia: data.referencia,
    },
    userRol,
  );

  return result;
}

/**
 * Moviliza existencias entre dos sucursales controladamente.
 * @param {Object} data - Detalle origen-destino y cantidad.
 * @param {number|string} userId - Ejecutante.
 * @param {string} userRole - Rol.
 * @returns {Promise<Object>} Balance cruzado en ambos extremos.
 */
async function trasladarStock(data, userId, userRole) {
  const result = await inventarioRepository.callTrasladarStock({
    producto_id: data.producto_id,
    almacen_origen_id: data.almacen_origen_id,
    almacen_destino_id: data.almacen_destino_id,
    cantidad: data.cantidad,
    usuario_id: userId,
    referencia: data.referencia,
  });

  await audit.registrar(
    userId,
    "TRASLADO_STOCK",
    "producto_stock",
    data.producto_id,
    {
      almacen_origen_id: data.almacen_origen_id,
      almacen_destino_id: data.almacen_destino_id,
      cantidad: data.cantidad,
      stock_origen: result.stock_origen,
      stock_destino: result.stock_destino,
      referencia: data.referencia,
    },
    userRole,
  );

  return result;
}

/**
 * Presenta el inventario activo mediante paginación.
 * @param {Object} pagination - Directrices de la vista.
 * @returns {Promise<Object>}
 */
async function getStock(pagination) {
  const [items, total] = await Promise.all([
    inventarioRepository.findAllStock(pagination),
    inventarioRepository.countStock(pagination.almacen_id),
  ]);
  return { items, total };
}

/**
 * Calcula rápidamente los totales netos del módulo.
 * @returns {Promise<Object>}
 */
async function getResumen() {
  return await inventarioRepository.getResumen();
}

/**
 * Extrae el rastro inmutable (Kardex) generado por facturas, compras y traslados.
 * @param {Object} pagination - Dimensiones.
 * @returns {Promise<Object>}
 */
async function getMovimientos(pagination) {
  const [items, total] = await Promise.all([
    inventarioRepository.findAllMovimientos(pagination),
    inventarioRepository.countMovimientos(),
  ]);
  return { items, total };
}

module.exports = { ajustarStock, trasladarStock, getStock, getMovimientos, getResumen };
