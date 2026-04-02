/**
 * @file ventas.controller.js
 * @description Controlador del motor POS (Punto de Venta).
 * Orquesta la apertura/cierre de turnos de caja y el enrutamiento de transacciones rápidas.
 */

const ventasService = require('./ventas.service');
const responseHelper = require('../../utils/responseHelper');

/**
 * Consulta el semáforo operativo de la Caja (Abierta/Cerrada) para el usuario activo.
 */
async function getEstadoCaja(req, res, next) {
  try {
    const userId = req.user?.id || 1;
    const result = await ventasService.obtenerEstadoCaja(userId);
    return responseHelper.success(res, result, 'Estado de caja obtenido exhaustivamente.');
  } catch (error) {
    next(error);
  }
}

/**
 * Inicia el turno laboral de facturación, habilitando las operaciones POS.
 */
async function abrirSesion(req, res, next) {
  try {
    const userId = req.user?.id || 1;
    const userRole = req.user?.rol || 'VENDEDOR';
    const result = await ventasService.abrirCaja(req.body, userId, userRole);

    // Devolvemos el objeto plano para facilitar el consumo masivo del frontend (React/NextJS)
    return res.status(201).json({
      success: true,
      message: 'Caja abierta exitosamente. Módulo POS Habilitado.',
      data: {
        id: result.id,
        estado: result.estado
      }
    });
  } catch (error) {
    next(error);
  }
}

/**
 * Finaliza el turno laboral de facturación, consolidando la Z-Report interna.
 */
async function cerrarSesion(req, res, next) {
  try {
    const userId = req.user?.id || 1;
    const userRole = req.user?.rol || 'VENDEDOR';
    const result = await ventasService.cerrarCaja(req.body, userId, userRole);
    return responseHelper.success(res, result, 'Caja clausurada exitosamente. Z-Report consolidado.');
  } catch (error) {
    next(error);
  }
}

/**
 * Recibe y embuda la solicitud de venta directa. Deriva el modelo al hiper-transaccional.
 */
async function create(req, res, next) {
  try {
    const userId = req.user?.id || 1;
    const userRole = req.user?.rol || 'VENDEDOR';

    const result = await ventasService.procesarVenta(req.body, userId, userRole);

    return res.status(201).json({
      success: true,
      message: 'Venta procesada y auditada logísticamente de forma exitosa.',
      data: result
    });
  } catch (error) {
    if (error.message.includes('No tienes una sesión de caja abierta') || error.message.includes('Stock insuficiente')) {
      return res.status(400).json({
        success: false,
        message: error.message
      });
    }
    next(error);
  }
}

module.exports = { create, getEstadoCaja, abrirSesion, cerrarSesion };
