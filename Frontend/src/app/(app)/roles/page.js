/**
 * @file page.js
 * @description Gestión administrativa de roles.
 * Permite mantener perfiles de acceso y consultar su matriz de permisos asociada.
 */

"use client";

import { useEffect, useMemo, useState } from "react";
import { apiFetch } from "@/lib/api";
import { decodeAccessToken } from "@/lib/auth";
import { formatDate, formatEmptyState, formatLabel } from "@/utils/uiFormatters";

const ALLOWED_ROLES = new Set(["SUPERUSUARIO"]);

const ROLE_TONE = {
  SUPERUSUARIO: "bg-violet-100 text-violet-700 border-violet-200",
  ADMIN: "bg-blue-100 text-blue-700 border-blue-200",
  AUDITOR: "bg-amber-100 text-amber-700 border-amber-200",
  CONTADOR: "bg-cyan-100 text-cyan-700 border-cyan-200",
  VENDEDOR: "bg-emerald-100 text-emerald-700 border-emerald-200",
};

function badgeTone(roleCode) {
  return ROLE_TONE[String(roleCode || "").toUpperCase()] || "bg-slate-100 text-slate-700 border-slate-200";
}

function formatAuditValue(value) {
  if (value == null || value === "") return "Sin metadatos asociados.";
  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return String(value);
  }
  if (Array.isArray(value)) {
    return value.length ? value.map((item) => formatAuditValue(item)).join(", ") : "[]";
  }
  if (typeof value === "object") {
    const entries = Object.entries(value)
      .filter(([, item]) => item != null && item !== "")
      .map(([key, item]) => {
        if (Array.isArray(item)) {
          return `${formatLabel(key)}: ${item.join(", ")}`;
        }
        if (typeof item === "object") {
          return `${formatLabel(key)}: ${JSON.stringify(item)}`;
        }
        return `${formatLabel(key)}: ${item}`;
      });

    return entries.length ? entries.join(" · ") : "Sin metadatos asociados.";
  }

  return String(value);
}

function formatAuditAction(value) {
  const actionMap = {
    SECURITY_AUDIT: "Auditoría de Seguridad",
    SECURITY_SYNC: "Sincronización de Seguridad",
    CREAR: "Creación de Registro",
    ACTUALIZAR: "Actualización de Registro",
    INACTIVAR: "Inactivación de Registro",
    AUTH: "Autenticación",
  };

  const normalized = String(value || "").trim().toUpperCase();
  return actionMap[normalized] || formatLabel(normalized);
}

function formatAuditEntity(value) {
  const entityMap = {
    auth: "Autenticación",
    rol_permiso: "Matriz de Permisos",
    usuario_rol: "Asignación de Roles",
    permiso: "Permiso",
    rol: "Rol",
  };

  const normalized = String(value || "").trim().toLowerCase();
  return entityMap[normalized] || formatLabel(normalized);
}

function AccessDenied({ message }) {
  return (
    <div className="glass-card relative flex h-full items-center justify-center overflow-hidden p-10">
      <div className="text-center">
        <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-rose-100 shadow-inner">
          <svg className="h-10 w-10 text-rose-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="2.5"
              d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
            />
          </svg>
        </div>
        <h2 className="mt-5 text-2xl font-black uppercase tracking-tight text-rose-800">Seguridad protegida</h2>
        <p className="mt-2 text-sm font-medium text-rose-600">{message}</p>
      </div>
    </div>
  );
}

