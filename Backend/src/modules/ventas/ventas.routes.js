/**
 * @file ventas.routes.js
 * @description Ruteo unificado para la maquinaria de Ventas Rápidas (POS) y Turnos de Caja.
 */

const express = require('express');
const router = express.Router();
const ventasController = require('./ventas.controller');
const validator = require('./ventas.validator');
const { authenticate, authorizeAction } = require('../../middlewares/authMiddleware');
const { handleValidation } = require('../../utils/validationHelper');

/** Solicitador de Bandera Operativa (Verifica si el cajero puede empezar a facturar) */
router.get(
  '/estado',
  authenticate,
  ventasController.getEstadoCaja
);

/** Gatillo de Apertura (Inicialización del Turno) */
router.post(
  '/apertura',
  authenticate,
  authorizeAction('facturas.create'),
  validator.abrirCajaValidator,
  handleValidation,
  ventasController.abrirSesion
);

/** Solicitador de Arqueo y Cierre Definitivo (Culminación del Turno) */
router.post(
  '/cierre',
  authenticate,
  authorizeAction('facturas.create'),
  validator.cerrarCajaValidator,
  handleValidation,
  ventasController.cerrarSesion
);

/** Motor Transaccional: Empuja una Venta al bloque ACID global. */
router.post(
  '/',
  authenticate,
  authorizeAction('facturas.create'),
  validator.createVentaValidator,
  handleValidation,
  ventasController.create
);

module.exports = router;
