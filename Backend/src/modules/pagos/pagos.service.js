/**
 * @file pagos.service.js
 * @description Capa de negociaciones lógicas y auditoría de tesorería (Pagos).
 * Asegura la correlación correcta de transacciones económicas y delega 
 * el grabado asíncrono sobre la huella legal inmutable auditLogger.
 */

const pagosRepository = require("./pagos.repository");
const audit = require("../../utils/auditLogger");
const { NotFoundError, ConflictError, ForbiddenError } = require("../../utils/AppError");

/**
 * Intermediador de cobros asertivos. Valida de manera transaccional que la base 
 * subyacente de la factura sufra un cambio equitativo de saldo a pagar.
 * @param {Object} data - Modelo base.
 * @param {number|string} userId - Ejecutante de caja.
 * @param {string} userRole - Rol.
 * @returns {Promise<Object>} Formato consolidado tras comisión.
 */
async function registrarPago(data, userId, userRole) {
  const result = await pagosRepository.registrarPagoTransaccional({
    factura_id: data.factura_id,
    monto: data.monto,
    metodo_pago: data.metodo_pago,
    usuario_id: userId,
  });

  await audit.registrar(
    userId,
    "REGISTRAR_PAGO",
    "pago",
    result.pago_id,
    {
      factura_id: data.factura_id,
      monto: data.monto,
      metodo_pago: data.metodo_pago,
      saldo_pendiente: result.saldo_pendiente,
      estado_factura: result.estado_factura,
    },
    userRole,
  );

  return result;
}

/**
 * Trae directamente el volumen cronológico de recibos transcurridos.
 * @returns {Promise<Array>}
 */
async function getPagos() {
  return pagosRepository.findAll();
}

/**
 * Ensambla el informe general y compuesto (Kpis + Detalle) de Carteras. 
 * Pasa plazos de madurez financiera y paginadores predeterminados.
 * @param {Object} filters - Objetivos de visualización de tesorería.
 * @returns {Promise<Object>}
 */
async function getDashboard(filters = {}) {
  const plazoDias = Number.parseInt(filters.plazo_dias, 10) || 30;
  const [summary, items, total] = await Promise.all([
    pagosRepository.getDashboardSummary({ plazoDias }),
    pagosRepository.findDashboardRows({
      view: filters.view || "CON_SALDO",
      search: filters.search || "",
      page: filters.page || 1,
      limit: filters.limit || 20,
      plazoDias,
    }),
    pagosRepository.countDashboardRows({
      view: filters.view || "CON_SALDO",
      search: filters.search || "",
    }),
  ]);

  return { summary, items, total };
}

/**
 * Abstracción local para ubicar un tiquete de abono persistido.
 * @param {number} id - Clave primaria de DB.
 * @returns {Promise<Object>}
 */
async function getPagoById(id) {
  const pago = await pagosRepository.findById(id);
  if (!pago) throw new NotFoundError("Recibo de pago o abono inencontrable.");
  return pago;
}

/**
 * Estabiliza y computa "al vuelo" los flujos financieros relativos a una 
 * factura matriz, listando cada micro-transacción de caja generada bajo ese folio.
 * @param {number} facturaId - PK.
 * @returns {Promise<Object>} 
 */
async function getPagosFactura(facturaId) {
  const saldo = await pagosRepository.getSaldoFactura(facturaId);
  if (!saldo) throw new NotFoundError("Facturador general no cuenta con esa identificación vinculada.");

  const pagos = await pagosRepository.findByFacturaId(facturaId);
  return { pagos, resumen: saldo };
}

/**
 * Revocación temporal/lógica o marcaje pasivo que permite retroceder 
 * un error de abono monetario salvaguardando perfiles auditable.
 * @param {number} id - El número de control interno.
 * @param {string} motivo - Descripción legal del error.
 * @param {number|string} userId - Acreditador administrativo.
 * @param {string} userRole - Cuerpos o roles.
 * @returns {Promise<Object>} Reconstrucción del suceso modificado.
 */
async function anular(id, motivo, userId, userRole) {
  if (userRole !== "SUPERUSUARIO" && userRole !== "ADMIN") {
    throw new ForbiddenError("Violación de Acceso: El proceso de anulación de caja exige perfil Administrador.");
  }

  const pago = await pagosRepository.findById(id);
  if (!pago) throw new NotFoundError("Abono original no fue ubicado, no es posible anularse.");
  if (pago.estado === "ANULADO") throw new ConflictError("Trámite erróneo: El documento seleccionado ya yace anulado.");

  await pagosRepository.anular(id);

  await audit.registrar(
    userId,
    "ANULAR",
    "pago",
    id,
    {
      factura_id: pago.factura_id,
      monto: pago.monto,
      metodo_pago: pago.metodo_pago,
      motivo: motivo || null,
    },
    userRole,
  );

  return pagosRepository.findById(id);
}

module.exports = { registrarPago, getDashboard, getPagos, getPagoById, getPagosFactura, anular };
