/**
 * @file usuario.service.js
 * @description Lógica de negocio del módulo de usuarios.
 */

const bcrypt = require("bcryptjs");
const usuarioRepository = require("./usuario.repository");
const seguridadService = require("../seguridad/seguridad.service");
const audit = require("../../utils/auditLogger");
const { NotFoundError, ForbiddenError, ConflictError } = require("../../utils/AppError");

const SALT_ROUNDS = 12;

function normalizeRole(role) {
  return String(role || "").trim().toUpperCase();
}

/** Identifica si un usuario pertenece al rol más alto de seguridad. */
function isSuperUsuario(usuario) {
  return normalizeRole(usuario?.rol) === "SUPERUSUARIO";
}

/** Bloquea acciones sobre cuentas base protegidas. */
function checkSuperProtection(target, action) {
  if (isSuperUsuario(target)) {
    throw new ForbiddenError(`No es posible ${action} sobre una cuenta SUPERUSUARIO protegida.`);
  }
}

/** Lista usuarios con paginación. */
async function findAll(pagination) {
  const [items, total] = await Promise.all([usuarioRepository.findAll(pagination), usuarioRepository.count()]);
  return { items, total };
}

/** Obtiene un usuario por identificador o lanza error si no existe. */
async function findById(id) {
  const usuario = await usuarioRepository.findById(id);
  if (!usuario) throw new NotFoundError("Usuario no encontrado.");
  return usuario;
}

/** 
 * Crea una cuenta de usuario y protege la contraseña mediante hash.
 */
async function create(data, userId, userRole) {
  const existing = await usuarioRepository.findByEmail(data.email);
  if (existing) throw new ConflictError("El correo electrónico ya se encuentra registrado.");

  if (normalizeRole(data.rol) === "SUPERUSUARIO") {
    throw new ForbiddenError("No está permitido crear nuevas cuentas con rol SUPERUSUARIO.");
  }

  const hashedPassword = await bcrypt.hash(data.password, SALT_ROUNDS);
  const id = await usuarioRepository.create({
    ...data,
    rol: normalizeRole(data.rol),
    password: hashedPassword,
  });

  const created = await usuarioRepository.findById(id);
  await audit.registrar(
    userId,
    "CREAR",
    "usuario",
    id,
    { nombre: created.nombre, email: created.email, rol: created.rol },
    userRole,
  );
  return created;
}

/**
 * Actualiza los datos del usuario y conserva la contraseña si no se envía una nueva.
 */
async function update(id, data, userId, userRole) {
  const existing = await usuarioRepository.findById(id);
  if (!existing) throw new NotFoundError("Usuario no encontrado.");

  if (isSuperUsuario(existing) && parseInt(id, 10) !== parseInt(userId, 10)) {
    throw new ForbiddenError("No está permitido modificar otro usuario con rol SUPERUSUARIO.");
  }

  if (data.rol && normalizeRole(data.rol) === "SUPERUSUARIO" && !isSuperUsuario(existing)) {
    throw new ForbiddenError("No está permitido elevar un usuario al rol SUPERUSUARIO.");
  }

  const updateData = { ...data };
  if (updateData.password && updateData.password.trim() !== "") {
    updateData.password = await bcrypt.hash(updateData.password, SALT_ROUNDS);
  } else {
    delete updateData.password;
  }

  if (updateData.rol) {
    updateData.rol = normalizeRole(updateData.rol);
  }

  await usuarioRepository.update(id, updateData);
  if (updateData.rol) {
    await seguridadService.syncUserPrimaryRole(id, updateData.rol);
  }
  const updated = await usuarioRepository.findById(id);
  await audit.registrar(userId, "ACTUALIZAR", "usuario", id, { antes: existing, despues: updated }, userRole);
  return updated;
}

/**
 * Elimina o desactiva un usuario según el rol que ejecuta la operación.
 */
async function remove(id, userRole, userId) {
  const existing = await usuarioRepository.findById(id);
  if (!existing) throw new NotFoundError("Usuario no encontrado.");

  if (userRole === "SUPERUSUARIO") {
    try {
      await usuarioRepository.hardDelete(id);
    } catch (error) {
      if (error?.code === "ER_ROW_IS_REFERENCED_2" || error?.code === "ER_ROW_IS_REFERENCED") {
        throw new ConflictError(
          "Destrucción Abortada: El individuo firma comprobantes fiscales en la historia de la DB. Utilice desactivación manual.",
        );
      }
      throw error;
    }
    await audit.registrar(userId, "ELIMINAR_FISICO", "usuario", id, existing, userRole);
    return { action: "hard_delete" };
  }

  if (userRole === "ADMIN") {
    checkSuperProtection(existing, "eliminar");
    await usuarioRepository.remove(id);
    await audit.registrar(userId, "DESACTIVAR", "usuario", id, existing, userRole);
    return { action: "soft_delete" };
  }

  throw new ForbiddenError("Insurrección Detectada: Carencia absoluta de potestad para expulsar cuentas.");
}

/**
 * Switcher directo y rápido del Flag Booleano de estado Operador (Activo/Baneado).
 */
async function toggleStatus(id, status, userId, userRole) {
  const existing = await usuarioRepository.findById(id);
  if (!existing) throw new NotFoundError("Ficha personal ilocalizable.");

  if (userRole !== "SUPERUSUARIO" && userRole !== "ADMIN") {
    throw new ForbiddenError("Intento de suspensión bloqueado.");
  }

  if (userRole !== "SUPERUSUARIO") {
    checkSuperProtection(existing, "modificar");
  }

  await usuarioRepository.toggleStatus(id, status);
  const updated = await usuarioRepository.findById(id);
  await audit.registrar(userId, "CAMBIAR_ESTADO", "usuario", id, { antes: existing, despues: updated }, userRole);
  return updated;
}

module.exports = { findAll, findById, create, update, remove, toggleStatus };
