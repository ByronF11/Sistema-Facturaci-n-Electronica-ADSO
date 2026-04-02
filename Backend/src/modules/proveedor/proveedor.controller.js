/**
 * @file proveedor.controller.js
 * @description Controlador de Proveedores y Acreedores.
 * Centraliza las peticiones de directorio para los agentes logísticos externos
 * que surten de materias primas e insumos a la empresa, facilitando las
 * búsquedas operativas y filtrado por categoría de proveedo.
 */

const proveedorService = require("./proveedor.service");
const { validationResult } = require("express-validator");

/**
 * Consulta transversal paginada del directorio de Proveedores Activos.
 * @param {import('express').Request} req - Diccionario de query params (search, limit, categoria).
 * @param {import('express').Response} res - Respuesta de Express.
 * @param {import('express').NextFunction} next - Error handler.
 */
async function getAll(req, res, next) {
  try {
    const filters = {
      limit: req.query.limit || 20,
      offset: req.query.offset || 0,
      sort: req.query.sort || "id",
      order: req.query.order || "DESC",
      search: req.query.search,
      categoria: req.query.categoria,
    };
    const data = await proveedorService.getAllProveedores(filters);
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
}

/**
 * Retorna el perfil completo, datos crediticios y bancarios de un Único Proveedor.
 * @param {import('express').Request} req - Puntero URL con ID numérico.
 * @param {import('express').Response} res - Respuesta.
 * @param {import('express').NextFunction} next - Error handler.
 */
async function getById(req, res, next) {
  try {
    const data = await proveedorService.getProveedorById(req.params.id);
    res.json({ success: true, data });
  } catch (error) {
    next(error);
  }
}

/**
 * Agrega un nuevo registro mercadotécnico a la agenda de proveedores corporativos.
 * @param {import('express').Request} req - Cuerpo JSON con los datos (NIT, Email, etc.).
 * @param {import('express').Response} res - Respuesta.
 * @param {import('express').NextFunction} next - Error handler.
 */
async function create(req, res, next) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ success: false, errors: errors.array() });
  }

  try {
    const id = await proveedorService.createProveedor(req.body);
    res.status(201).json({ success: true, data: { id }, message: "El proveedor ha sido afiliado correctamente." });
  } catch (error) {
    next(error);
  }
}

/**
 * Refresca la información tributaria, datos de contacto o estado (Activo/Inactivo).
 * @param {import('express').Request} req - Target ID y cuerpo de actualización parcial.
 * @param {import('express').Response} res - Respuesta.
 * @param {import('express').NextFunction} next - Error handler.
 */
async function update(req, res, next) {
  try {
    await proveedorService.updateProveedor(req.params.id, req.body);
    res.json({ success: true, message: "Actualización de ficha del proveedor terminada exitosamente." });
  } catch (error) {
    next(error);
  }
}

/**
 * Da de baja temporalmente a un proveedor en el sistema (Inactivación/Soft Delete),
 * resguardando la integridad referencial de los pagos emitidos.
 * @param {import('express').Request} req - ID paramétrico del acreedor.
 * @param {import('express').Response} res - Respuesta.
 * @param {import('express').NextFunction} next - Error handler.
 */
async function remove(req, res, next) {
  try {
    await proveedorService.deleteProveedor(req.params.id);
    res.json({ success: true, message: "Proveedor suspendido/inactivado del directorio corporativo." });
  } catch (error) {
    next(error);
  }
}

module.exports = { getAll, getById, create, update, remove };
