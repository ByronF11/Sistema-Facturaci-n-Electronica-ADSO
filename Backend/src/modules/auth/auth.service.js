/**
 * @file auth.service.js
 * @description Capa de lógica de negocio para la seguridad y autenticación.
 * Implementa el flujo de registro, inicio de sesión con políticas de bloqueo,
 * renovación de tokens y gestión de perfiles con RBAC dinámico.
 */

const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const env = require("../../config/environment");
const authRepository = require("./auth.repository");
const seguridadService = require("../seguridad/seguridad.service");
const { logSecurityEvent } = require("../../utils/auditLogger");
const { UnauthorizedError, ForbiddenError, ConflictError, AppError } = require("../../utils/AppError");

// Configuraciones de seguridad para protección contra fuerza bruta
const MAX_ATTEMPTS = 5;
const LOCK_TIME = 15 * 60 * 1000; // 15 minutos
const ADMIN_ROLES = new Set(["ADMIN", "SUPERUSUARIO"]);

/**
 * Normaliza el nombre del rol a mayúsculas y sin espacios.
 * @param {string} role - Rol original.
 * @returns {string} Rol normalizado.
 */
function normalizeRole(role) {
  return String(role || "")
    .trim()
    .toUpperCase();
}

/**
 * Normaliza la dirección IP, manejando el prefijo IPv4-in-IPv6 de Node.js.
 * @param {string} ip - IP cruda de la petición.
 * @returns {string} IP limpia (ej: 127.0.0.1).
 */
function normalizeIp(ip) {
  if (!ip) return "";
  if (ip.startsWith("::ffff:")) {
    return ip.slice(7);
  }
  return ip;
}

/**
 * Genera un Access Token JWT de corta duración para autorización en cada petición.
 * @param {Object} user - Objeto de usuario de la DB.
 * @returns {string} JWT firmado.
 */
function generateAccessToken(user) {
  return jwt.sign(
    { id: user.id, email: user.email, rol: user.rol, almacen_id: user.almacen_id },
    env.jwt.secret,
    { expiresIn: env.jwt.expiresIn },
  );
}

/**
 * Genera un Refresh Token JWT de larga duración para renovación de sesiones.
 * @param {Object} user - Objeto de usuario de la DB.
 * @returns {string} JWT firmado.
 */
function generateRefreshToken(user) {
  return jwt.sign({ id: user.id, type: "refresh" }, env.jwt.secret, { expiresIn: env.jwt.refreshExpiresIn });
}

/**
 * Sanea y enriquece los datos del usuario con los permisos efectivos de la capa de seguridad.
 * Implementa el mapeo de RBAC dinámico si está disponible.
 * @param {Object} user - Datos crudos del usuario.
 * @returns {Promise<Object>} Usuario saneado con roles y permisos operativos.
 */
async function sanitizeUser(user) {
  let roles = [normalizeRole(user.rol)].filter(Boolean);
  let permissions = [];

  try {
    // Intentar obtener roles y permisos dinámicos (RBAC) desde el módulo de seguridad
    const access = await seguridadService.getEffectiveAccess(user.id, user.rol);
    roles = access.roleCodes;
    permissions = access.permissions;
  } catch (_error) {
    // Fallback al rol nominal si la sincronización dinámica no es posible
  }

  return {
    id: user.id,
    nombre: user.nombre,
    email: user.email,
    rol: user.rol,
    roles,
    permissions,
    almacen_id: user.almacen_id,
    activo: user.activo,
    created_at: user.created_at,
    updated_at: user.updated_at,
  };
}

/**
 * Registra un nuevo usuario aplicando restricciones de jerarquía de roles.
 * @param {Object} data - Datos del nuevo usuario.
 * @param {string} [creatorRole] - Rol del usuario que realiza la creación.
 * @returns {Promise<Object>} Tokens y datos del usuario creado.
 */
