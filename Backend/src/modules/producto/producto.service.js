/**
 * @file producto.service.js
 * @description Transición y Lógica de Negocio del Sistema de Productos.
 * Amarra los flujos de creación hacia la inyección del Stock Base Transaccional 
 * en Logística. Centraliza la auditoría de cada cambio en los precios de venta.
 */

const productoRepository = require("./producto.repository");
const inventarioRepository = require("../inventario/inventario.repository");
const audit = require("../../utils/auditLogger");
const { NotFoundError, ForbiddenError, ConflictError } = require("../../utils/AppError");

/**
 * Devuelve el directorio de ventas completo con conteo final.
 * @param {Object} pagination - Índices topológicos y limitadores.
 * @returns {Promise<Object>}
 */
async function findAll(pagination) {
  const [items, total] = await Promise.all([
    productoRepository.findAll(pagination),
    productoRepository.count(pagination.search),
  ]);
  return { items, total };
}

/**
 * Recuperación directa. Frustra el flujo si la tupla de producto no emerge.
 * @param {number|string} id - Código universal primario.
 * @returns {Promise<Object>}
 */
async function findById(id) {
  const producto = await productoRepository.findById(id);
  if (!producto) throw new NotFoundError("Artículo inencontrable en el maestro actual.");
  return producto;
}

/**
 * Inserta un registro fundacional de Producto.
 * IMPORTANTE: Integra el encadenamiento automático de inventarios (Stock Inicial).
 * @param {Object} data - Formulario comercial.
 * @param {number|string} userId - Empleado o Sistema responsable.
 * @param {string} userRole - Rol.
 * @returns {Promise<Object>} Refresco de tupla.
 */
async function create(data, userId, userRole) {
  const id = await productoRepository.create(data, userId);

  // Lógica de Stock Inicial: Sincronizar inmediatamente con el almacén si hay fondos de inicio.
  if (data.almacen_id && data.stock_inicial > 0) {
    await inventarioRepository.updateStockWithLog({
      producto_id: id,
      almacen_id: data.almacen_id,
      cantidad: data.stock_inicial,
      tipo_movimiento: "ENTRADA",
      usuario_id: userId,
      motivo: "STOCK_INICIAL",
      referencia: "CREACION_PRODUCTO",
    });
  }

  const created = await productoRepository.findById(id);
  await audit.registrar(userId, "CREAR", "producto", id, created, userRole);
  return created;
}

/**
 * Transición formal (Update Completo/Parcial) a descriptores y cuantificadores físicos.
 * @param {number|string} id - Target.
 * @param {Object} data - Set de llaves.
 * @param {number|string} userId - Alterador.
 * @param {string} userRole - Rol jerárquico.
 * @returns {Promise<Object>}
 */
async function update(id, data, userId, userRole) {
  const existing = await productoRepository.findById(id);
  if (!existing) throw new NotFoundError("Imposible editar un registro inexistente.");

  await productoRepository.update(id, data, userId);
  const updated = await productoRepository.findById(id);
  await audit.registrar(userId, "ACTUALIZAR", "producto", id, { antes: existing, despues: updated }, userRole);
  return updated;
}

/**
 * Evaluación táctica de supresión. Verifica foraneidad y lanza soft-deletes seguros
 * para entidades que ya hayan surtido efecto en recibos y facturas pasadas.
 * @param {number|string} id - PK.
 * @param {string} userRole - Criterio para HardDelete.
 * @param {number|string} userId - Auditable.
 * @returns {Promise<Object>} Acción completada (Soft/Hard).
 * @throws {ConflictError|ForbiddenError}
 */
async function remove(id, userRole, userId) {
  const existing = await productoRepository.findById(id);
  if (!existing) throw new NotFoundError("Puntero a producto no válido.");

  if (userRole === "SUPERUSUARIO") {
    try {
      await productoRepository.hardDelete(id);
    } catch (error) {
      if (error?.code === "ER_ROW_IS_REFERENCED_2" || error?.code === "ER_ROW_IS_REFERENCED") {
        throw new ConflictError(
          "Condición Inquebrantable: Existen facturas emitidas históricamente sobre este producto. La Base de Datos restringe Hard Deletes bajo este pretexto; es mandatorio el uso de Inactivación Comercial.",
        );
      }
      throw error;
    }
    await audit.registrar(userId, "ELIMINAR_FISICO", "producto", id, existing, userRole);
    return { action: "hard_delete" };
  }

  if (userRole === "ADMIN") {
    await productoRepository.remove(id);
    await audit.registrar(userId, "DESACTIVAR", "producto", id, existing, userRole);
    return { action: "soft_delete" };
  }

  throw new ForbiddenError("Denegación explícita de seguridad.");
}

/**
 * Conteo y cálculo instantáneo de promedios para Business Intelligence.
 * @returns {Promise<Object>} Conjunto Kpi.
 */
async function getAnaliticas() {
  const { topRentables, statsGlobales, saludInventario, resumen } = await productoRepository.getAnaliticas();
  return {
    topRentables,
    margenPromedioGlobal: parseFloat(statsGlobales[0]?.margen_promedio || 0),
    inventario: {
      critico: Number(saludInventario[0]?.critico || 0),
      bajo: Number(saludInventario[0]?.bajo || 0),
      optimo: Number(saludInventario[0]?.optimo || 0),
    },
    resumen: {
      total_valor: parseFloat(resumen?.total_valor || 0),
      unidades_totales: parseFloat(resumen?.unidades_totales || 0),
    },
  };
}

module.exports = { findAll, findById, create, update, remove, getAnaliticas };
