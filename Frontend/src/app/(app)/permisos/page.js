/**
 * @file page.js
 * @description Catálogo administrativo de permisos.
 * Permite consultar y mantener las capacidades atómicas que soportan el modelo RBAC.
 */

"use client";

import { useEffect, useMemo, useState } from "react";
import { apiFetch } from "@/lib/api";
import { decodeAccessToken } from "@/lib/auth";
import { formatLabel } from "@/utils/uiFormatters";

const ALLOWED_ROLES = new Set(["SUPERUSUARIO"]);

export default function PermisosPage() {
  const [permissions, setPermissions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [hasAccess, setHasAccess] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");

  const [showModal, setShowModal] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editingPermission, setEditingPermission] = useState(null);
  const [formData, setFormData] = useState({
    codigo: "",
    nombre: "",
    modulo: "",
    descripcion: "",
    activo: true,
  });
  const [modalError, setModalError] = useState(null);
  const [modalLoading, setModalLoading] = useState(false);

  const [permissionToDelete, setPermissionToDelete] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [toast, setToast] = useState(null);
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
      setError("Solo el superusuario puede mantener el catálogo de permisos.");
      return;
    }

    setHasAccess(true);
    fetchPermissions();
  }, []);

  async function fetchPermissions() {
    setLoading(true);
    setError(null);
    try {
      const response = await apiFetch("/permisos");
      const items = response?.data ?? [];
      setPermissions(Array.isArray(items) ? items : []);
    } catch (err) {
      setError(err.message || "No se pudo cargar el catalogo de permisos.");
    } finally {
      setLoading(false);
    }
  }

  const filteredPermissions = useMemo(() => {
    if (!searchTerm) return permissions;
    const term = searchTerm.toLowerCase();
    return permissions.filter(
      (permission) =>
        permission.nombre?.toLowerCase().includes(term) ||
        permission.codigo?.toLowerCase().includes(term) ||
        permission.modulo?.toLowerCase().includes(term),
    );
  }, [permissions, searchTerm]);

  function openModal(permission = null) {
    setModalError(null);
    if (permission) {
      setIsEditing(true);
      setEditingPermission(permission);
      setFormData({
        codigo: permission.codigo || "",
        nombre: permission.nombre || "",
        modulo: permission.modulo || "",
        descripcion: permission.descripcion || "",
        activo: Boolean(permission.activo),
      });
    } else {
      setIsEditing(false);
      setEditingPermission(null);
      setFormData({
        codigo: "",
        nombre: "",
        modulo: "",
        descripcion: "",
        activo: true,
      });
    }
    setShowModal(true);
  }

  function closeModal() {
    setShowModal(false);
    setIsEditing(false);
    setEditingPermission(null);
    setModalError(null);
    setFormData({
      codigo: "",
      nombre: "",
      modulo: "",
      descripcion: "",
      activo: true,
    });
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setModalLoading(true);
    setModalError(null);

    const payload = {
      codigo: String(formData.codigo || "").trim(),
      nombre: String(formData.nombre || "").trim(),
      modulo: String(formData.modulo || "").trim(),
      descripcion: String(formData.descripcion || "").trim(),
      activo: Boolean(formData.activo),
    };

    try {
      if (isEditing) {
        await apiFetch(`/permisos/${editingPermission.id}`, { method: "PUT", body: payload });
        showToast("Permiso actualizado correctamente");
      } else {
        await apiFetch("/permisos", { method: "POST", body: payload });
        showToast("Permiso creado correctamente");
      }
      await fetchPermissions();
      closeModal();
    } catch (err) {
      setModalError(err.message || "No se pudo guardar el permiso.");
    } finally {
      setModalLoading(false);
    }
  }

  async function confirmDelete() {
    if (!permissionToDelete) return;
    setIsDeleting(true);
    try {
      await apiFetch(`/permisos/${permissionToDelete.id}`, { method: "DELETE" });
      showToast("Permiso inactivado correctamente");
      setPermissionToDelete(null);
      await fetchPermissions();
    } catch (err) {
      showToast(err.message || "No se pudo inactivar el permiso", "error");
    } finally {
      setIsDeleting(false);
    }
  }

  if (!hasAccess && !loading) {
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
          <p className="mt-2 text-sm font-medium text-rose-600">{error}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="glass-card relative flex h-full w-full flex-col overflow-hidden">
      <header className="z-10 shrink-0 border-b border-slate-200/60 bg-white/40 px-6 py-6 backdrop-blur-xl md:px-10">
        <div className="flex w-full flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="pill w-fit bg-sky-100 text-sky-700">Seguridad avanzada</div>
            <h1 className="mt-4 text-2xl font-semibold text-slate-900 md:text-3xl">Catalogo de permisos</h1>
            <p className="mt-2 text-sm text-slate-600">
              Define las capacidades atómicas que luego podrás asignar a cada rol desde la matriz de seguridad.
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
                placeholder="Buscar permiso..."
                value={searchTerm}
                onChange={(event) => setSearchTerm(event.target.value)}
                className="soft-input h-11 min-w-[220px] !pl-10 text-sm text-slate-900"
              />
            </div>
            <button
              onClick={() => openModal()}
              className="cta-button flex h-11 items-center justify-center gap-2 px-6 text-sm"
            >
              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
              </svg>
              Nuevo permiso
            </button>
          </div>
        </div>
      </header>

      <div className="flex-1 overflow-x-auto scrollbar-thin scrollbar-thumb-slate-300 scrollbar-track-transparent rounded-3xl bg-slate-100/30">
        <div className="min-w-[1290px] px-6 pb-10 md:px-10">
          <table className="w-full table-fixed border-separate border-spacing-y-2">
            <colgroup>
              <col style={{ width: "330px" }} />
              <col style={{ width: "290px" }} />
              <col style={{ width: "170px" }} />
              <col style={{ width: "170px" }} />
              <col style={{ width: "110px" }} />
              <col style={{ width: "220px" }} />
            </colgroup>
            <thead>
              <tr className="sticky top-0 z-30">
                <th colSpan={6} className="p-0">
                  <div className="grid grid-cols-[340px_300px_175px_180px_110px_220px] items-center rounded-2xl bg-blue-100 py-4 border-2 border-slate-900 shadow-md divide-x divide-black/50 text-xs font-bold uppercase tracking-wider text-slate-500 whitespace-nowrap">
                    <span className="text-center">Permiso</span>
                    <span className="text-center">Codigo</span>
                    <span className="text-center">Modulo</span>
                    <span className="text-center">Estado</span>
                    <span className="text-center">Roles</span>
                    <span className="text-center">Acciones</span>
                  </div>
                </th>
              </tr>
            </thead>
            <tbody className="before:block before:h-2">
              {loading ? (
                <tr>
                  <td colSpan="6" className="py-20 text-center">
                    <div className="flex flex-col items-center gap-4 animate-pulse">
                      <div className="h-10 w-10 rounded-full border-4 border-slate-100 border-t-sky-500 animate-spin"></div>
                      <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                        Sincronizando Catálogo...
                      </span>
                    </div>
                  </td>
                </tr>
              ) : error ? (
                <tr>
                  <td colSpan="6" className="py-10 text-center">
                    <p className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 mx-auto max-w-md">
                      {error}
                    </p>
                  </td>
                </tr>
              ) : filteredPermissions.length === 0 ? (
                <tr>
                  <td
                    colSpan="6"
                    className="py-32 text-center text-[10px] font-black text-slate-400 uppercase tracking-[0.3em] border-2 border-dashed border-slate-200 rounded-3xl"
                  >
                    No se encontraron permisos.
                  </td>
                </tr>
              ) : (
                filteredPermissions.map((permission) => (
                  <tr
                    key={permission.id}
                    className={`group transition-all duration-300 hover:-translate-y-1 whitespace-nowrap ${!permission.activo ? "opacity-70" : ""}`}
                  >
                    <td className="px-6 py-2 bg-white border-y border-l border-slate-900/30 rounded-l-2xl text-center align-middle">
                      <div className="flex flex-col items-center">
                        <span className="max-w-[280px] truncate text-sm font-semibold text-slate-900">
                          {permission.nombre}
                        </span>
                        <span
                          className="mt-0.5 max-w-[280px] truncate text-[10px] text-slate-400 font-bold"
                          title={permission.descripcion || "Sin descripcion operativa."}
                        >
                          {permission.descripcion || "Sin descripcion operativa."}
                        </span>
                      </div>
                    </td>
                    <td className="px-6 py-2 bg-white border-y border-slate-900/30 text-center relative before:content-[''] before:absolute before:left-0 before:top-1/2 before:-translate-y-1/2 before:h-6 before:w-px before:bg-slate-900/30 align-middle">
                      <span className="block truncate text-sm font-black text-slate-800" title={permission.codigo}>
                        {formatLabel(permission.codigo)}
                      </span>
                    </td>
                    <td className="px-6 py-2 bg-white border-y border-slate-900/30 text-center relative before:content-[''] before:absolute before:left-0 before:top-1/2 before:-translate-y-1/2 before:h-6 before:w-px before:bg-slate-900/30 align-middle">
                      <span className="text-xs font-bold uppercase tracking-[0.18em] text-sky-700">
                        {permission.modulo}
                      </span>
                    </td>
                    <td className="px-6 py-2 bg-white border-y border-slate-900/30 text-center relative before:content-[''] before:absolute before:left-0 before:top-1/2 before:-translate-y-1/2 before:h-6 before:w-px before:bg-slate-900/30 align-middle">
                      <div className="flex flex-col items-center">
                        <span
                          className={`text-xs font-black uppercase tracking-[0.18em] ${permission.activo ? "text-emerald-700" : "text-slate-500"}`}
                        >
                          {permission.activo ? "Activo" : "Inactivo"}
                        </span>
                        {permission.protegido ? (
                          <span className="mt-0.5 text-[9px] font-bold uppercase tracking-[0.16em] text-amber-700">
                            Base
                          </span>
                        ) : null}
                      </div>
                    </td>
                    <td className="px-6 py-2 bg-white border-y border-slate-900/30 text-center relative before:content-[''] before:absolute before:left-0 before:top-1/2 before:-translate-y-1/2 before:h-6 before:w-px before:bg-slate-900/30 align-middle">
                      <span className="text-sm font-black text-slate-900">{permission.roles_count ?? 0}</span>
                    </td>
                    <td className="px-6 py-2 bg-white border-y border-r border-slate-900/30 rounded-r-2xl text-center relative before:content-[''] before:absolute before:left-0 before:top-1/2 before:-translate-y-1/2 before:h-6 before:w-px before:bg-slate-900/30 align-middle">
                      <div className="flex items-center justify-center gap-2">
                        <button
                          onClick={() => openModal(permission)}
                          className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:border-blue-300 hover:text-blue-700 hover:bg-blue-50"
                        >
                          Editar
                        </button>
                        <button
                          onClick={() => setPermissionToDelete(permission)}
                          disabled={permission.protegido || !permission.activo}
                          className={`rounded-lg border px-3 py-1.5 text-xs font-semibold ${permission.protegido || !permission.activo
                              ? "cursor-not-allowed border-transparent text-slate-300"
                              : "border-slate-300 text-slate-500 transition hover:border-rose-300 hover:text-rose-700 hover:bg-rose-50"
                            }`}
                        >
                          Inactivar
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showModal ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 px-4 py-8 backdrop-blur-[2px]">
          <div className="glass-card w-full max-w-xl overflow-hidden">
            <div className={`h-1.5 w-full ${isEditing ? "bg-blue-600" : "bg-sky-500"}`} />
            <div className="p-8">
              <div className="flex items-start justify-between">
                <div>
                  <h2 className="text-2xl font-black uppercase tracking-tight text-slate-900">
                    {isEditing ? "Editar permiso" : "Nuevo permiso"}
                  </h2>
                  <p className="mt-1 text-sm text-slate-500">
                    Registra una capacidad reutilizable y mantenla ordenada por modulo para facilitar la asignacion.
                  </p>
                </div>
                <button type="button" onClick={closeModal} className="ghost-button">
                  Cerrar
                </button>
              </div>

              <form className="mt-8 grid gap-5" onSubmit={handleSubmit}>
                <div className="grid gap-5 md:grid-cols-2">
                  <label className="block text-sm font-bold uppercase tracking-wider text-slate-700">
                    Codigo del permiso
                    <input
                      type="text"
                      required
                      value={formData.codigo}
                      disabled={Boolean(editingPermission?.protegido)}
                      onChange={(event) => setFormData((current) => ({ ...current, codigo: event.target.value }))}
                      className={`soft-input mt-2 h-11 w-full text-slate-950 ${editingPermission?.protegido ? "cursor-not-allowed bg-slate-50 text-slate-500" : ""}`}
                      placeholder="Ej. seguridad.roles.read"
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
                      placeholder="Ej. Leer roles"
                    />
                  </label>
                </div>

                <label className="block text-sm font-bold uppercase tracking-wider text-slate-700">
                  Modulo
                  <input
                    type="text"
                    required
                    value={formData.modulo}
                    onChange={(event) => setFormData((current) => ({ ...current, modulo: event.target.value }))}
                    className="soft-input mt-2 h-11 w-full text-slate-950"
                    placeholder="Ej. seguridad"
                  />
                </label>

                <label className="block text-sm font-bold uppercase tracking-wider text-slate-700">
                  Descripcion operativa
                  <textarea
                    rows={4}
                    value={formData.descripcion}
                    onChange={(event) => setFormData((current) => ({ ...current, descripcion: event.target.value }))}
                    className="soft-input mt-2 w-full resize-none text-slate-950"
                    placeholder="Describe claramente que habilita este permiso."
                  />
                </label>

                <label className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm font-semibold text-slate-700">
                  <input
                    type="checkbox"
                    checked={Boolean(formData.activo)}
                    disabled={Boolean(editingPermission?.protegido)}
                    onChange={(event) => setFormData((current) => ({ ...current, activo: event.target.checked }))}
                    className="h-4 w-4 rounded border-slate-300 text-sky-600"
                  />
                  Permiso activo y disponible para asignaciones
                </label>

                {modalError ? (
                  <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
                    {modalError}
                  </div>
                ) : null}

                <div className="flex gap-3 border-t border-slate-200 pt-5">
                  <button
                    type="submit"
                    disabled={modalLoading}
                    className="cta-button flex-1 text-sm uppercase tracking-wider"
                  >
                    {modalLoading ? "Guardando..." : isEditing ? "Actualizar permiso" : "Crear permiso"}
                  </button>
                  <button
                    type="button"
                    onClick={closeModal}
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

      {permissionToDelete ? (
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
              <h2 className="mt-5 text-xl font-black uppercase tracking-tight text-slate-900">¿Inactivar permiso?</h2>
              <p className="mt-2 text-sm text-slate-600">
                El permiso <strong className="text-slate-900">{permissionToDelete.nombre}</strong> saldrá de la oferta
                activa para nuevos roles.
              </p>
              <div className="mt-6 flex flex-col gap-3">
                <button
                  type="button"
                  onClick={confirmDelete}
                  disabled={isDeleting}
                  className="rounded-xl bg-rose-600 px-4 py-3 text-sm font-black uppercase tracking-wider text-white transition hover:bg-rose-700 disabled:opacity-50"
                >
                  {isDeleting ? "Inactivando..." : "Sí, inactivar"}
                </button>
                <button
                  type="button"
                  onClick={() => setPermissionToDelete(null)}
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
