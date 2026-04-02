/**
 * @file config.controller.js
 * @description Controlador de la Configuración Maestra del Sistema.
 * Intercepta peticiones para ajustar o visualizar las reglas de Negocio y Tributarias.
 */

const responseHelper = require("../../utils/responseHelper");
const service = require("./config.service");

/**
 * Consulta transversal de la configuración fiscal y sistémica.
 */
async function getAll(req, res, next) {
  try {
    const role = req.user ? req.user.rol : null;
    const result = await service.getAll(role);
    return responseHelper.success(res, result, "Catálogo de configuración obtenido exitosamente.");
  } catch (error) {
    return next(error);
  }
}

/**
 * Ajuste atómico de la tasa impositiva base (IVA).
 */
async function updateIva(req, res, next) {
  try {
    const { valor } = req.body;
    const role = req.user ? req.user.rol : null;

    const result = await service.updateIva(role, valor);

    return responseHelper.success(res, result, "Tasa de IVA actualizada exitosamente en la matriz.");
  } catch (error) {
    return next(error);
  }
}

/**
 * Inyección del perfil comercial, nit/rut, logotipo y resoluciones DIAN del ERP.
 */
async function updateSystemConfig(req, res, next) {
  try {
    const role = req.user ? req.user.rol : null;
    const result = await service.updateSystemConfig(role, req.body);
    return responseHelper.success(res, result, "Configuración medular del sistema actualizada exitosamente.");
  } catch (error) {
    return next(error);
  }
}

module.exports = {
  getAll,
  updateIva,
  updateSystemConfig,
};
