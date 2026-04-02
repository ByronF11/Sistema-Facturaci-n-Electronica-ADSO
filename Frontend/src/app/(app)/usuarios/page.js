/**
 * @file page.js
 * @description Gestión administrativa de usuarios.
 * Centraliza altas, cambios de estado, asignación de roles y consulta de acceso efectivo.
 */

"use client";

import { useState, useEffect, useMemo, Suspense } from "react";
import { apiFetch } from "@/lib/api";
import { decodeAccessToken } from "@/lib/auth";
import { useSearchParams } from "next/navigation";

const ROLE_WEIGHTS = {
  SUPERUSUARIO: 100,
  ADMIN: 80,
  AUDITOR: 60,
  CONTADOR: 40,
  VENDEDOR: 20,
};

const ROLE_BADGES = {
  SUPERUSUARIO: "bg-purple-100 text-purple-700 border-purple-200",
  ADMIN: "bg-blue-100 text-blue-700 border-blue-200",
  VENDEDOR: "bg-emerald-100 text-emerald-700 border-emerald-200",
  AUDITOR: "bg-amber-100 text-amber-700 border-amber-200",
  CONTADOR: "bg-cyan-100 text-cyan-700 border-cyan-200",
};

/**
 * Devuelve el tono visual asociado al rol operativo.
 *
 * @param {string} role
 * @returns {string}
 */
function roleBadgeTone(role) {
  return ROLE_BADGES[(role || "").toString().trim().toUpperCase()] || "bg-slate-100 text-slate-600 border-slate-200";
}

/**
 * Traduce el rol a una etiqueta ejecutiva de nivel de acceso.
 *
 * @param {string} role
 * @returns {string}
 */
function roleLevelLabel(role) {
  const normalized = (role || "").toString().trim().toUpperCase();
  if (normalized === "SUPERUSUARIO") return "Nivel crítico";
  if (normalized === "ADMIN") return "Nivel alto";
  if (normalized === "AUDITOR") return "Nivel control";
  if (normalized === "CONTADOR") return "Nivel financiero";
  if (normalized === "VENDEDOR") return "Nivel operativo";
  return "Nivel personalizado";
}

export default function UsuariosPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center text-slate-500">Cargando módulo de usuarios...</div>}>
      <UsuariosContent />
    </Suspense>
  );
}

