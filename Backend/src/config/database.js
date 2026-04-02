/**
 * @file database.js
 * @description Configuración matriz del Pool de Conexiones a MySQL (InnoDB).
 * Proporciona el túnel asíncrono primario para operaciones ACID, bloqueos transaccionales 
 * y multiplexación concurrente de consultas en la base de datos.
 */

const mysql = require("mysql2/promise");
const env = require("./environment");

/**
 * Extractor Cronológico Local.
 * Formatea instintivamente un objeto Date para neutralizar las barreras de compatibilidad
 * contra las celdas de formato DATETIME y TIMESTAMP nativos del motor MySQL.
 * 
 * @param {Date} date - Objeto nativo de fecha de JavaScript en caliente.
 * @returns {string} Fecha inyectable (formato estricto YYYY-MM-DD HH:mm:ss).
 */
function formatLocalDate(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  const h = String(date.getHours()).padStart(2, "0");
  const min = String(date.getMinutes()).padStart(2, "0");
  const sec = String(date.getSeconds()).padStart(2, "0");
  return `${y}-${m}-${d} ${h}:${min}:${sec}`;
}

/**
 * Propiedades de escalabilidad para el Pool Concurrente de Conexiones.
 */
const poolConfig = {
  host: env.db.host,
  port: env.db.port,
  user: env.db.user,
  password: env.db.password,
  database: env.db.name,
  waitForConnections: true, // Prevención táctica: encolar promesas de conexión si se excede el borde
  connectionLimit: 10,      // Tope vertical para evitar congestión de sockets
  queueLimit: 0,            // Longitud de cola para esperas ilimitada temporalmente
  enableKeepAlive: true,    // Bypass al cortafuegos de TCP Timeout en entornos nube
  keepAliveInitialDelay: 10000,
  multipleStatements: true, // Permitir inyección de comandos agrupados o multilínea
  timezone: "local",
  
  /**
   * Interceptador (TypeCast) de lectura de Fechas. Captura la proyección de
   * DATETIME o DATE devolviéndolos amigablemente en formato local (JS Date) y no UTF8 Buffer.
   */
  typeCast: function (field, next) {
    if (field.type === "DATETIME" || field.type === "TIMESTAMP" || field.type === "DATE") {
      const val = field.string();
      if (val === null) return null;
      const date = new Date(val);
      if (isNaN(date.getTime())) return val;
      if (field.type === "DATE") return val.substring(0, 10);
      return formatLocalDate(date);
    }
    return next(); // Para los demás genéricos numéricos/cadenas
  },
};

// Generador singleton del ecosistema de base de datos
const pool = mysql.createPool(poolConfig);

/**
 * Entrega un túnel o socket desconectado del pipeline asíncrono.
 * Absolutamente vital para montar transacciones ACID manuales (Begin, Commit, Rollback)
 * que impiden bloqueos al vuelo.
 * 
 * @returns {Promise<import('mysql2/promise').PoolConnection>} Enchufe crudo al motor SQL.
 */
async function getConnection() {
  return pool.getConnection();
}

/**
 * Método atómico simplificado que en ruta, ejecuta, extrae las filas resultantes 
 * de una sola vía (Promesa disparada) sin requerir liberación manual de hilos transaccionales.
 * 
 * @param {string} sql - Cadena o Plantilla literal de MySQL
 * @param {Array} params - Inyecciones protegidas con Prepare Statements contra SQl i.
 * @returns {Promise<Array>} Listado volumétrico o Unitario.
 */
async function query(sql, params) {
  const [rows] = await pool.execute(sql, params);
  return rows;
}

/**
 * Intercesor de túnel cerrado. Ejecuta una cadena bajo la sombra de un hilo MySQL previamente 
 * abierto por getConnection(). Esencial para inyecciones que dependen de un SET @variable aislado.
 * 
 * @param {import('mysql2/promise').PoolConnection} connection - Cable de paso.
 * @param {string} sql - Protocolo de la cadena transaccional.
 * @param {Array} params - Puntos protegidos (?).
 * @returns {Promise<Array>} Volcado posicional de datos obtenidos.
 */
async function queryWithConnection(connection, sql, params) {
  const [rows] = await connection.execute(sql, params);
  return rows;
}

/**
 * Medidor vitalicio que verifica si el servidor de base de datos ha hecho hard crash.
 * Útil para enrutamientos Load Balancer automáticos.
 * 
 * @returns {Promise<Object>} Análisis del escaneo del nodo persistente.
 */
async function healthCheck() {
  try {
    await pool.execute("SELECT 1");
    return { status: "healthy", message: "Conexión a base de datos activa, receptiva y bloqueos controlados." };
  } catch (error) {
    return { status: "unhealthy", message: `Colapso Sistémico de Conexión. Origen de fuga: ${error.message}` };
  }
}

/**
 * Segador automático general para culminación (Shutdown) del sistema por mantenimiento.
 */
async function closePool() {
  await pool.end();
}

module.exports = {
  pool,
  getConnection,
  query,
  queryWithConnection,
  healthCheck,
  closePool,
};
