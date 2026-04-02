/**
 * @file auditLogger.js
 * @description Sistema centralizado de auditoría y trazabilidad.
 * Registra acciones de usuario, eventos de seguridad y cambios en entidades en tres niveles:
 * 1. Consola (monitoreo en tiempo real)
 * 2. Archivo plano (backup persistente)
 * 3. Base de datos (consulta administrativa y reportes)
 */

const fs = require("fs");
const path = require("path");
const db = require("../config/database");

// Directorio y archivo de logs físicos
const LOG_DIR = path.resolve(__dirname, "../../logs");
const AUDIT_FILE = path.join(LOG_DIR, "audit.log");

// Crear el directorio de logs si no existe al cargar el módulo
if (!fs.existsSync(LOG_DIR)) {
  fs.mkdirSync(LOG_DIR, { recursive: true });
}

/**
 * Genera una marca de tiempo local consistente para trazabilidad operativa y archivo plano.
 * @returns {string} Fecha y hora formateada para Colombia.
 */
function getLocalTimestamp() {
  const ahora = new Date();
  return ahora
    .toLocaleString("es-CO", {
      hour12: false,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    })
    .replace(",", "");
}

/**
 * Construye una línea resumida de auditoría para archivo y consola.
 * @param {Object} entry - Objeto con los datos del evento.
 * @param {string} entry.timestamp - Marca de tiempo.
 * @param {string} entry.action - Código de la acción.
 * @param {string} entry.entidad - Tabla o módulo afectado.
 * @param {number|null} entry.entidad_id - ID del registro afectado.
 * @param {number|null} entry.usuario_id - ID del autor.
 * @param {string|null} entry.rol - Rol operativo.
 * @param {Object} [entry.metadata] - Datos adicionales en JSON.
 * @returns {string} Línea de texto formateada.
 */
function formatLogEntry(entry) {
  return `[${entry.timestamp}] ${entry.action} | entidad: ${entry.entidad} | id: ${entry.entidad_id} | usuario: ${entry.usuario_id} | rol: ${entry.rol || "-"} | ${JSON.stringify(entry.metadata || {})}`;
}

/**
 * Persiste el evento en archivo local (.log) como respaldo de seguridad.
 * @param {Object} entry - Evento auditado.
 */
async function writeToFile(entry) {
  try {
    const line = formatLogEntry(entry) + "\n";
    await fs.promises.appendFile(AUDIT_FILE, line, "utf8");
  } catch (err) {
    console.error("[AUDITORIA] Error crítico escribiendo en archivo log:", err.message);
  }
}

/**
 * Emite el evento a la consola del servidor para seguimiento en tiempo de ejecución.
 * @param {Object} entry - Evento auditado.
 */
function writeToConsole(entry) {
  console.log(`[AUDITORIA] ${formatLogEntry(entry)}`);
}

/**
 * Persiste el evento en la tabla `reporte_historico` de la base de datos.
 * Si la escritura en DB falla, se registra el fallo en el archivo log local.
 * @param {Object} entry - Evento auditado.
 */
async function writeToDB(entry) {
  try {
    await db.pool.execute(
      `INSERT INTO reporte_historico (accion, entidad, entidad_id, usuario_id, contenido_json)
       VALUES (?, ?, ?, ?, ?)`,
      [
        entry.action,
        entry.entidad,
        entry.entidad_id,
        entry.usuario_id,
        entry.metadata ? JSON.stringify(entry.metadata) : null,
      ],
    );
  } catch (err) {
    // Si falla la DB, guardamos evidencia del fallo en el archivo físico
    await writeToFile({
      timestamp: getLocalTimestamp(),
      action: "AUDIT_DB_ERROR",
      entidad: "auditoria",
      entidad_id: null,
      usuario_id: entry.usuario_id || null,
      rol: entry.rol || null,
      metadata: { error: err.message },
    });
  }
}

/**
 * Registra un evento funcional completo en todas las capas de auditoría.
 * @param {number|null} usuarioId - Usuario responsable de la acción.
 * @param {string} accion - Nombre corto de la acción (ej: CREAR, ANULAR).
 * @param {string} entidad - Nombre de la entidad afectada (ej: factura, producto).
 * @param {number|null} entidadId - ID del registro modificado.
 * @param {Object|null} contenido - Datos técnicos o metadatos del cambio.
 * @param {string|null} [rol=null] - Rol con el que actuó el usuario.
 */
async function registrar(usuarioId, accion, entidad, entidadId, contenido, rol = null) {
  const entry = {
    timestamp: getLocalTimestamp(),
    usuario_id: usuarioId,
    rol,
    action: accion,
    entidad: entidad,
    entidad_id: entidadId,
    metadata: contenido,
  };

  writeToConsole(entry);
  await writeToFile(entry);
  await writeToDB(entry);
}

/**
 * Registra eventos específicos de seguridad (Login, Logout, Bloqueos).
 * Antepone el prefijo SECURITY_ a la acción.
 * @param {string} action - Evento de seguridad (ej: LOGIN_SUCCESS).
 * @param {string} ip - Dirección IP de origen de la petición.
 * @param {number|null} userId - ID del usuario involucrado.
 * @param {Object} [metadata={}] - Datos complementarios (ej: user-agent).
 * @param {string|null} [rol=null] - Rol del usuario.
 */
async function logSecurityEvent(action, ip, userId, metadata = {}, rol = null) {
  const entry = {
    timestamp: getLocalTimestamp(),
    usuario_id: userId || null,
    rol,
    action: `SECURITY_${action}`,
    entidad: "auth",
    entidad_id: null,
    metadata: { ip, ...metadata },
  };

  writeToConsole(entry);
  await writeToFile(entry);
  await writeToDB(entry);
}

module.exports = { registrar, logSecurityEvent };

