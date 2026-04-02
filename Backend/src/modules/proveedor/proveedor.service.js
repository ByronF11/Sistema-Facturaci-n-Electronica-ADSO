/**
 * @file proveedor.service.js
 * @description Capa de negociaciones lógicas y manejo de Colisiones para Proveedores.
 * Aisla y reinterpreta los conflictos (Unique constraints) de MySQL transformándolos
 * en reglas de negocio limpias para la capa controladora del sistema.
 */

const proveedorRepository = require("./proveedor.repository");

/**
 * Suministra vista panorámica en bloques de la red de acreedores.
 * @param {Object} filters - Reglas de filtrado y segmentación limit.
 * @returns {Promise<Object>} Resumen paginado y conteo real.
 */
async function getAllProveedores(filters) {
  const [items, total] = await Promise.all([
    proveedorRepository.findAll(filters),
    proveedorRepository.count(filters),
  ]);
  return { items, total };
}

/**
 * Captura directa por identificador primario numérico o aborta la petición resolviendo nulo.
 * @param {number|string} id - Código Identificador.
 * @returns {Promise<Object>} Ficha técnica del proveedor.
 * @throws {Error} Error 404
 */
async function getProveedorById(id) {
  const proveedor = await proveedorRepository.findById(id);
  if (!proveedor) {
    const error = new Error("Registro referencial del Proveedor inubicable.");
    error.status = 404;
    throw error;
  }
  return proveedor;
}

/**
 * Enruta la alta hacia repositorio analizando interrupciones en los índices Únicos
 * (NIT, Correo de Contacto y Representante).
 * @param {Object} data - Ficha formulario.
 * @returns {Promise<number>} ID autogenerado para el ingreso.
 * @throws {Error} Conflictos 409
 */
async function createProveedor(data) {
  try {
    return await proveedorRepository.create(data);
  } catch (err) {
    if (err.code === "ER_DUP_ENTRY") {
      const error = new Error("Inconsistencia en los datos: El NIT/Cédula o el Email institucional ya están asignados a otro expediente.");
      error.status = 409;
      throw error;
    }
    throw err;
  }
}

/**
 * Enruta la modificación al repositorio y revalida colisiones accidentales de duplicidad sobre
 * expedientes adyacentes si el usuario actualiza números de identificación fiscal.
 * @param {number|string} id - Llave transitoria de BD.
 * @param {Object} data - Subconjunto modificado.
 * @returns {Promise<boolean>} Estado operativo.
 */
async function updateProveedor(id, data) {
  await getProveedorById(id); // Verificar existencia previniendo mutaciones nulas.
  try {
    return await proveedorRepository.update(id, data);
  } catch (err) {
    if (err.code === "ER_DUP_ENTRY") {
      const error = new Error("Conflicto legal: Intento de forzar un NIT/Cédula o Email en uso activo.");
      error.status = 409;
      throw error;
    }
    throw err;
  }
}

/**
 * Dispara el proceso de interrupción pasiva de servicios prestados por el proveedor.
 * @param {number|string} id - Llave única primaria.
 */
async function deleteProveedor(id) {
  await getProveedorById(id);
  return await proveedorRepository.remove(id);
}

module.exports = {
  getAllProveedores,
  getProveedorById,
  createProveedor,
  updateProveedor,
  deleteProveedor,
};