async function register(data, creatorRole) {
  const existing = await authRepository.findByEmail(data.email);
  if (existing) {
    throw new ConflictError("Lo sentimos, este correo electrónico ya se encuentra registrado.");
  }

  const normalizedRole = normalizeRole(data.rol || "VENDEDOR");

  // Restricciones de creación: Un ADMIN no puede crear SUPERUSUARIOS ni otros ADMINS.
  if (normalizedRole === "SUPERUSUARIO") {
    throw new ForbiddenError("No se permite el registro público o delegación del rol SUPERUSUARIO.");
  }

  const normalizedCreatorRole = normalizeRole(creatorRole);
  if (normalizedCreatorRole === "ADMIN" && (normalizedRole === "ADMIN" || normalizedRole === "SUPERUSUARIO")) {
    throw new ForbiddenError("Un administrador no tiene privilegios para crear usuarios con rangos iguales o superiores.");
  }

  const passwordHash = await bcrypt.hash(data.password, 10);
  const userId = await authRepository.createUser({
    nombre: data.nombre,
    email: data.email,
    passwordHash,
    rol: normalizedRole,
  });

  const user = await authRepository.findById(userId);

  // Sincronizar el usuario con la matriz de seguridad por defecto para su rol principal
  await seguridadService.syncUserPrimaryRole(user.id, user.rol);

  const accessToken = generateAccessToken(user);
  const refreshToken = generateRefreshToken(user);

  // Almacenar el hash del Refresh Token para validación de sesión segura
  const hashedRefresh = await bcrypt.hash(refreshToken, 10);
  await authRepository.updateRefreshToken(user.id, hashedRefresh);

  return {
    accessToken,
    refreshToken,
    user: await sanitizeUser(user),
  };
}

/**
 * Procesa el inicio de sesión validando credenciales, estados de cuenta, bloqueos y restricciones de red.
 * Registra eventos de seguridad para auditoría en cada paso (éxito/fracaso).
 * @param {string} email - Correo del usuario.
 * @param {string} password - Contraseña en texto plano.
 * @param {Object} [context] - Metadatos de la petición (IP, User Agent).
 * @returns {Promise<Object>} Resultado de la autenticación con tokens y datos de usuario.
 */
async function login(email, password, context = {}) {
  const user = await authRepository.findByEmail(email);

  // 1. Validar existencia del usuario
  if (!user) {
    await logSecurityEvent("LOGIN_FAIL_USER_NOT_FOUND", context.ip, null, {
      email,
      user_agent: context.userAgent || null,
    }, null);
    throw new UnauthorizedError("Las credenciales proporcionadas no son válidas.");
  }

  // 2. Validar estado operativo de la cuenta
  if (!user.activo) {
    await logSecurityEvent("LOGIN_FAIL_USER_INACTIVE", context.ip, user.id, {
      email,
      user_agent: context.userAgent || null,
    }, user.rol);
    throw new ForbiddenError("Su cuenta ha sido desactivada. Contacte con soporte técnico.");
  }

  // 3. Validar si la cuenta está bloqueada temporalmente por fuerza bruta
  if (user.lock_until && new Date(user.lock_until) > new Date()) {
    const remaining = Math.ceil((new Date(user.lock_until) - new Date()) / 60000);
    await logSecurityEvent("LOGIN_FAIL_USER_LOCKED", context.ip, user.id, {
      email,
      user_agent: context.userAgent || null,
      minutes_remaining: remaining,
    }, user.rol);
    throw new AppError(`Cuenta bloqueada temporalmente por seguridad. Intente en ${remaining} minuto(s).`, 423);
  }

  // 4. Validar integridad de la contraseña
  const passwordValid = await bcrypt.compare(password, user.password || "");

  if (!passwordValid) {
    const attempts = (user.login_attempts || 0) + 1;

    // Gestionar bloqueo si se alcanza el umbral de intentos fallidos
    if (attempts >= MAX_ATTEMPTS) {
      const lockUntil = new Date(Date.now() + LOCK_TIME);
      await authRepository.updateLock(user.id, attempts, lockUntil);
      await logSecurityEvent("LOGIN_FAIL_LOCKED", context.ip, user.id, {
        email,
        user_agent: context.userAgent || null,
        attempts,
      }, user.rol);
      throw new AppError("Cuenta bloqueada por demasiados intentos fallidos. Intente en 15 minutos.", 423);
    }

    await authRepository.updateAttempts(user.id, attempts);
    await logSecurityEvent("LOGIN_FAIL_INVALID_PASSWORD", context.ip, user.id, {
      email,
      user_agent: context.userAgent || null,
      attempts,
    }, user.rol);
    throw new UnauthorizedError("Las credenciales proporcionadas no son válidas.");
  }

  // 5. Aplicar Whitelist de IP para perfiles administrativos (Seguridad Reforzada)
  const normalizedRole = normalizeRole(user.rol);
  if (ADMIN_ROLES.has(normalizedRole)) {
    const ip = normalizeIp(context.ip);
    const whitelist = new Set(env.security.adminIpWhitelist.map(normalizeIp));
    if (!whitelist.has(ip)) {
      await logSecurityEvent("LOGIN_FAIL_IP_RESTRICTED", context.ip, user.id, {
        email,
        user_agent: context.userAgent || null,
      }, user.rol);
      throw new ForbiddenError("Acceso restringido: Se requiere conexión desde una red autorizada para este perfil.");
    }
  }

  // 6. Éxito: Limpiar historial de reintentos y emitir sesión
  await authRepository.resetAttempts(user.id);

  const accessToken = generateAccessToken(user);
  const refreshToken = generateRefreshToken(user);

  // Almacenar el hash del Refresh Token para asegurar que solo la última sesión sea renovable
  const hashedRefresh = await bcrypt.hash(refreshToken, 10);
  await authRepository.updateRefreshToken(user.id, hashedRefresh);

  await logSecurityEvent("LOGIN_SUCCESS", context.ip, user.id, {
    email,
    user_agent: context.userAgent || null,
  }, user.rol);

  return {
    accessToken,
    refreshToken,
    user: await sanitizeUser(user),
  };
}

