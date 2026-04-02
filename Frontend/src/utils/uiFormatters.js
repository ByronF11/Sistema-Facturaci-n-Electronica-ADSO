/**
 * @file uiFormatters.js
 * @description Diccionarios estáticos y formateadores UI. Actúa como capa de traducción
 * idiomática entre las llaves crudas del backend y la capa de presentación React/Next.js.
 */

const LABEL_DICTIONARY = Object.freeze({
  id: "Folio",
  id_factura: "Factura #",
  factura_id: "Factura #",
  folio: "Folio",
  fecha_emision: "Fecha de Registro",
  created_at: "Fecha de Registro",
  updated_at: "Última Actualización",
  cliente_id: "Cliente",
  nombre_cliente: "Razón Social",
  cliente_nombre: "Razón Social",
  razon_social: "Razón Social",
  monto_total: "Valor Total",
  total_neto: "Valor Total",
  valor_total: "Valor Total",
  total: "Valor Total",
  estado_pago: "Estado de Cartera",
  vendedor_id: "Asesor Comercial",
  asesor_comercial: "Asesor Comercial",
  usuario_id: "Responsable",
  usuario_nombre: "Responsable",
  nombre_usuario: "Responsable",
  metodo_pago: "Medio de Pago",
  impuesto_total: "Impuesto Total",
  subtotal: "Subtotal",
  numero_documento: "Documento",
  tipo_documento: "Tipo de Documento",
  telefono: "Teléfono",
  direccion: "Dirección",
  email: "Correo Electrónico",
  codigo: "Código",
  nombre: "Nombre",
  descripcion: "Descripción",
  modulo: "Módulo",
  activo: "Estado",
  permisos_count: "Permisos Asignados",
  usuarios_count: "Usuarios Asignados",
  roles_count: "Roles Asociados",
  cantidad: "Cantidad",
  cantidad_vendida: "Cantidad Vendida",
  cantidad_neta: "Cantidad Neta",
  precio_unitario: "Valor Unitario",
  precio_compra: "Costo Unitario",
  precio_venta: "Valor de Venta",
  utilidad: "Utilidad",
  utilidad_bruta: "Utilidad Bruta",
  utilidad_valor: "Utilidad Neta",
  ticket_promedio: "Ticket Promedio",
  total_pagado: "Valor Recaudado",
  total_pagado_facturas: "Facturación Recaudada",
  total_pendiente_facturas: "Saldo en Cartera",
  cartera_pendiente: "Cartera Pendiente",
  recaudacion_total: "Recaudo Total",
  recaudacion_real: "Recaudo Real",
  impuestos_neto: "Impuestos Netos",
  notas_emitidas: "Notas Crédito Emitidas",
  facturas_emitidas: "Facturas Emitidas",
  fecha_pago: "Fecha de Pago",
  fecha_venta: "Fecha de Venta",
  fecha_vencimiento: "Fecha de Vencimiento",
  fecha_generado: "Fecha de Registro",
  fecha_movimiento: "Fecha de Movimiento",
  fecha_apertura: "Fecha de Apertura",
  fecha_cierre: "Fecha de Cierre",
  estado_factura: "Estado de Factura",
  estado: "Estado",
  dias_antiguedad: "Días de Antigüedad",
  max_dias_mora: "Días de Mora",
  stock_actual: "Existencia Actual",
  stock_minimo: "Existencia Mínima",
  almacen_nombre: "Almacén",
  producto_nombre: "Producto",
  producto_id: "Producto",
  categoria: "Categoría",
  tarifa: "Tarifa IVA",
  base_gravable: "Base Gravable",
  iva_generado: "IVA Generado",
  impuesto_generado: "Impuesto Generado",
  impuesto_devuelto: "Impuesto Devuelto",
  impuesto_neto: "Impuesto Neto",
  total_recaudado: "Valor Recaudado",
  total_transacciones: "Transacciones",
  total_productos: "Productos Activos",
  total_clientes: "Clientes Activos",
  total_inactivos: "Registros Inactivos",
  total_facturas: "Facturas Emitidas",
  total_ventas: "Valor Facturado",
  ventas_netas: "Ventas Netas",
  venta_bruta: "Venta Bruta",
  venta_neta: "Venta Neta",
  valor_notas_credito: "Notas Crédito",
  total_notas_credito: "Valor de Notas Crédito",
  "/api/reportes/ventas": "Análisis de Ventas",
  "/api/reportes/dashboard": "Panel Ejecutivo",
  "/api/reportes/ventas-por-cliente": "Ventas por Cliente",
  "/api/reportes/ventas-por-vendedor": "Ventas por Vendedor",
  "/api/reportes/ventas/rango": "Ventas por Periodo",
  "/api/reportes/cartera": "Cartera Comercial",
  "/api/reportes/clientes/cartera": "Cartera de Clientes",
  "/api/reportes/inventario": "Movimientos de Inventario",
  "/api/reportes/productos-top": "Productos de Mayor Rotación",
  "/api/reportes/stock": "Disponibilidad de Inventario",
  "/api/reportes/inventario/stock-bajo": "Alertas de Inventario Bajo",
  "/api/reportes/facturas": "Resumen de Facturación",
  "/api/reportes/auditoria": "Trazabilidad Operativa",
  "/api/reportes/clientes/top": "Clientes Estratégicos",
  "/api/reportes/ventas-mensuales": "Histórico Mensual",
  "/api/reportes/inventario/valoracion": "Valoración de Inventario",
  "/api/reportes/cierre": "Consolidado Contable",
  ventas_netas: "Ventas Netas",
  valor_notas_credito: "Notas Crédito",
  total_facturas: "Facturas Emitidas",
  total_ventas: "Valor Facturado",
  total_vendido: "Valor Vendido",
  total_unidades_vendidas: "Unidades Vendidas",
  vendedor_nombre: "Responsable Comercial",
  producto_nombre: "Producto",
  almacen_nombre: "Almacén",
  fecha_movimiento: "Fecha de Movimiento",
  saldo_total: "Saldo Pendiente",
  saldo_pendiente: "Saldo Pendiente",
  monto: "Valor Recaudado",
  rol_permiso: "Matriz de Seguridad",
  usuario_rol: "Asignación de Roles",
  configuracion_sistema: "Configuración General",
});

