/**
 * @file config.service.js
 * @description Capa conectiva de la Parametrización Master. 
 * Aplica filtros de negocio y censuras ante intentos de infiltración operativa (Roles Bajos modificando Impuestos).
 */

const { ForbiddenError, AppError } = require("../../utils/AppError");
const repository = require("./config.repository");

/** Grupo blindado permitido para modificar tributos. */
const ADMIN_ROLES = new Set(["ADMIN", "SUPERUSUARIO"]);

/**
 * Sanea y asegura invariabilidad estricta contra el catálogo Roles.
 * @param {string} role - El rol provisto en crudo.
 * @returns {string} Variante validable.
 */
function normalizeRole(role) {
  return String(role || "")
    .trim()
    .toUpperCase();
}

/**
 * Validador flotante del IVA. Extrae las purezas Numéricas ante formatos sucios JSON.
 * @param {string|number} value 
 * @returns {number} Fracción numérica sólida o NaN.
 */
function parseIvaValue(value) {
  const numeric = typeof value === "number" ? value : parseFloat(value);
  return Number.isFinite(numeric) ? numeric : NaN;
}

/**
 * Consolida el Diccionario general del ERP, combinando Claves/Valores dinámicas
 * y configuraciones estáticas de la empresa en un objeto gigante unificado.
 * Permite acceso de lectura a auditores financieros sin dar permisos de alteración.
 * 
 * @param {string} role - Nivel de privilegio orgánico.
 * @returns {Promise<Object>} Proyección aglomerada lista de consumo Front.
 */
async function getAll(role) {
  const normalizedRole = normalizeRole(role);

  // Exigencia RBAC Lector Abierta
  if (!ADMIN_ROLES.has(normalizedRole) && !["VENDEDOR", "AUDITOR", "CONTADOR"].includes(normalizedRole)) {
    throw new ForbiddenError("Violación Organizacional: Carencia absoluta de permisos para consultar la Matriz de Configuración.");
  }

  const rows = await repository.getAll();
  const kv = rows.reduce((acc, row) => {
    acc[row.clave] = row.valor;
    return acc;
  }, {});

  const system = await repository.getSystemConfig();

  return {
    ...kv,
    ...system,
    NOMBRE_EMPRESA: system.nombre_empresa,
    RAZON_SOCIAL: system.nombre_empresa,
    NIT: system.nit_rut,
    DIRECCION: system.direccion,
    TELEFONO: system.telefono,
    EMAIL_CONTACTO: system.email_contacto,
    PREFIJO_FACTURA: system.prefijo_factura,
    NUMERO_INICIAL: String(system.numero_inicial),
    RESOLUCION: system.resolucion_legal,
    VIGENCIA_RESOLUCION: system.vigencia_resolucion,
    LOGO_URL: system.url_logo,
    PIE_FACTURA: system.pie_factura,
  };
}

/**
 * Controlador intermedio para actualizar IVA obligando al rol Administrador puro.
 * Previene escalamientos o sabotajes fiscales.
 * 
 * @param {string} role - Privilege Lvl
 * @param {string|number} valor - Gravamen nuevo
 * @returns {Promise<Object>}
 */
async function updateIva(role, valor) {
  const normalizedRole = normalizeRole(role);

  if (!ADMIN_ROLES.has(normalizedRole)) {
    throw new ForbiddenError("Alerta Crítica: Un operador ha intentado adulterar las tasas impositivas fiscales de Sistema.");
  }

  const numericValue = parseIvaValue(valor);
  if (!Number.isFinite(numericValue) || numericValue < 0 || numericValue > 50) {
    throw new AppError("Desbordamiento Cuantitativo: El gravamen fiscal IVA debe coexistir entre un [0% al 50%].", 422);
  }

  return repository.updateIva(numericValue);
}

/**
 * Escuda y procesa la actualización de metadatos centrales comerciales.
 * Obliga refinar el Prefijo Facturero (FAC) para uniformar la serialización POS.
 * 
 * @param {string} role - Nivel orgánico.
 * @param {Object} data - Modelo comercial propuesto.
 * @returns {Promise<Object>}
 */
async function updateSystemConfig(role, data) {
  const normalizedRole = normalizeRole(role);

  if (!ADMIN_ROLES.has(normalizedRole)) {
    throw new ForbiddenError("Rechazo de Falsificación: Incongruencia jerárquica para alterar la identidad tributaria y logotipos.");
  }

  return repository.updateSystemConfig({
    ...data,
    prefijo_factura: String(data.prefijo_factura || "FAC").trim().toUpperCase(),
  });
}

module.exports = {
  getAll,
  updateIva,
  updateSystemConfig,
};