export default function RolesPage() {
  const [roles, setRoles] = useState([]);
  const [permissions, setPermissions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [hasAccess, setHasAccess] = useState(false);
  const [matrix, setMatrix] = useState({ roles: [], permissions: [], assignments: [] });
  const [securityAudit, setSecurityAudit] = useState([]);

  const [searchTerm, setSearchTerm] = useState("");
  const [showRoleModal, setShowRoleModal] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editingRole, setEditingRole] = useState(null);
  const [formData, setFormData] = useState({
    codigo: "",
    nombre: "",
    descripcion: "",
    activo: true,
  });
  const [roleModalError, setRoleModalError] = useState(null);
  const [roleModalLoading, setRoleModalLoading] = useState(false);

  const [roleToDelete, setRoleToDelete] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const [assignmentRole, setAssignmentRole] = useState(null);
  const [selectedPermissionIds, setSelectedPermissionIds] = useState([]);
  const [currentPermissionIds, setCurrentPermissionIds] = useState([]);
  const [assignmentLoading, setAssignmentLoading] = useState(false);
  const [assignmentError, setAssignmentError] = useState(null);
  const [assignmentSearch, setAssignmentSearch] = useState("");

  const [toast, setToast] = useState(null);
  const rolesTableGrid = "grid-cols-[minmax(0,1fr)_180px_180px_120px_120px_285px]";

  const showToast = (message, type = "success") => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  };

  useEffect(() => {
    const payload = decodeAccessToken();
    const role = String(payload?.rol || payload?.role || "")
      .trim()
      .toUpperCase();

    if (!ALLOWED_ROLES.has(role)) {
      setHasAccess(false);
      setLoading(false);
      setError("Solo el superusuario puede administrar el gobierno de roles.");
      return;
    }

    setHasAccess(true);
    bootstrap();
  }, []);

  async function bootstrap() {
    setLoading(true);
    setError(null);
    try {
      const [rolesResponse, permissionsResponse, matrixResponse, auditResponse] = await Promise.all([
        apiFetch("/roles"),
        apiFetch("/permisos"),
        apiFetch("/roles/matriz"),
        apiFetch("/roles/auditoria?limit=40"),
      ]);
      const roleItems = rolesResponse?.data ?? [];
      const permissionItems = permissionsResponse?.data ?? [];
      const matrixData = matrixResponse?.data ?? { roles: [], permissions: [], assignments: [] };
      const auditItems = auditResponse?.data ?? [];
      setRoles(Array.isArray(roleItems) ? roleItems : []);
      setPermissions(Array.isArray(permissionItems) ? permissionItems : []);
      setMatrix(matrixData);
      setSecurityAudit(Array.isArray(auditItems) ? auditItems : []);
    } catch (err) {
      setError(err.message || "No fue posible cargar la capa de seguridad.");
    } finally {
      setLoading(false);
    }
  }

  const filteredRoles = useMemo(() => {
    if (!searchTerm) return roles;
    const term = searchTerm.toLowerCase();
    return roles.filter(
      (role) =>
        role.nombre?.toLowerCase().includes(term) ||
        role.codigo?.toLowerCase().includes(term) ||
        role.descripcion?.toLowerCase().includes(term),
    );
  }, [roles, searchTerm]);

  const filteredPermissions = useMemo(() => {
    if (!assignmentSearch) return permissions;
    const term = assignmentSearch.toLowerCase();
    return permissions.filter(
      (permission) =>
        permission.nombre?.toLowerCase().includes(term) ||
        permission.codigo?.toLowerCase().includes(term) ||
        permission.modulo?.toLowerCase().includes(term),
    );
  }, [permissions, assignmentSearch]);

  const matrixLookup = useMemo(() => {
    const lookup = new Set();
    (matrix.assignments || []).forEach((item) => {
      lookup.add(`${item.rol_id}:${item.permiso_id}`);
    });
    return lookup;
  }, [matrix]);

  const permissionsByModule = useMemo(() => {
    const groups = new Map();
    (matrix.permissions || []).forEach((permission) => {
      const key = permission.modulo || "general";
      const current = groups.get(key) || [];
      current.push(permission);
      groups.set(key, current);
    });
    return Array.from(groups.entries()).map(([modulo, items]) => ({
      modulo,
      items,
    }));
  }, [matrix]);

  const securitySummary = useMemo(() => {
    const protectedRoles = roles.filter((role) => role.protegido).length;
    const protectedPermissions = permissions.filter((permission) => permission.protegido).length;
    const activeRoles = roles.filter((role) => role.activo).length;
    return {
      totalRoles: roles.length,
      activeRoles,
      protectedRoles,
      totalPermissions: permissions.length,
      protectedPermissions,
      totalAssignments: (matrix.assignments || []).length,
    };
  }, [roles, permissions, matrix]);

  async function openRoleModal(role = null) {
    setRoleModalError(null);
    if (role) {
      setIsEditing(true);
      setEditingRole(role);
      setFormData({
        codigo: role.codigo || "",
        nombre: role.nombre || "",
        descripcion: role.descripcion || "",
        activo: Boolean(role.activo),
      });
    } else {
      setIsEditing(false);
      setEditingRole(null);
      setFormData({
        codigo: "",
        nombre: "",
        descripcion: "",
        activo: true,
      });
    }
    setShowRoleModal(true);
  }

  function closeRoleModal() {
    setShowRoleModal(false);
    setIsEditing(false);
    setEditingRole(null);
    setRoleModalError(null);
    setFormData({
      codigo: "",
      nombre: "",
      descripcion: "",
      activo: true,
    });
  }

  async function handleRoleSubmit(event) {
    event.preventDefault();
    setRoleModalLoading(true);
    setRoleModalError(null);

    const payload = {
      codigo: String(formData.codigo || "")
        .trim()
        .toUpperCase(),
      nombre: String(formData.nombre || "").trim(),
      descripcion: String(formData.descripcion || "").trim(),
      activo: Boolean(formData.activo),
    };

    try {
      if (isEditing) {
        await apiFetch(`/roles/${editingRole.id}`, { method: "PUT", body: payload });
        showToast("Rol actualizado correctamente");
      } else {
        await apiFetch("/roles", { method: "POST", body: payload });
        showToast("Rol creado correctamente");
      }
      await bootstrap();
      closeRoleModal();
    } catch (err) {
      setRoleModalError(err.message || "No se pudo guardar el rol.");
    } finally {
      setRoleModalLoading(false);
    }
  }

  async function confirmDeleteRole() {
    if (!roleToDelete) return;
    setIsDeleting(true);
    try {
      await apiFetch(`/roles/${roleToDelete.id}`, { method: "DELETE" });
      showToast("Rol inactivado correctamente");
      setRoleToDelete(null);
      await bootstrap();
    } catch (err) {
      showToast(err.message || "No se pudo inactivar el rol", "error");
    } finally {
      setIsDeleting(false);
    }
  }

  async function openPermissionAssignment(role) {
    setAssignmentRole(role);
    setAssignmentLoading(true);
    setAssignmentError(null);
    setAssignmentSearch("");
    try {
      const response = await apiFetch(`/roles/${role.id}/permisos`);
      const assigned = Array.isArray(response?.data) ? response.data : [];
      const assignedIds = assigned.map((item) => Number(item.id));
      setCurrentPermissionIds(assignedIds);
      setSelectedPermissionIds(assignedIds);
    } catch (err) {
      setAssignmentError(err.message || "No se pudieron cargar los permisos del rol.");
    } finally {
      setAssignmentLoading(false);
    }
  }

  function closePermissionAssignment() {
    setAssignmentRole(null);
    setSelectedPermissionIds([]);
    setCurrentPermissionIds([]);
    setAssignmentError(null);
    setAssignmentSearch("");
  }

  function togglePermission(permissionId) {
    setSelectedPermissionIds((current) =>
      current.includes(permissionId) ? current.filter((id) => id !== permissionId) : [...current, permissionId],
    );
  }

  async function savePermissionAssignment() {
    if (!assignmentRole) return;
    setAssignmentLoading(true);
    setAssignmentError(null);

    const toAdd = selectedPermissionIds.filter((id) => !currentPermissionIds.includes(id));
    const toRemove = currentPermissionIds.filter((id) => !selectedPermissionIds.includes(id));

    try {
      for (const permissionId of toAdd) {
        await apiFetch(`/roles/${assignmentRole.id}/permisos`, {
          method: "POST",
          body: { permiso_id: permissionId },
        });
      }

      for (const permissionId of toRemove) {
        await apiFetch(`/roles/${assignmentRole.id}/permisos/${permissionId}`, {
          method: "DELETE",
        });
      }

      showToast("Permisos del rol actualizados correctamente");
      await bootstrap();
      closePermissionAssignment();
    } catch (err) {
      setAssignmentError(err.message || "No se pudo actualizar la matriz de permisos.");
    } finally {
      setAssignmentLoading(false);
    }
  }

  if (!hasAccess && !loading) {
    return <AccessDenied message={error} />;
  }

  return (
    <div className="glass-card relative flex h-full w-full flex-col overflow-hidden">
      <header className="z-10 shrink-0 border-b border-slate-200/60 bg-white/40 px-6 py-6 backdrop-blur-xl md:px-10">
        <div className="flex w-full flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="pill w-fit bg-fuchsia-100 text-fuchsia-700">Seguridad avanzada</div>
            <h1 className="mt-4 text-2xl font-semibold text-slate-900 md:text-3xl">Gobierno de roles</h1>
            <p className="mt-2 text-sm text-slate-600">
              Centraliza el catalogo de perfiles, su proteccion y la matriz oficial de acceso del sistema.
            </p>
          </div>
          <div className="flex flex-col gap-4 md:flex-row">
            <div className="relative">
              <svg
                className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                />
              </svg>
              <input
                type="text"
                placeholder="Buscar por nombre o clasificación..."
                value={searchTerm}
                onChange={(event) => setSearchTerm(event.target.value)}
                className="soft-input h-11 min-w-[220px] !pl-10 text-sm text-slate-900"
              />
            </div>
            <button
              onClick={() => openRoleModal()}
              className="cta-button flex h-11 items-center justify-center gap-2 px-6 text-sm"
            >
              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
              </svg>
              Nuevo rol
            </button>
          </div>
        </div>
      </header>

      <div className="flex-1 overflow-x-auto bg-slate-100/30">
        <div className="flex h-full min-w-[980px] flex-col">
          <div className="grid gap-4 px-6 pt-6 md:grid-cols-3 md:px-10">
            <div className="rounded-2xl border border-fuchsia-200 bg-fuchsia-50 px-5 py-4 shadow-sm">
              <div className="text-[10px] font-black uppercase tracking-[0.28em] text-fuchsia-600">Roles activos</div>
              <div className="mt-2 text-3xl font-black text-slate-900">{securitySummary.activeRoles}</div>
              <div className="mt-2 text-xs text-slate-600">{securitySummary.totalRoles} roles totales en catálogo.</div>
            </div>
            <div className="rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4 shadow-sm">
              <div className="text-[10px] font-black uppercase tracking-[0.28em] text-amber-600">Base del sistema</div>
              <div className="mt-2 text-3xl font-black text-slate-900">{securitySummary.protectedRoles}</div>
              <div className="mt-2 text-xs text-slate-600">
                {securitySummary.protectedPermissions} permisos protegidos y bloqueados.
              </div>
            </div>
            <div className="rounded-2xl border border-cyan-200 bg-cyan-50 px-5 py-4 shadow-sm">
              <div className="text-[10px] font-black uppercase tracking-[0.28em] text-cyan-600">Matriz activa</div>
              <div className="mt-2 text-3xl font-black text-slate-900">{securitySummary.totalAssignments}</div>
              <div className="mt-2 text-xs text-slate-600">
                {securitySummary.totalPermissions} permisos listos para auditoría.
              </div>
            </div>
          </div>

          <section className="px-6 pt-6 md:px-10">
            {loading ? (
              <div className="flex h-56 flex-col items-center justify-center gap-3">
                <div className="h-10 w-10 animate-spin rounded-full border-4 border-fuchsia-200 border-t-fuchsia-500" />
                <p className="text-sm font-bold uppercase tracking-widest text-slate-500">Sincronizando roles...</p>
              </div>
            ) : error ? (
              <div className="rounded-2xl border border-rose-200 bg-rose-50 px-5 py-4 text-sm font-medium text-rose-700">
                {error}
              </div>
            ) : (
              <div className="pb-10">
                <div className="overflow-x-hidden pb-2">
                  <div className="w-full">
                    <div
                      className={`sticky top-0 z-20 grid ${rolesTableGrid} w-full items-stretch bg-blue-100 py-4 border-2 border-slate-900 shadow-md divide-x divide-black/50 text-xs font-bold uppercase tracking-wider text-slate-500 whitespace-nowrap`}
                    >
                      <div className="flex min-h-[20px] w-full items-center px-6 text-left">Rol</div>
                      <div className="flex min-h-[20px] w-full items-center justify-center px-6 text-center">
                        Clasificación
                      </div>
                      <div className="flex min-h-[20px] w-full items-center justify-center px-6 text-center">
                        Estado
                      </div>
                      <div className="flex min-h-[20px] w-full items-center justify-center px-6 text-center">
                        Usuarios
                      </div>
                      <div className="flex min-h-[20px] w-full items-center justify-center px-6 text-center">
                        Permisos
                      </div>
                      <div className="flex min-h-[20px] w-full items-center justify-center px-6 text-center">
                        Acciones
                      </div>
                    </div>

                    <div className="pt-2 space-y-2">
                      {filteredRoles.length ? (
                        filteredRoles.map((role) => (
                          <div
                            key={role.id}
                            className={`grid ${rolesTableGrid} w-full items-stretch bg-white transition-all duration-300 hover:-translate-y-1 whitespace-nowrap ${!role.activo ? "opacity-70" : ""
                              }`}
                          >
                            <div className="flex min-h-[92px] w-full items-center bg-white border-y border-l border-slate-900/30 rounded-l-2xl px-6 py-4 text-left">
                              <div className="flex w-full min-w-0 flex-col justify-center">
                                <span className="w-full truncate text-sm font-semibold text-slate-900">
                                  {role.nombre}
                                </span>
                                <span
                                  className="mt-1 w-full truncate text-[10px] text-slate-400 font-bold"
                                  title={role.descripcion || "Sin descripcion operativa."}
                                >
                                  {role.descripcion || "Sin descripción operativa."}
                                </span>
                                <span
                                  className={`mt-1 text-[9px] font-black uppercase tracking-[0.16em] ${role.protegido ? "text-amber-700" : "text-slate-400"}`}
                                >
                                  {role.protegido ? "Base del Sistema" : "Configuración Personalizada"}
                                </span>
                              </div>
                            </div>
                            <div className="relative flex min-h-[92px] w-full items-center justify-center bg-white border-y border-slate-900/30 px-6 py-4 text-center before:absolute before:left-0 before:top-1/2 before:h-6 before:w-px before:-translate-y-1/2 before:bg-slate-900/30">
                              <span className="max-w-full truncate text-sm font-black text-slate-800 uppercase tracking-[0.16em]">
                                {formatLabel(role.codigo)}
                              </span>
                            </div>
                            <div className="relative flex min-h-[92px] w-full items-center justify-center bg-white border-y border-slate-900/30 px-6 py-4 text-center before:absolute before:left-0 before:top-1/2 before:h-6 before:w-px before:-translate-y-1/2 before:bg-slate-900/30">
                              <div className="flex flex-col items-center justify-center">
                                <span
                                  className={`text-xs font-black uppercase tracking-[0.18em] ${role.activo ? "text-emerald-700" : "text-slate-500"
                                    }`}
                                >
                                  {role.activo ? "Activo" : "Inactivo"}
                                </span>
                                {role.protegido ? (
                                  <span className="mt-0.5 text-[9px] font-bold uppercase tracking-[0.16em] text-amber-700">
                                    Base
                                  </span>
                                ) : null}
                              </div>
                            </div>
                            <div className="relative flex min-h-[92px] w-full items-center justify-center bg-white border-y border-slate-900/30 px-6 py-4 text-center before:absolute before:left-0 before:top-1/2 before:h-6 before:w-px before:-translate-y-1/2 before:bg-slate-900/30">
                              <span className="text-sm font-black text-slate-900">{role.usuarios_count ?? 0}</span>
                            </div>
                            <div className="relative flex min-h-[92px] w-full items-center justify-center bg-white border-y border-slate-900/30 px-4 py-4 text-center before:absolute before:left-0 before:top-1/2 before:h-6 before:w-px before:-translate-y-1/2 before:bg-slate-900/30">
                              <span className="text-sm font-black text-slate-900">{role.permisos_count ?? 0}</span>
                            </div>
                            <div className="relative flex min-h-[92px] w-full items-center justify-center bg-white border-y border-r border-slate-900/30 rounded-r-2xl px-6 py-4 text-center before:absolute before:left-0 before:top-1/2 before:h-6 before:w-px before:-translate-y-1/2 before:bg-slate-900/30">
                              <div className="flex flex-nowrap items-center justify-center gap-2">
                                <button
                                  onClick={() => openRoleModal(role)}
                                  disabled={role.protegido}
                                  className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${role.protegido
                                      ? "cursor-not-allowed border-slate-200 text-slate-300"
                                      : "border-slate-300 text-slate-700 hover:border-blue-300 hover:text-blue-700 hover:bg-blue-50"
                                    }`}
                                  title={
                                    role.protegido
                                      ? "Los roles base del sistema están bloqueados para edición"
                                      : "Editar rol"
                                  }
                                >
                                  {role.protegido ? "Bloqueado" : "Editar"}
                                </button>
                                <button
                                  onClick={() => openPermissionAssignment(role)}
                                  disabled={role.protegido}
                                  className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${role.protegido
                                      ? "cursor-not-allowed border-slate-200 text-slate-300"
                                      : "border-slate-300 text-slate-700 hover:border-fuchsia-300 hover:text-fuchsia-700 hover:bg-fuchsia-50"
                                    }`}
                                  title={
                                    role.protegido ? "La matriz de roles base está protegida" : "Gestionar permisos"
                                  }
                                >
                                  Permisos
                                </button>
                                <button
                                  onClick={() => setRoleToDelete(role)}
                                  disabled={role.protegido || !role.activo}
                                  className={`rounded-lg border px-3 py-1.5 text-xs font-semibold ${role.protegido || !role.activo
                                      ? "cursor-not-allowed border-transparent text-slate-300"
                                      : "border-slate-300 text-slate-500 transition hover:border-rose-300 hover:text-rose-700 hover:bg-rose-50/70"
                                    }`}
                                >
                                  Inactivar
                                </button>
                              </div>
                            </div>
                          </div>
                        ))
                      ) : (
                        <div className="rounded-2xl border-2 border-dashed border-slate-300 bg-white/50 py-16 text-center text-sm text-slate-500">
                          {formatEmptyState("No se encontraron roles para los criterios seleccionados.")}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                <div className="mt-4 rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
                  <div className="flex flex-col gap-2 md:flex-row md:items-end md:justify-between">
                    <div>
                      <div className="text-[10px] font-black uppercase tracking-[0.28em] text-fuchsia-600">
                        Matriz de permisos por rol
                      </div>
                      <h2 className="mt-2 text-xl font-black tracking-tight text-slate-900">
                        Lectura ejecutiva de la seguridad
                      </h2>
                      <p className="mt-1 text-sm text-slate-500">
                        Vista cruzada para auditoría: qué rol tiene qué permiso, módulo por módulo.
                      </p>
                    </div>
                  </div>

                  <div className="mt-6 space-y-5">
                    {permissionsByModule.map((group) => (
                      <div key={group.modulo} className="overflow-hidden rounded-2xl border border-slate-200">
                        <div className="border-b border-slate-200 bg-slate-100 px-5 py-3 text-xs font-black uppercase tracking-[0.24em] text-slate-600">
                          {formatLabel(group.modulo)}
                        </div>
                        <div className="overflow-x-auto">
                          <div
                            className="grid min-w-[780px]"
                            style={{
                              gridTemplateColumns: `1.6fr repeat(${(matrix.roles || []).length}, minmax(110px, 1fr))`,
                            }}
                          >
                            <div className="border-b border-slate-200 bg-white px-4 py-3 text-[11px] font-black uppercase tracking-[0.2em] text-slate-500">
                              Permiso
                            </div>
                            {(matrix.roles || []).map((role) => (
                              <div
                                key={`head-${group.modulo}-${role.id}`}
                                className="border-b border-l border-slate-200 bg-white px-3 py-3 text-center text-[11px] font-black uppercase tracking-[0.16em] text-slate-600"
                              >
                                {formatLabel(role.codigo)}
                              </div>
                            ))}
                            {group.items.map((permission) => (
                              <div key={`${group.modulo}-${permission.id}`} className="contents">
                                <div className="border-b border-slate-200 bg-white px-4 py-3">
                                  <div className="text-sm font-bold text-slate-900">{permission.nombre}</div>
                                  <div className="mt-1 text-[11px] text-slate-500">{formatLabel(permission.codigo)}</div>
                                </div>
                                {(matrix.roles || []).map((role) => {
                                  const assigned = matrixLookup.has(`${role.id}:${permission.id}`);
                                  return (
                                    <div
                                      key={`${permission.id}-${role.id}`}
                                      className="border-b border-l border-slate-200 bg-white px-3 py-3 text-center"
                                    >
                                      <span
                                        className={`inline-flex rounded-full px-2.5 py-1 text-[10px] font-black uppercase tracking-[0.18em] ${assigned
                                            ? "border border-emerald-200 bg-emerald-100 text-emerald-700"
                                            : "border border-slate-200 bg-slate-100 text-slate-400"
                                          }`}
                                      >
                                        {assigned ? "Sí" : "No"}
                                      </span>
                                    </div>
                                  );
                                })}
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
                  <div className="text-[10px] font-black uppercase tracking-[0.28em] text-cyan-600">
                    Bitácora de seguridad
                  </div>
                  <h2 className="mt-2 text-xl font-black tracking-tight text-slate-900">Quién cambió qué y cuándo</h2>
                  <p className="mt-1 text-sm text-slate-500">
                    Trazabilidad específica de roles, permisos, asignaciones y eventos de seguridad.
                  </p>

                  <div className="mt-6 space-y-3">
                    {securityAudit.length ? (
                      securityAudit.map((entry) => (
                        <div key={entry.id} className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-4">
                          <div className="flex flex-col gap-2 md:flex-row md:items-start md:justify-between">
                            <div>
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="rounded-full border border-cyan-200 bg-cyan-100 px-2.5 py-1 text-[10px] font-black uppercase tracking-[0.18em] text-cyan-700">
                                  {formatAuditAction(entry.accion)}
                                </span>
                                <span className="rounded-full border border-slate-200 bg-white px-2.5 py-1 text-[10px] font-black uppercase tracking-[0.18em] text-slate-600">
                                  {formatAuditEntity(entry.entidad)}
                                </span>
                              </div>
                              <div className="mt-2 text-sm font-semibold text-slate-900">
                                {entry.usuario_nombre || "Sistema"} {entry.usuario_rol ? `· ${entry.usuario_rol}` : ""}
                              </div>
                              <div className="mt-1 text-xs text-slate-500">
                                {entry.fecha_generado
                                  ? `${formatDate(entry.fecha_generado)} · ${new Intl.DateTimeFormat("es-CO", {
                                    timeStyle: "short",
                                  }).format(new Date(entry.fecha_generado))}`
                                  : "Sin fecha"}
                              </div>
                            </div>
                            <div className="max-w-xl text-xs text-slate-600 md:text-right">
                              {formatAuditValue(entry.contenido_json)}
                            </div>
                          </div>
                        </div>
                      ))
                    ) : (
                      <div className="rounded-2xl border border-dashed border-slate-300 px-4 py-10 text-center text-sm text-slate-500">
                        La bitácora de seguridad aparecerá aquí cuando existan novedades de permisos, roles o asignaciones.
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}
          </section>
        </div>
      </div>

      {showRoleModal ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 px-4 py-8 backdrop-blur-[2px]">
          <div className="glass-card w-full max-w-xl overflow-hidden">
            <div className={`h-1.5 w-full ${isEditing ? "bg-blue-600" : "bg-fuchsia-500"}`} />
            <div className="p-8">
              <div className="flex items-start justify-between">
                <div>
                  <h2 className="text-2xl font-black uppercase tracking-tight text-slate-900">
                    {isEditing ? "Actualizar perfil de acceso" : "Crear perfil de acceso"}
                  </h2>
                  <p className="mt-1 text-sm text-slate-500">
                    Define el perfil, su clasificación funcional y su disponibilidad para la operación.
                  </p>
                </div>
                <button type="button" onClick={closeRoleModal} className="ghost-button">
                  Cerrar
                </button>
              </div>

              <form className="mt-8 grid gap-5" onSubmit={handleRoleSubmit}>
                <div className="grid gap-5 md:grid-cols-2">
                  <label className="block text-sm font-bold uppercase tracking-wider text-slate-700">
                    Clasificación interna
                    <input
                      type="text"
                      required
                      value={formData.codigo}
                      disabled={Boolean(editingRole?.protegido)}
                      onChange={(event) =>
                        setFormData((current) => ({ ...current, codigo: event.target.value.toUpperCase() }))
                      }
                      className={`soft-input mt-2 h-11 w-full text-slate-950 ${editingRole?.protegido ? "cursor-not-allowed bg-slate-50 text-slate-500" : ""}`}
                      placeholder="Ej. JEFE OPERATIVO"
                    />
                  </label>
                  <label className="block text-sm font-bold uppercase tracking-wider text-slate-700">
                    Nombre visible
                    <input
                      type="text"
                      required
                      value={formData.nombre}
                      onChange={(event) => setFormData((current) => ({ ...current, nombre: event.target.value }))}
                      className="soft-input mt-2 h-11 w-full text-slate-950"
                      placeholder="Ej. Jefe de operaciones"
                    />
                  </label>
                </div>

                <label className="block text-sm font-bold uppercase tracking-wider text-slate-700">
                  Descripcion operativa
                  <textarea
                    rows={4}
                    value={formData.descripcion}
                    onChange={(event) => setFormData((current) => ({ ...current, descripcion: event.target.value }))}
                    className="soft-input mt-2 w-full resize-none text-slate-950"
                    placeholder="Describe el alcance operativo de este perfil."
                  />
                </label>

                <label className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-700">
                  <input
                    type="checkbox"
                    checked={Boolean(formData.activo)}
                    disabled={Boolean(editingRole?.protegido)}
                    onChange={(event) => setFormData((current) => ({ ...current, activo: event.target.checked }))}
                    className="h-4 w-4 rounded border-slate-300 text-fuchsia-600"
                  />
                  Perfil activo y disponible para nuevas asignaciones
                </label>

                {roleModalError ? (
                  <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
                    {roleModalError}
                  </div>
                ) : null}

                <div className="flex gap-3 border-t border-slate-200 pt-5">
                  <button
                    type="submit"
                    disabled={roleModalLoading}
                    className="cta-button flex-1 text-sm uppercase tracking-wider"
                  >
                    {roleModalLoading ? "Guardando..." : isEditing ? "Actualizar perfil" : "Crear perfil"}
                  </button>
                  <button
                    type="button"
                    onClick={closeRoleModal}
                    className="ghost-button flex-1 text-sm uppercase tracking-wider"
                  >
                    Cancelar
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      ) : null}

      {assignmentRole ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 px-4 py-8 backdrop-blur-[2px]">
          <div className="glass-card w-full max-w-4xl overflow-hidden">
            <div className="h-1.5 w-full bg-fuchsia-600" />
            <div className="p-8">
              <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
                <div>
                  <h2 className="text-2xl font-black uppercase tracking-tight text-slate-900">
                    Capacidades asignadas a {assignmentRole.nombre}
                  </h2>
                  <p className="mt-1 text-sm text-slate-500">
                    Activa solo las capacidades que este rol debe ejecutar realmente en el sistema.
                  </p>
                </div>
                <div className="flex gap-3">
                  <div className="relative">
                    <svg
                      className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth="2"
                        d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                      />
                    </svg>
                    <input
                      type="text"
                      placeholder="Buscar capacidad..."
                      value={assignmentSearch}
                      onChange={(event) => setAssignmentSearch(event.target.value)}
                      className="soft-input h-11 min-w-[220px] !pl-10 text-sm text-slate-900"
                    />
                  </div>
                  <button type="button" onClick={closePermissionAssignment} className="ghost-button">
                    Cerrar
                  </button>
                </div>
              </div>

              {assignmentError ? (
                <div className="mt-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
                  {assignmentError}
                </div>
              ) : null}

              <div className="mt-6 grid max-h-[460px] gap-3 overflow-y-auto pr-2 md:grid-cols-2">
                {filteredPermissions.map((permission) => {
                  const checked = selectedPermissionIds.includes(Number(permission.id));
                  return (
                    <label
                      key={permission.id}
                      className={`rounded-2xl border px-4 py-4 transition ${checked ? "border-fuchsia-300 bg-fuchsia-50" : "border-slate-200 bg-white"
                        }`}
                    >
                      <div className="flex items-start gap-3">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => togglePermission(Number(permission.id))}
                          className="mt-1 h-4 w-4 rounded border-slate-300 text-fuchsia-600"
                        />
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-sm font-bold text-slate-900">{permission.nombre}</p>
                            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-black uppercase tracking-widest text-slate-600">
                              {formatLabel(permission.modulo)}
                            </span>
                          </div>
                          <p className="mt-1 break-all text-[11px] font-semibold text-slate-500">{formatLabel(permission.codigo)}</p>
                          <p className="mt-2 text-xs text-slate-600">
                            {permission.descripcion || "Sin descripción operativa."}
                          </p>
                        </div>
                      </div>
                    </label>
                  );
                })}
              </div>

              <div className="mt-6 flex gap-3 border-t border-slate-200 pt-5">
                <button
                  type="button"
                  onClick={savePermissionAssignment}
                  disabled={assignmentLoading}
                  className="cta-button flex-1 text-sm uppercase tracking-wider"
                >
                  {assignmentLoading ? "Aplicando..." : "Guardar capacidades"}
                </button>
                <button
                  type="button"
                  onClick={closePermissionAssignment}
                  className="ghost-button flex-1 text-sm uppercase tracking-wider"
                >
                  Cancelar
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {roleToDelete ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 px-4 py-8 backdrop-blur-[2px]">
          <div className="glass-card w-full max-w-sm overflow-hidden text-center">
            <div className="h-1.5 w-full bg-rose-600" />
            <div className="p-8">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-rose-100">
                <svg className="h-8 w-8 text-rose-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2.5"
                    d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                  />
                </svg>
              </div>
              <h2 className="mt-5 text-xl font-black uppercase tracking-tight text-slate-900">¿Inactivar perfil?</h2>
              <p className="mt-2 text-sm text-slate-600">
                El perfil <strong className="text-slate-900">{roleToDelete.nombre}</strong> dejará de estar disponible para
                nuevas asignaciones.
              </p>
              <div className="mt-6 flex flex-col gap-3">
                <button
                  type="button"
                  onClick={confirmDeleteRole}
                  disabled={isDeleting}
                  className="rounded-xl bg-rose-600 px-4 py-3 text-sm font-black uppercase tracking-wider text-white transition hover:bg-rose-700 disabled:opacity-50"
                >
                  {isDeleting ? "Inactivando..." : "Sí, inactivar"}
                </button>
                <button
                  type="button"
                  onClick={() => setRoleToDelete(null)}
                  className="ghost-button"
                  disabled={isDeleting}
                >
                  Cancelar
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {toast ? (
        <div
          className={`fixed bottom-6 right-6 z-50 flex items-center gap-3 rounded-xl border px-5 py-3 text-sm font-semibold text-white shadow-[0_10px_40px_-10px_rgba(0,0,0,0.3)] ${toast.type === "success" ? "border-emerald-500 bg-emerald-600" : "border-rose-500 bg-rose-600"
            }`}
        >
          <span>{toast.message}</span>
        </div>
      ) : null}
    </div>
  );
}