const MESSAGE_PATTERNS = Object.freeze([
  { pattern: /unauthorized|credenciales invalidas/i, message: "Acceso restringido: valide sus credenciales y permisos de operación." },
  { pattern: /forbidden|no tienes permisos|no tiene permisos|permission denied/i, message: "Acceso restringido: consulte sus permisos asignados en el sistema." },
  { pattern: /networkerror|failed to fetch|fetch failed/i, message: "No fue posible establecer comunicación con el servidor. Intente nuevamente." },
  { pattern: /timeout|timed out/i, message: "La operación tardó más de lo esperado. Intente nuevamente en unos instantes." },
  { pattern: /validation|errores? de validaci[oó]n/i, message: "La información registrada presenta inconsistencias. Revise los datos e intente nuevamente." },
]);

const UPPERCASE_TOKENS = new Set(["api", "id", "nit", "iva", "sku", "pos", "pdf", "cop", "url", "erp"]);

/**
 * Limpia rutas técnicas, separadores y patrones de nomenclatura para producir texto legible.
 *
 * @param {string} input - Valor técnico recibido desde API o base de datos.
 * @returns {string}
 */
function sanitizeText(input) {
  return String(input || "")
    .trim()
    .replace(/([a-záéíóúñ])([A-ZÁÉÍÓÚÑ])/g, "$1 $2")
    .replace(/^\/api\//i, "")
    .replace(/[./_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Convierte una etiqueta técnica limpia en formato de título conservando tokens corporativos en mayúscula.
 *
 * @param {string} input - Etiqueta técnica.
 * @returns {string}
 */
function toTitleCase(input) {
  return sanitizeText(input)
    .split(" ")
    .filter(Boolean)
    .map((word) => {
      const clean = word.toLowerCase();
      if (UPPERCASE_TOKENS.has(clean)) return clean.toUpperCase();
      return clean.charAt(0).toUpperCase() + clean.slice(1);
    })
    .join(" ");
}

/**
 * Traduce nombres técnicos del sistema a lenguaje corporativo visible para usuario final.
 *
 * @param {string} input - Ruta, campo o clave técnica.
 * @returns {string}
 */
export function formatLabel(input) {
  if (!input) return "Sin Definición";
  const raw = String(input).trim();
  const normalizedKey = raw.toLowerCase();
  const mapped = LABEL_DICTIONARY[normalizedKey] || LABEL_DICTIONARY[raw];
  if (mapped) return mapped;
  return toTitleCase(raw);
}

/**
 * Formatea valores monetarios con criterio contable y separadores locales.
 *
 * @param {number|string} value - Valor a formatear.
 * @param {{currency?: string, minimumFractionDigits?: number, maximumFractionDigits?: number}} options - Opciones de moneda.
 * @returns {string}
 */
export function formatCurrency(value, options = {}) {
  const amount = Number(value || 0);
  if (!Number.isFinite(amount)) return "$ 0";

  const formatted = new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: options.currency || "COP",
    minimumFractionDigits: options.minimumFractionDigits ?? 0,
    maximumFractionDigits: options.maximumFractionDigits ?? 0,
  }).format(amount);

  return formatted.replace("$", "$ ").replace(/\s+/g, " ").trim();
}

/**
 * Convierte fechas ISO o instancias Date a un formato empresarial legible.
 *
 * @param {string|Date} date - Fecha de entrada.
 * @param {{day?: string, month?: string, year?: string}} options - Opciones de salida.
 * @returns {string}
 */
export function formatDate(date, options = {}) {
  if (!date) return "Sin fecha registrada";

  const parsedDate = date instanceof Date ? date : new Date(date);
  if (Number.isNaN(parsedDate.getTime())) return "Sin fecha registrada";

  const formatted = new Intl.DateTimeFormat("es-CO", {
    day: options.day || "numeric",
    month: options.month || "long",
    year: options.year || "numeric",
  }).format(parsedDate);

  return formatted.replace(/^\w/, (letter) => letter.toUpperCase());
}

/**
 * Traduce mensajes técnicos del backend o red a lenguaje de negocio.
 *
 * @param {string} message - Mensaje crudo.
 * @param {string} fallback - Texto de respaldo.
 * @returns {string}
 */
export function formatBusinessMessage(message, fallback = "No fue posible completar la operación solicitada.") {
  const raw = String(message || "").trim();
  if (!raw) return fallback;

  const directMatch = MESSAGE_PATTERNS.find(({ pattern }) => pattern.test(raw));
  if (directMatch) return directMatch.message;

  if (/\/api\/|http:\/\/|https:\/\//i.test(raw)) {
    return fallback;
  }

  return raw
    .replace(/\bundefined\b/gi, "")
    .replace(/\s+/g, " ")
    .trim() || fallback;
}

/**
 * Estandariza estados vacíos para mantener consistencia de UX writing.
 *
 * @param {string} message - Mensaje opcional.
 * @returns {string}
 */
export function formatEmptyState(message = "No se encontraron registros para los criterios seleccionados.") {
  return formatBusinessMessage(message, "No se encontraron registros para los criterios seleccionados.");
}

/**
 * Determina si una clave debe interpretarse como valor monetario.
 *
 * @param {string} key - Nombre de campo.
 * @returns {boolean}
 */
export function isCurrencyField(key = "") {
  return /(total|saldo|valor|monto|venta|recaudo|cartera|impuesto|iva|abono|neto|gravable|gasto|facturado)/i.test(String(key));
}

/**
 * Determina si una clave representa una fecha visible.
 *
 * @param {string} key - Nombre de campo.
 * @returns {boolean}
 */
export function isDateField(key = "") {
  return /(fecha|created_at|updated_at|vencimiento|emision|generado)/i.test(String(key));
}
