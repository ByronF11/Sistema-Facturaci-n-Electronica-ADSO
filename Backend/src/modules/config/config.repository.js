/**
 * @file config.repository.js
 * @description Persistencia (DB) de las reglas comerciales y fiscales de Facturación.
 * Asegura la integridad del registro maestro de configuración ante caídas.
 */

const db = require("../../config/database");
const { AppError } = require("../../utils/AppError");

/**
 * Serializador contra nulos (Type-Casting) para propiedades corporativas.
 * @param {Object} row - Fila cruda de BD.
 * @returns {Object} Objeto limpio y purificado.
 */
function normalizeSystemRow(row = {}) {
  return {
    id: Number(row.id || 1),
    nombre_empresa: row.nombre_empresa || "",
    nit_rut: row.nit_rut || "",
    direccion: row.direccion || "",
    telefono: row.telefono || "",
    email_contacto: row.email_contacto || "",
    prefijo_factura: row.prefijo_factura || "FAC",
    numero_inicial: Number(row.numero_inicial || 1),
    resolucion_legal: row.resolucion_legal || "",
    vigencia_resolucion: row.vigencia_resolucion || null,
    url_logo: row.url_logo || "",
    pie_factura: row.pie_factura || "",
    actualizado_en: row.actualizado_en || null,
  };
}

/**
 * Persiste forzosamente la alteración del IVA General del sistema de ventas.
 * @param {number|string} valor - Porcentaje o magnitud fraccionaria de IVA.
 * @returns {Object} Resultado reflejando el estado modificado.
 */
async function updateIva(valor) {
  const [result] = await db.pool.execute("UPDATE configuracion SET valor = ? WHERE clave = 'IVA'", [String(valor)]);

  if (!result || result.affectedRows === 0) {
    throw new AppError("Fragmentación de base de datos: Clave 'IVA' no encontrada en la matriz KV.", 404);
  }

  return { clave: "IVA", valor: String(valor) };
}

/**
 * Consulta en masa todos los Parámetros Dinámicos (Clave-Valor) transaccionales.
 * @returns {Promise<Array>} Listado de variables KV.
 */
async function getAll() {
  const [rows] = await db.pool.execute("SELECT clave, valor FROM configuracion ORDER BY clave ASC");
  return rows;
}

/**
 * Extracción Singleton estricta del Perfil de Empresa (Resoluciones y Base Comercial).
 * Si la fila base (ID: 1) no existe, fuerza un auto-poblado inyectando un template limpio.
 * @param {Object} connection - Socket InnoDB preferencial.
 * @returns {Promise<Object>} Entidad perfil estabilizada.
 */
async function getSystemConfig(connection = db.pool) {
  const [rows] = await connection.execute("SELECT * FROM configuracion_sistema WHERE id = 1 LIMIT 1");
  if (rows[0]) return normalizeSystemRow(rows[0]);

  // Sembrado de contingencia para evitar caída por tabla huérfana.
  await connection.execute(
    `INSERT INTO configuracion_sistema
      (id, nombre_empresa, prefijo_factura, numero_inicial, resolucion_legal, pie_factura)
     VALUES (1, 'Sistema de Facturacion', 'FAC', 1, 'Resolucion de facturacion pendiente de configuracion.', 'Gracias por su compra.')`
  );
  const [freshRows] = await connection.execute("SELECT * FROM configuracion_sistema WHERE id = 1 LIMIT 1");
  return normalizeSystemRow(freshRows[0]);
}

/**
 * Sobrescribe monolíticamente la entidad comercial maestra.
 * Desprende alteraciones a logos, resoluciones de DIAN y prefijos de emisión POS.
 * @param {Object} data - Modelo hidratado.
 * @returns {Promise<Object>} Resultado re-escaneado puro.
 */
async function updateSystemConfig(data) {
  await db.pool.execute(
    `UPDATE configuracion_sistema
     SET nombre_empresa = ?, nit_rut = ?, direccion = ?, telefono = ?, email_contacto = ?,
         prefijo_factura = ?, numero_inicial = ?, resolucion_legal = ?, vigencia_resolucion = ?,
         url_logo = ?, pie_factura = ?
     WHERE id = 1`,
    [
      data.nombre_empresa,
      data.nit_rut,
      data.direccion,
      data.telefono,
      data.email_contacto,
      data.prefijo_factura,
      data.numero_inicial,
      data.resolucion_legal || null,
      data.vigencia_resolucion || null,
      data.url_logo || null,
      data.pie_factura || null,
    ]
  );

  return getSystemConfig();
}

module.exports = {
  getAll,
  updateIva,
  getSystemConfig,
  updateSystemConfig,
};