function UsuariosContent() {
  const searchParams = useSearchParams();
  const rolFilter = searchParams.get("rol");

  const [usuarios, setUsuarios] = useState([]);
  const [almacenes, setAlmacenes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [currentUser, setCurrentUser] = useState({ id: null, rol: "" });
  const [togglingId, setTogglingId] = useState(null);

  const [showModal, setShowModal] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [formData, setFormData] = useState({
    nombre: "",
    email: "",
    rol: "",
    almacen_id: "",
    password: "",
    confirmPassword: "",
  });
  const [showPassword, setShowPassword] = useState(false);
  const [modalLoading, setModalLoading] = useState(false);
  const [modalError, setModalError] = useState(null);
  const [fieldErrors, setFieldErrors] = useState({});

  const [userToDelete, setUserToDelete] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [rolesCatalog, setRolesCatalog] = useState([]);
  const [assignmentUser, setAssignmentUser] = useState(null);
  const [assignedRoles, setAssignedRoles] = useState([]);
  const [selectedRoleIds, setSelectedRoleIds] = useState([]);
  const [principalRoleId, setPrincipalRoleId] = useState(null);
  const [assignmentLoading, setAssignmentLoading] = useState(false);
  const [assignmentSaving, setAssignmentSaving] = useState(false);
  const [assignmentError, setAssignmentError] = useState(null);
  const [effectiveAccessUser, setEffectiveAccessUser] = useState(null);
  const [effectiveAccessData, setEffectiveAccessData] = useState(null);
  const [effectiveAccessLoading, setEffectiveAccessLoading] = useState(false);
  const [effectiveAccessError, setEffectiveAccessError] = useState(null);

  const [toast, setToast] = useState(null);
  const usersTableGrid = "grid-cols-[25%_24%_19%_12%_20%]";

  const showToast = (message, type = "success") => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  };

  const superusersCount = useMemo(() => {
    return usuarios.filter((u) => (u.rol || "").toString().toUpperCase() === "SUPERUSUARIO").length;
  }, [usuarios]);

  useEffect(() => {
    const payload = decodeAccessToken();
    if (payload) {
      const rawRol = (payload.rol || payload.role || "").toString().trim().toUpperCase();
      const rawId = payload.id || payload.sub || null;
      setCurrentUser({ id: rawId, rol: rawRol });
    }
    fetchUsuarios();
    fetchAlmacenes();
    fetchRolesCatalog();
  }, []);

  const fetchAlmacenes = async () => {
    try {
      const response = await apiFetch("/almacenes");
      const items = response?.data?.items ?? response?.data ?? [];
      setAlmacenes(Array.isArray(items) ? items : []);
    } catch (err) {
      console.error("Error fetching almacenes:", err);
    }
  };

  const fetchUsuarios = async () => {
    setLoading(true);
    try {
      const response = await apiFetch("/usuarios");
      const items = response?.data?.items ?? response?.data ?? response ?? [];
      const list = Array.isArray(items) ? items : [];
      setUsuarios(list);
    } catch (err) {
      setError(err.message || "Error al cargar usuarios");
    } finally {
      setLoading(false);
    }
  };

  const fetchRolesCatalog = async () => {
    try {
      const response = await apiFetch("/roles");
      const items = response?.data ?? [];
      setRolesCatalog(Array.isArray(items) ? items.filter((role) => role.activo) : []);
    } catch (err) {
      console.error("Error fetching roles catalog:", err);
    }
  };

  const getRoleWeight = (role) => {
    const r = (role || "").toString().trim().toUpperCase();
    return ROLE_WEIGHTS[r] || 0;
  };

  const isSuperUser = (role) => (role || "").toString().trim().toUpperCase() === "SUPERUSUARIO";

  /**
   * Determina si el usuario autenticado puede administrar al usuario objetivo.
   *
   * @param {{ rol?: string }} targetUser
   * @returns {boolean}
   */
  const canManage = (targetUser) => {
    const myRole = (currentUser.rol || "").toUpperCase();
    const targetRole = (targetUser.rol || "").toUpperCase();

    if (!myRole) return false;

    const myWeight = getRoleWeight(myRole);
    const targetWeight = getRoleWeight(targetRole);

    if (isSuperUser(myRole)) return true;

    if (myRole === "ADMIN") return targetWeight < 80;

    return false;
  };

  const handleOpenModal = async (user = null) => {
    setModalError(null);
    setFieldErrors({});
    setShowPassword(false);

    const myRole = (currentUser.rol || "").toUpperCase();
    const canSeePassword = isSuperUser(myRole) || myRole === "ADMIN";

    if (user) {
      try {
        const response = await apiFetch(`/usuarios/${user.id}`);
        user = response?.data || user;
      } catch {
        user = user || {};
      }

      setIsEditing(true);
      setEditingUser(user);
      setFormData({
        nombre: user.nombre || "",
        email: user.email || "",
        rol: (user.rol || "").toString().toUpperCase() || "",
        almacen_id: user.almacen_id || "",
        password: canSeePassword ? user.password || "" : "",
        confirmPassword: canSeePassword ? user.password || "" : "",
      });
    } else {
      setIsEditing(false);
      setEditingUser(null);
      setFormData({
        nombre: "",
        email: "",
        rol: "",
        almacen_id: "",
        password: "",
        confirmPassword: "",
      });
    }
    setShowModal(true);
  };

  const handleCloseModal = () => {
    setShowModal(false);
    setIsEditing(false);
    setEditingUser(null);
    setModalError(null);
    setFieldErrors({});
    setFormData({
      nombre: "",
      email: "",
      rol: "",
      almacen_id: "",
      password: "",
      confirmPassword: "",
    });
  };

  const validateUsername = (name) => {
    const regex = /^[a-zA-Z0-9._ ]+$/;
    return regex.test(name);
  };

  const validatePasswordComplexity = (p) => {
    if (!p) return true; // Si está vacío (en edición), pasa
    const hasMinLength = p.length >= 8;
    const hasUppper = /[A-Z]/.test(p);
    const hasNumber = /[0-9]/.test(p);
    return hasMinLength && hasUppper && hasNumber;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    const isTargetHigherRank = editingUser && getRoleWeight(editingUser.rol) > getRoleWeight(currentUser.rol);
    if (isTargetHigherRank) {
      showToast("No tienes permisos para modificar este usuario (Rango Superior)", "error");
      return;
    }

    if (!validateUsername(formData.nombre)) {
      setModalError(
        "El nombre contiene caracteres no permitidos (solo se permiten letras, números, puntos, guiones y espacios)",
      );
      setFieldErrors({ nombre: true });
      return;
    }

    const isPasswordEmpty = !formData.password;
    if (!editingUser || !isPasswordEmpty) {
      if (!validatePasswordComplexity(formData.password)) {
        setModalError("La contraseña debe tener al menos 8 caracteres, una mayúscula y un número.");
        setFieldErrors({ password: true });
        return;
      }
      if (formData.password !== formData.confirmPassword) {
        setModalError("Las contraseñas no coinciden.");
        setFieldErrors({ confirmPassword: true });
        return;
      }
    }

    setModalLoading(true);
    setModalError(null);
    setFieldErrors({});

    try {
      const payload = { ...formData };
      delete payload.confirmPassword;

      if (editingUser && !payload.password) delete payload.password;
      payload.rol = payload.rol.toUpperCase();

      if (editingUser) {
        await apiFetch(`/usuarios/${editingUser.id}`, {
          method: "PUT",
          body: payload,
        });
        showToast("Usuario actualizado correctamente", "success");
      } else {
        await apiFetch("/auth/register", {
          method: "POST",
          body: payload,
        });
        showToast("Usuario creado correctamente", "success");
      }
      await fetchUsuarios();
      handleCloseModal();
      showToast(isEditing ? "Usuario actualizado correctamente" : "Usuario creado correctamente", "success");
    } catch (err) {
      const errorMessage = err.message || "Error al procesar usuario";
      setModalError(errorMessage);

      if (err.errors) {
        setFieldErrors(err.errors);
      } else if (errorMessage.toLowerCase().includes("email")) {
        setFieldErrors({ email: true });
      } else if (errorMessage.toLowerCase().includes("password") || errorMessage.toLowerCase().includes("contraseña")) {
        setFieldErrors({ password: true });
      }

      if (err.status === 403) {
        showToast(err.message, "error");
      }
    } finally {
      setModalLoading(false);
    }
  };

  const handleToggleStatus = async (user) => {
    if (String(user.id) === String(currentUser.id)) {
      showToast("No puedes inactivar tu propia cuenta", "error");
      return;
    }

    setTogglingId(user.id);
    try {
      await apiFetch(`/usuarios/${user.id}`, {
        method: "PUT",
        body: { activo: !user.activo },
      });
      showToast(`Usuario ${user.activo ? "inactivado" : "activado"} correctamente`, "success");
      fetchUsuarios();
    } catch (err) {
      showToast(err.message || "Error al cambiar estado", "error");
    } finally {
      setTogglingId(null);
    }
  };

  const handleDeleteClick = (user) => {
    if (String(user.id) === String(currentUser.id)) {
      showToast("No puedes eliminar tu propia cuenta", "error");
      return;
    }
    setUserToDelete(user);
  };

  const handleOpenRoleAssignment = async (user) => {
    setAssignmentUser(user);
    setAssignmentLoading(true);
    setAssignmentSaving(false);
    setAssignmentError(null);

    try {
      const [rolesResponse, assignedResponse] = await Promise.all([
        rolesCatalog.length ? Promise.resolve({ data: rolesCatalog }) : apiFetch("/roles"),
        apiFetch(`/usuarios/${user.id}/roles`),
      ]);

      const availableRoles = Array.isArray(rolesResponse?.data) ? rolesResponse.data.filter((role) => role.activo) : [];
      const currentAssigned = Array.isArray(assignedResponse?.data) ? assignedResponse.data : [];
      setRolesCatalog(availableRoles);
      setAssignedRoles(currentAssigned);
      setSelectedRoleIds(currentAssigned.map((role) => Number(role.id)));
      const principal = currentAssigned.find((role) => role.es_principal) || currentAssigned[0] || null;
      setPrincipalRoleId(principal ? Number(principal.id) : null);
    } catch (err) {
      setAssignmentError(err.message || "No se pudieron cargar las asignaciones del usuario.");
    } finally {
      setAssignmentLoading(false);
    }
  };

  const handleCloseRoleAssignment = () => {
    setAssignmentUser(null);
    setAssignedRoles([]);
    setSelectedRoleIds([]);
    setPrincipalRoleId(null);
    setAssignmentLoading(false);
    setAssignmentSaving(false);
    setAssignmentError(null);
  };

  const handleOpenEffectiveAccess = async (user) => {
    setEffectiveAccessUser(user);
    setEffectiveAccessData(null);
    setEffectiveAccessError(null);
    setEffectiveAccessLoading(true);
    try {
      const response = await apiFetch(`/usuarios/${user.id}/acceso-efectivo`);
      setEffectiveAccessData(response?.data ?? null);
    } catch (err) {
      setEffectiveAccessError(err.message || "No se pudo cargar el acceso efectivo del usuario.");
    } finally {
      setEffectiveAccessLoading(false);
    }
  };

  const handleCloseEffectiveAccess = () => {
    setEffectiveAccessUser(null);
    setEffectiveAccessData(null);
    setEffectiveAccessError(null);
    setEffectiveAccessLoading(false);
  };

  const toggleRoleSelection = (roleId) => {
    setSelectedRoleIds((current) => {
      if (current.includes(roleId)) {
        const next = current.filter((id) => id !== roleId);
        if (principalRoleId === roleId) {
          setPrincipalRoleId(next[0] || null);
        }
        return next;
      }

      const next = [...current, roleId];
      if (!principalRoleId) {
        setPrincipalRoleId(roleId);
      }
      return next;
    });
  };

  const handleSaveRoleAssignment = async () => {
    if (!assignmentUser) return;
    if (!selectedRoleIds.length) {
      setAssignmentError("Todo usuario debe conservar al menos un rol asignado.");
      return;
    }

    setAssignmentSaving(true);
    setAssignmentError(null);

    const currentIds = assignedRoles.map((role) => Number(role.id));
    const toAdd = selectedRoleIds.filter((roleId) => !currentIds.includes(roleId));
    const toRemove = currentIds.filter((roleId) => !selectedRoleIds.includes(roleId));

    try {
      for (const roleId of toAdd) {
        await apiFetch(`/usuarios/${assignmentUser.id}/roles`, {
          method: "POST",
          body: { rol_id: roleId, principal: false },
        });
      }

      for (const roleId of toRemove) {
        await apiFetch(`/usuarios/${assignmentUser.id}/roles/${roleId}`, {
          method: "DELETE",
        });
      }

      if (principalRoleId) {
        await apiFetch(`/usuarios/${assignmentUser.id}/roles`, {
          method: "POST",
          body: { rol_id: principalRoleId, principal: true },
        });
      }

      await Promise.all([fetchUsuarios(), fetchRolesCatalog()]);
      showToast("Asignaciones de roles actualizadas correctamente", "success");
      handleCloseRoleAssignment();
    } catch (err) {
      setAssignmentError(err.message || "No se pudieron actualizar los roles del usuario.");
    } finally {
      setAssignmentSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!userToDelete) return;
    setIsDeleting(true);

    try {
      await apiFetch(`/usuarios/${userToDelete.id}`, { method: "DELETE" });
      await fetchUsuarios();
      setUserToDelete(null);
      showToast("Usuario eliminado correctamente", "success");
    } catch (err) {
      showToast(err.message || "Error al eliminar usuario", "error");
    } finally {
      setIsDeleting(false);
    }
  };

  const isFormReadOnly = useMemo(() => {
    if (!isEditing || !editingUser) return false;
    const myWeight = getRoleWeight(currentUser.rol);
    const targetWeight = getRoleWeight(editingUser.rol);
    return targetWeight > myWeight;
  }, [isEditing, editingUser, currentUser.rol]);

  const isRoleChangeLocked = useMemo(() => {
    if (!isEditing || !editingUser) return false;
    const isSelf = String(editingUser.id) === String(currentUser.id);
    const isSuper = isSuperUser(editingUser.rol);
    return isSelf && isSuper && superusersCount === 1;
  }, [isEditing, editingUser, currentUser.id, superusersCount]);

  return (
    <div className="glass-card relative flex h-full flex-col overflow-hidden">
      <header className="z-10 shrink-0 border-b border-slate-200/60 bg-white/40 px-6 py-6 backdrop-blur-xl md:px-10 transition-shadow min-h-[160px] md:min-h-[140px] flex items-center">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between w-full">
          <div>
            <div className="pill w-fit bg-emerald-100 text-emerald-700">Usuarios</div>
            <h1 className="mt-4 text-2xl font-semibold text-slate-900 md:text-3xl">Gestión de usuarios</h1>
            <p className="mt-2 text-sm text-slate-600">Administra el acceso, los roles y el estado de tu equipo.</p>
          </div>
          <button onClick={() => handleOpenModal()} className="cta-button flex items-center justify-center gap-2">
            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
            </svg>
            Nuevo Usuario
          </button>
        </div>
      </header>

      <div className="flex-1 overflow-x-auto bg-slate-100/30">
        <div className="h-full min-w-[1120px] overflow-y-auto px-6 py-6 md:px-10" style={{ scrollbarGutter: "stable" }}>
          <div
            className={`sticky top-0 z-20 grid ${usersTableGrid} items-center rounded-2xl border-2 border-slate-900 bg-blue-100 px-6 py-4 shadow-md backdrop-blur-md`}
          >
            <div className="min-w-0 text-center text-xs font-bold uppercase tracking-wider text-slate-900">
              Nombre Completo
            </div>
            <div className="min-w-0 border-l border-black/35 pl-6 text-center text-xs font-bold uppercase tracking-wider text-slate-900">
              Email
            </div>
            <div className="min-w-0 border-l border-black/35 pl-6 text-center text-xs font-bold uppercase tracking-wider text-slate-900">
              Rol
            </div>
            <div className="min-w-0 border-l border-black/35 pl-6 text-center text-xs font-bold uppercase tracking-wider text-slate-900">
              Estado
            </div>
            <div className="min-w-0 border-l border-black/35 pl-6 text-center text-xs font-bold uppercase tracking-wider text-slate-900">
              Acciones
            </div>
          </div>

          <div className="pt-4">
            {loading ? (
              <div className="flex h-40 flex-col items-center justify-center gap-3">
                <svg
                  className="h-8 w-8 animate-spin text-emerald-600"
                  xmlns="http://www.w3.org/2000/svg"
                  fill="none"
                  viewBox="0 0 24 24"
                >
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                  <path
                    className="opacity-75"
                    fill="currentColor"
                    d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                  ></path>
                </svg>
                <p className="text-sm font-medium text-slate-500">Recuperando usuarios...</p>
              </div>
            ) : error ? (
              <p className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</p>
            ) : (
              <div className="flex flex-col gap-2 pb-10">
                {(rolFilter
                  ? usuarios.filter((u) => u.rol && u.rol.toUpperCase() === rolFilter.toUpperCase())
                  : usuarios
                ).length ? (
                  (rolFilter
                    ? usuarios.filter((u) => u.rol && u.rol.toUpperCase() === rolFilter.toUpperCase())
                    : usuarios
                  ).map((u) => {
                    const isSelf = String(u.id) === String(currentUser.id);
                    const hasPermission = canManage(u);
                    const displayRole = (u.rol || "").toString().toUpperCase();

                    return (
                      <div
                        key={u.id}
                        className={`group grid ${usersTableGrid} items-center rounded-2xl border border-slate-900/30 bg-white px-6 py-4 shadow-sm transition-all duration-300 hover:-translate-y-1 ${!u.activo ? "opacity-60 grayscale-[0.3]" : ""
                          }`}
                      >
                        <div className="min-w-0 text-center text-sm font-medium text-slate-900">
                          <div className="flex items-center gap-2">
                            {u.nombre}
                            {isSelf && (
                              <span className="text-[9px] bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded-md font-bold uppercase tracking-tighter border border-slate-200">
                                Tú
                              </span>
                            )}
                          </div>
                        </div>
                        <div
                          className="min-w-0 border-l border-slate-900/30 pl-6 text-center text-sm text-slate-600"
                          title={u.email}
                        >
                          <span className="block truncate">{u.email}</span>
                        </div>
                        <div className="min-w-0 border-l border-slate-900/30 px-4 text-center">
                          <div className="flex min-w-0 items-center justify-center gap-2">
                            <span
                              className={`inline-flex shrink-0 items-center rounded-full border px-3 py-1 text-[10px] font-extrabold uppercase tracking-tight shadow-sm ${roleBadgeTone(displayRole)}`}
                            >
                              {displayRole}
                            </span>
                            <span className="truncate text-[10px] font-black uppercase tracking-[0.16em] text-slate-400 text-center">
                              {roleLevelLabel(displayRole)}
                            </span>
                          </div>
                        </div>
                        <div className="min-w-0 border-l border-slate-900/30 pl-6 text-center">
                          {u.activo ? (
                            <span className="inline-flex items-center rounded-full bg-emerald-100 border border-emerald-200 px-3 py-1 text-[10px] font-black text-emerald-800 uppercase tracking-widest">
                              Activo
                            </span>
                          ) : (
                            <span className="inline-flex items-center rounded-full bg-rose-100 border border-rose-200 px-3 py-1 text-[10px] font-black text-rose-800 uppercase tracking-widest">
                              Inactivo
                            </span>
                          )}
                        </div>
                        <div className="min-w-0 border-l border-slate-900/30 pl-6">
                          <div className="flex flex-wrap items-center justify-center gap-2">
                            <button
                              onClick={() => handleOpenModal(u)}
                              disabled={!u.activo || !hasPermission}
                              className={`rounded-lg px-3 py-1.5 text-xs font-semibold text-white transition-colors ${u.activo && hasPermission
                                  ? "bg-blue-600 hover:bg-blue-700 shadow-blue-500/20"
                                  : "bg-slate-400 cursor-not-allowed shadow-none"
                                } disabled:opacity-50`}
                              title={
                                !u.activo
                                  ? "No se puede editar un usuario inactivo"
                                  : !hasPermission
                                    ? "No tienes permisos"
                                    : ""
                              }
                            >
                              {isFormReadOnly ? "Ver" : "Editar"}
                            </button>

                            <button
                              onClick={() => handleOpenRoleAssignment(u)}
                              disabled={!hasPermission}
                              className={`rounded-lg px-3 py-1.5 text-xs font-semibold text-white transition-colors ${hasPermission
                                  ? "bg-fuchsia-600 hover:bg-fuchsia-700 shadow-fuchsia-500/20"
                                  : "bg-slate-400 cursor-not-allowed"
                                }`}
                              title={!hasPermission ? "No tienes permisos" : "Gestionar roles asignados"}
                            >
                              Roles
                            </button>

                            <button
                              onClick={() => handleOpenEffectiveAccess(u)}
                              disabled={!hasPermission}
                              className={`rounded-lg px-3 py-1.5 text-xs font-semibold text-white transition-colors ${hasPermission
                                  ? "bg-slate-800 hover:bg-slate-900 shadow-slate-500/20"
                                  : "bg-slate-400 cursor-not-allowed"
                                }`}
                              title={!hasPermission ? "No tienes permisos" : "Ver permisos efectivos"}
                            >
                              Acceso
                            </button>

                            <button
                              onClick={() => handleToggleStatus(u)}
                              disabled={togglingId === u.id || isSelf || !hasPermission}
                              className={`rounded-lg px-3 py-1.5 text-xs font-semibold text-white transition-colors ${u.activo
                                  ? "bg-amber-500 hover:bg-amber-600 shadow-amber-500/20"
                                  : "bg-emerald-600 hover:bg-emerald-700 shadow-emerald-500/20"
                                } ${togglingId === u.id || isSelf || !hasPermission ? "opacity-30 cursor-not-allowed" : ""}`}
                              title={
                                isSelf ? "No puedes inactivarte a ti mismo" : !hasPermission ? "No tienes permisos" : ""
                              }
                            >
                              {togglingId === u.id ? "..." : u.activo ? "Inactivar" : "Activar"}
                            </button>

                            {(isSuperUser(currentUser.rol) || currentUser.rol === "ADMIN") && (
                              <button
                                onClick={() => handleDeleteClick(u)}
                                disabled={isSelf || !hasPermission}
                                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${isSelf || !hasPermission
                                    ? "bg-red-100 text-red-400 cursor-not-allowed opacity-80"
                                    : "bg-red-600 hover:bg-red-700 text-white shadow-red-500/20 shadow-md"
                                  }`}
                                title={
                                  isSelf
                                    ? "No puedes eliminar tu propia cuenta"
                                    : !hasPermission
                                      ? "Protección de jerarquía"
                                      : ""
                                }
                              >
                                Borrar
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <div className="rounded-2xl border border-dashed border-slate-300 py-12 text-center text-sm text-slate-500">
                    No hay usuarios registrados todavía.
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 px-4 py-8 backdrop-blur-[2px]">
          <div className="glass-card w-full max-w-2xl p-8 animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-xl font-semibold text-slate-900">
                  {isFormReadOnly ? "Información del Usuario" : isEditing ? "Editar Usuario" : "Nuevo Usuario"}
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  {isFormReadOnly
                    ? "Solo puedes visualizar este perfil de rango superior."
                    : isEditing
                      ? "Actualiza la información del usuario."
                      : "Completa la información para registrar el usuario."}
                </p>
              </div>
              <button className="ghost-button" type="button" onClick={handleCloseModal}>
                Cerrar
              </button>
            </div>

            <form className="mt-6 grid gap-5" onSubmit={handleSubmit} autoComplete="off">
              <div className="grid gap-4 md:grid-cols-2">
                <label className="block text-sm font-medium text-slate-700">
                  Nombre Completo / Usuario
                  <input
                    type="text"
                    required
                    readOnly={isFormReadOnly}
                    value={formData.nombre || ""}
                    onChange={(e) => {
                      setFormData({ ...formData, nombre: e.target.value });
                      if (fieldErrors.nombre) setFieldErrors({ ...fieldErrors, nombre: false });
                    }}
                    className={`soft-input mt-2 w-full text-slate-950 font-bold placeholder:text-slate-400 placeholder:font-normal ${isFormReadOnly ? "bg-slate-50 text-slate-500 cursor-not-allowed" : ""} ${fieldErrors.nombre ? "border-rose-500 focus:ring-rose-200" : ""}`}
                    placeholder="Ej. Juan Pérez"
                    autoComplete="off"
                  />
                  {fieldErrors.nombre && (
                    <p className="mt-1 text-[10px] text-rose-500 font-bold">Nombre inválido o duplicado</p>
                  )}
                </label>

                <label className="block text-sm font-medium text-slate-700">
                  Email
                  <input
                    type="email"
                    required
                    readOnly={isFormReadOnly}
                    value={formData.email || ""}
                    onChange={(e) => {
                      setFormData({ ...formData, email: e.target.value });
                      if (fieldErrors.email) setFieldErrors({ ...fieldErrors, email: false });
                    }}
                    className={`soft-input mt-2 w-full text-slate-950 font-bold placeholder:text-slate-400 placeholder:font-normal ${isFormReadOnly ? "bg-slate-50 text-slate-500 cursor-not-allowed" : ""} ${fieldErrors.email ? "border-rose-500 focus:ring-rose-200" : ""}`}
                    placeholder="juan@ejemplo.com"
                    autoComplete="off"
                  />
                  {fieldErrors.email && (
                    <p className="mt-1 text-[10px] text-rose-500 font-bold">Email ya registrado o inválido</p>
                  )}
                </label>
              </div>

              <label className="block text-sm font-medium text-slate-700">
                Rol de Usuario
                <select
                  value={formData.rol || ""}
                  disabled={isFormReadOnly || isRoleChangeLocked}
                  required
                  onChange={(e) => setFormData({ ...formData, rol: e.target.value })}
                  className={`soft-input mt-2 w-full text-slate-950 font-bold ${isFormReadOnly || isRoleChangeLocked ? "bg-slate-50 text-slate-500 cursor-not-allowed" : ""}`}
                >
                  <option value="" disabled className="font-normal text-slate-400">
                    Seleccionar Rol...
                  </option>
                  <option value="VENDEDOR">Vendedor</option>
                  <option value="ADMIN">Administrador</option>
                  <option value="AUDITOR">Auditor</option>
                  <option value="CONTADOR">Contador</option>
                  {editingUser && isSuperUser(editingUser.rol) && <option value="SUPERUSUARIO">Superusuario</option>}
                </select>
                {isRoleChangeLocked && (
                  <p className="mt-1 text-[10px] text-amber-600 font-medium italic">
                    * Requerido al menos un SUPERUSUARIO.
                  </p>
                )}
              </label>

              <label className="block text-sm font-medium text-slate-700">
                Almacén / Sede Asignada
                <select
                  value={formData.almacen_id || ""}
                  disabled={isFormReadOnly}
                  onChange={(e) => setFormData({ ...formData, almacen_id: e.target.value })}
                  className={`soft-input mt-2 w-full text-slate-950 font-bold ${isFormReadOnly ? "bg-slate-50 text-slate-500 cursor-not-allowed" : ""}`}
                >
                  <option value="" className="font-normal text-slate-400">
                    Sin almacén asignado
                  </option>
                  {almacenes.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.nombre} ({a.ciudad || "Sede"})
                    </option>
                  ))}
                </select>
                <p className="mt-1 text-[10px] text-slate-500">
                  {formData.rol === "VENDEDOR"
                    ? "* Obligatorio para que el vendedor pueda filtrar su inventario."
                    : "Opcional para roles administrativos."}
                </p>
              </label>

              {!isFormReadOnly && (
                <div className="grid gap-4 md:grid-cols-2">
                  <div className="relative">
                    <label className="block text-sm font-medium text-slate-700">
                      {isEditing && (isSuperUser(currentUser.rol) || currentUser.rol === "ADMIN")
                        ? "Contraseña"
                        : isEditing
                          ? "Nueva Contraseña"
                          : "Contraseña"}
                      <div className="relative mt-2">
                        <input
                          type={showPassword ? "text" : "password"}
                          required={!isEditing}
                          minLength={8}
                          value={formData.password || ""}
                          onChange={(e) => {
                            setFormData({ ...formData, password: e.target.value });
                            if (fieldErrors.password) setFieldErrors({ ...fieldErrors, password: false });
                          }}
                          className={`soft-input w-full pr-12 text-slate-950 font-bold placeholder:text-slate-400 placeholder:font-normal ${fieldErrors.password ? "border-rose-500 focus:ring-rose-200" : ""}`}
                          placeholder={
                            isEditing && (isSuperUser(currentUser.rol) || currentUser.rol === "ADMIN")
                              ? ""
                              : isEditing
                                ? "Vacío para mantener"
                                : "Mínimo 8 caracteres."
                          }
                          autoComplete="new-password"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword(!showPassword)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors"
                        >
                          {showPassword ? (
                            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth="2"
                                d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l18 18"
                              />
                            </svg>
                          ) : (
                            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth="2"
                                d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
                              />
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth="2"
                                d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z"
                              />
                            </svg>
                          )}
                        </button>
                      </div>
                      <p className="mt-1 text-[10px] text-rose-500 font-bold leading-tight">
                        Exigencias: mín. 8 caracteres, una mayúscula y un número.
                      </p>
                    </label>
                  </div>

                  <div className="relative">
                    <label className="block text-sm font-medium text-slate-700">
                      Confirmar Contraseña
                      <input
                        type={showPassword ? "text" : "password"}
                        required={formData.password?.length > 0}
                        value={formData.confirmPassword || ""}
                        onChange={(e) => {
                          setFormData({ ...formData, confirmPassword: e.target.value });
                          if (fieldErrors.confirmPassword) setFieldErrors({ ...fieldErrors, confirmPassword: false });
                        }}
                        className={`soft-input mt-2 w-full text-slate-950 font-bold placeholder:text-slate-400 placeholder:font-normal ${fieldErrors.confirmPassword ? "border-rose-500 focus:ring-rose-200" : ""}`}
                        placeholder="Repite contraseña"
                        autoComplete="new-password"
                      />
                    </label>
                    {formData.password &&
                      formData.confirmPassword &&
                      formData.password !== formData.confirmPassword && (
                        <p className="mt-1 text-[10px] text-rose-500 font-bold">No coinciden</p>
                      )}
                  </div>
                </div>
              )}

              {modalError && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-[11px] font-bold text-rose-600">
                  <div className="flex items-center gap-2">
                    <svg className="h-4 w-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth="2.5"
                        d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
                      />
                    </svg>
                    {modalError}
                  </div>
                </div>
              )}

              <div className="flex flex-wrap gap-3 pt-4 border-t border-slate-100">
                {!isFormReadOnly && (
                  <button
                    className={`cta-button flex-1 ${modalLoading ||
                        !formData.nombre ||
                        !formData.email ||
                        !formData.rol ||
                        (!isEditing && !validatePasswordComplexity(formData.password)) ||
                        (formData.password && formData.password !== formData.confirmPassword)
                        ? "opacity-50 cursor-not-allowed"
                        : ""
                      }`}
                    type="submit"
                    disabled={
                      modalLoading ||
                      !formData.nombre ||
                      !formData.email ||
                      !formData.rol ||
                      (!isEditing && !validatePasswordComplexity(formData.password)) ||
                      (formData.password && formData.password !== formData.confirmPassword)
                    }
                  >
                    {modalLoading ? "Guardando..." : isEditing ? "Actualizar" : "Crear Usuario"}
                  </button>
                )}
                <button
                  className={`ghost-button flex-1 ${isFormReadOnly ? "bg-slate-900 text-white hover:bg-slate-800" : ""}`}
                  type="button"
                  onClick={handleCloseModal}
                >
                  {isFormReadOnly ? "Cerrar" : "Cancelar"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {assignmentUser ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 px-4 py-8 backdrop-blur-[2px]">
          <div className="glass-card w-full max-w-4xl overflow-hidden">
            <div className="h-1.5 w-full bg-fuchsia-600" />
            <div className="p-8">
              <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
                <div>
                  <h2 className="text-2xl font-black uppercase tracking-tight text-slate-900">
                    Roles de {assignmentUser.nombre}
                  </h2>
                  <p className="mt-1 text-sm text-slate-500">
                    Asigna uno o varios roles, y define cuál será el rol principal que el sistema expondrá por defecto.
                  </p>
                </div>
                <button className="ghost-button" type="button" onClick={handleCloseRoleAssignment}>
                  Cerrar
                </button>
              </div>

              {assignmentError ? (
                <div className="mt-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
                  {assignmentError}
                </div>
              ) : null}

              <div className="mt-6 grid max-h-[460px] gap-3 overflow-y-auto pr-2 md:grid-cols-2">
                {(rolesCatalog.length ? rolesCatalog : []).map((role) => {
                  const roleId = Number(role.id);
                  const selected = selectedRoleIds.includes(roleId);
                  const isPrincipal = principalRoleId === roleId;

                  return (
                    <div
                      key={role.id}
                      className={`rounded-2xl border px-4 py-4 transition ${selected ? "border-fuchsia-300 bg-fuchsia-50" : "border-slate-200 bg-white"
                        }`}
                    >
                      <div className="flex items-start gap-3">
                        <input
                          type="checkbox"
                          checked={selected}
                          onChange={() => toggleRoleSelection(roleId)}
                          className="mt-1 h-4 w-4 rounded border-slate-300 text-fuchsia-600"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-sm font-bold text-slate-900">{role.nombre}</p>
                            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-black uppercase tracking-widest text-slate-600">
                              {role.codigo}
                            </span>
                          </div>
                          <p className="mt-2 text-xs text-slate-600">
                            {role.descripcion || "Sin descripcion operativa."}
                          </p>

                          {selected ? (
                            <label className="mt-3 flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                              <input
                                type="radio"
                                name="principal-role"
                                checked={isPrincipal}
                                onChange={() => setPrincipalRoleId(roleId)}
                                className="h-4 w-4 border-slate-300 text-fuchsia-600"
                              />
                              Rol principal
                            </label>
                          ) : null}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {assignmentLoading ? (
                <div className="mt-5 text-sm font-medium text-slate-500">Cargando asignaciones actuales...</div>
              ) : null}

              <div className="mt-6 flex gap-3 border-t border-slate-200 pt-5">
                <button
                  type="button"
                  onClick={handleSaveRoleAssignment}
                  disabled={assignmentLoading || assignmentSaving}
                  className="cta-button flex-1 text-sm uppercase tracking-wider"
                >
                  {assignmentSaving ? "Aplicando..." : "Guardar asignaciones"}
                </button>
                <button
                  type="button"
                  onClick={handleCloseRoleAssignment}
                  className="ghost-button flex-1 text-sm uppercase tracking-wider"
                >
                  Cancelar
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {effectiveAccessUser ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 px-4 py-8 backdrop-blur-[2px]">
          <div className="glass-card w-full max-w-5xl overflow-hidden">
            <div className="h-1.5 w-full bg-slate-900" />
            <div className="p-8">
              <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
                <div>
                  <h2 className="text-2xl font-black uppercase tracking-tight text-slate-900">
                    Acceso efectivo de {effectiveAccessUser.nombre}
                  </h2>
                  <p className="mt-1 text-sm text-slate-500">
                    Vista consolidada de roles activos, rol principal y permisos realmente heredados.
                  </p>
                </div>
                <button className="ghost-button" type="button" onClick={handleCloseEffectiveAccess}>
                  Cerrar
                </button>
              </div>

              {effectiveAccessError ? (
                <div className="mt-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
                  {effectiveAccessError}
                </div>
              ) : null}

              {effectiveAccessLoading ? (
                <div className="mt-8 py-14 text-center text-sm text-slate-500">Calculando acceso efectivo...</div>
              ) : effectiveAccessData ? (
                <>
                  <div className="mt-6 grid gap-4 md:grid-cols-4">
                    <div className="rounded-2xl border border-slate-200 bg-slate-50 px-5 py-4">
                      <div className="text-[10px] font-black uppercase tracking-[0.24em] text-slate-500">
                        Rol principal
                      </div>
                      <div className="mt-2 text-lg font-black text-slate-900">
                        {effectiveAccessData.principal_role?.codigo || "—"}
                      </div>
                    </div>
                    <div className="rounded-2xl border border-blue-200 bg-blue-50 px-5 py-4">
                      <div className="text-[10px] font-black uppercase tracking-[0.24em] text-blue-600">
                        Roles activos
                      </div>
                      <div className="mt-2 text-lg font-black text-slate-900">
                        {effectiveAccessData.roles?.length || 0}
                      </div>
                    </div>
                    <div className="rounded-2xl border border-fuchsia-200 bg-fuchsia-50 px-5 py-4">
                      <div className="text-[10px] font-black uppercase tracking-[0.24em] text-fuchsia-600">
                        Permisos efectivos
                      </div>
                      <div className="mt-2 text-lg font-black text-slate-900">
                        {effectiveAccessData.permissions_count || 0}
                      </div>
                    </div>
                    <div className="rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4">
                      <div className="text-[10px] font-black uppercase tracking-[0.24em] text-amber-600">
                        Rol legacy
                      </div>
                      <div className="mt-2 text-lg font-black text-slate-900">
                        {effectiveAccessData.usuario?.rol_legacy || "—"}
                      </div>
                    </div>
                  </div>

                  <div className="mt-6 grid gap-6 lg:grid-cols-[0.9fr_1.1fr]">
                    <div className="rounded-2xl border border-slate-200 bg-white p-5">
                      <div className="text-[10px] font-black uppercase tracking-[0.24em] text-slate-500">
                        Roles heredados
                      </div>
                      <div className="mt-4 space-y-3">
                        {(effectiveAccessData.roles || []).map((role) => (
                          <div key={role.id} className="rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
                            <div className="flex items-center justify-between gap-3">
                              <div>
                                <div className="flex items-center gap-2">
                                  <span
                                    className={`inline-flex rounded-full border px-2.5 py-1 text-[10px] font-black uppercase tracking-[0.18em] ${roleBadgeTone(role.codigo)}`}
                                  >
                                    {role.codigo}
                                  </span>
                                  {role.es_principal ? (
                                    <span className="inline-flex rounded-full border border-fuchsia-200 bg-fuchsia-100 px-2.5 py-1 text-[10px] font-black uppercase tracking-[0.18em] text-fuchsia-700">
                                      Principal
                                    </span>
                                  ) : null}
                                </div>
                                <div className="mt-2 text-sm font-bold text-slate-900">{role.nombre}</div>
                                <div className="mt-1 text-xs text-slate-500">
                                  {role.descripcion || "Sin descripción operativa."}
                                </div>
                              </div>
                              <div className="text-right text-[10px] font-black uppercase tracking-[0.18em] text-slate-400">
                                {roleLevelLabel(role.codigo)}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="rounded-2xl border border-slate-200 bg-white p-5">
                      <div className="text-[10px] font-black uppercase tracking-[0.24em] text-slate-500">
                        Permisos efectivos
                      </div>
                      <div className="mt-4 max-h-[420px] overflow-y-auto pr-2">
                        {(effectiveAccessData.permissions || []).length ? (
                          <div className="flex flex-wrap gap-2">
                            {effectiveAccessData.permissions.map((permissionCode) => (
                              <span
                                key={permissionCode}
                                className="inline-flex rounded-full border border-slate-200 bg-slate-50 px-3 py-1.5 text-[11px] font-bold text-slate-700"
                              >
                                {permissionCode}
                              </span>
                            ))}
                          </div>
                        ) : (
                          <div className="rounded-xl border border-dashed border-slate-300 px-4 py-8 text-center text-sm text-slate-500">
                            Este usuario no tiene permisos efectivos activos.
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}

      {userToDelete ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 px-4 py-8 backdrop-blur-[2px]">
          <div className="glass-card w-full max-w-sm p-8 animate-in fade-in zoom-in-95 duration-200 text-center">
            <div className="flex justify-center mb-4">
              <div className="bg-red-100 p-3 rounded-full">
                <svg className="h-8 w-8 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2"
                    d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                  />
                </svg>
              </div>
            </div>
            <h2 className="text-xl font-bold text-slate-900">¿Eliminar usuario?</h2>
            <p className="mt-2 text-sm text-slate-600">
              Estás a punto de eliminar a <strong className="text-slate-900">{userToDelete.nombre}</strong>. Esta acción
              borrará sus permisos y accesos de forma permanente.
            </p>
            <div className="mt-6 flex flex-col gap-3">
              <button
                className="w-full rounded-xl bg-red-600 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-red-700 disabled:opacity-50 disabled:cursor-wait shadow-lg shadow-red-500/30"
                onClick={confirmDelete}
                disabled={isDeleting}
              >
                {isDeleting ? "Eliminando..." : "Sí, eliminar permanentemente"}
              </button>
              <button
                className="w-full ghost-button border-slate-200"
                onClick={() => !isDeleting && setUserToDelete(null)}
                disabled={isDeleting}
              >
                Cancelar
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {toast ? (
        <div
          className={`fixed bottom-6 right-6 z-50 rounded-xl px-5 py-3 shadow-[0_10px_40px_-10px_rgba(0,0,0,0.3)] transition-all animate-in slide-in-from-bottom-5 fade-in duration-300 flex items-center gap-3 ${toast.type === "success" ? "bg-emerald-600 text-white" : "bg-rose-600 text-white"}`}
        >
          {toast.type === "success" ? (
            <svg
              className="h-5 w-5 opacity-90"
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <polyline points="20 6 9 17 4 12"></polyline>
            </svg>
          ) : (
            <svg
              className="h-5 w-5 opacity-90"
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <circle cx="12" cy="12" r="10"></circle>
              <line x1="12" y1="8" x2="12" y2="12"></line>
              <line x1="12" y1="16" x2="12.01" y2="16"></line>
            </svg>
          )}
          <span className="text-sm font-semibold">{toast.message}</span>
        </div>
      ) : null}
    </div>
  );
}