/**
 * Renueva los tokens de sesión utilizando un Refresh Token.
 * Valida la autenticidad del token contra el hash persistido en la DB.
 * @param {string} refreshToken - Token de refresco actual.
 * @returns {Promise<Object>} Nuevos tokens emitidos.
 */
async function refresh(refreshToken) {
  let decoded;

  try {
    decoded = jwt.verify(refreshToken, env.jwt.secret);
  } catch (_err) {
    throw new UnauthorizedError("Token de sesión expirado o inválido. Inicie sesión nuevamente.");
  }

  if (decoded.type !== "refresh") {
    throw new UnauthorizedError("Estructura de token de sesión no válida.");
  }

  // Verificar integridad de la sesión en DB
  const storedHash = await authRepository.getRefreshToken(decoded.id);
  if (!storedHash) {
    throw new UnauthorizedError("No existe una sesión activa para este token.");
  }

  const valid = await bcrypt.compare(refreshToken, storedHash);
  if (!valid) {
    throw new UnauthorizedError("El token de sesión no coincide con la última sesión iniciada.");
  }

  const user = await authRepository.findById(decoded.id);
  if (!user || !user.activo) {
    throw new ForbiddenError("Su cuenta no está disponible actualmente.");
  }

  const newAccessToken = generateAccessToken(user);
  const newRefreshToken = generateRefreshToken(user);

  const hashedRefresh = await bcrypt.hash(newRefreshToken, 10);
  await authRepository.updateRefreshToken(user.id, hashedRefresh);

  return {
    accessToken: newAccessToken,
    refreshToken: newRefreshToken,
  };
}

/**
 * Invalida la sesión persistida del usuario (Logout).
 * @param {number|string} userId - ID del usuario.
 */
async function logout(userId) {
  await authRepository.clearRefreshToken(userId);
}

/**
 * Obtiene el perfil actual de un usuario autenticado y sus permisos operativos.
 * @param {number|string} userId - ID del usuario.
 * @returns {Promise<Object>} Usuario saneado con permisos.
 */
async function getProfile(userId) {
  const user = await authRepository.findById(userId);

  if (!user) {
    throw new UnauthorizedError("Usuario no encontrado en el sistema.");
  }

  return sanitizeUser(user);
}

module.exports = {
  register,
  login,
  refresh,
  logout,
  getProfile,
};
