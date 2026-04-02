/**
 * @file page.js
 * @description Listado estático del catálogo de Impuestos (IVA, ICA, Retenciones).
 * Provee la base paramétrica para los gravámenes del sistema de ventas.
 */

"use client";

import { useState, useEffect, useMemo } from "react";
import { apiFetch } from "@/lib/api";
import { decodeAccessToken } from "@/lib/auth";

export default function ImpuestosPage() {
  const [impuestos, setImpuestos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [currentUser, setCurrentUser] = useState({ id: null, rol: "" });
  const [hasAccess, setHasAccess] = useState(false);

  const [searchTerm, setSearchTerm] = useState("");

  const [showModal, setShowModal] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [formData, setFormData] = useState({
    nombre: "",
    porcentaje: "",
    tipo: "",
  });

  const [modalLoading, setModalLoading] = useState(false);
  const [modalError, setModalError] = useState(null);

  const [itemToDelete, setItemToDelete] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const [toast, setToast] = useState(null);

  const showToast = (message, type = "success") => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  };

  useEffect(() => {
    let userRole = "";
    const payload = decodeAccessToken();
    if (payload) {
      userRole = (payload.rol || payload.role || "").toString().trim().toUpperCase();
      const rawId = payload.id || payload.sub || null;
      setCurrentUser({ id: rawId, rol: userRole });
    }

    const allowedRoles = ["ADMIN", "CONTADOR", "SUPERUSUARIO"];
    if (allowedRoles.includes(userRole)) {
      setHasAccess(true);
      fetchImpuestos();
    } else {
      setHasAccess(false);
      setLoading(false);
      setError(
        "Permisos Insuficientes: No tienes autorización para gestionar los impuestos. Contacta con un Superusuario.",
      );
    }
  }, []);

  const fetchImpuestos = async () => {
    setLoading(true);
    try {
      const response = await apiFetch("/impuestos");
      const items = response?.data?.items ?? response?.data ?? response ?? [];
      const list = Array.isArray(items) ? items : [];
      setImpuestos(list);
    } catch (err) {
      setError(err.message || "Error al cargar los impuestos de la base de datos.");
    } finally {
      setLoading(false);
    }
  };

  const filteredItems = useMemo(() => {
    if (!searchTerm) return impuestos;
    return impuestos.filter((imp) => imp.nombre?.toLowerCase().includes(searchTerm.toLowerCase()));
  }, [impuestos, searchTerm]);

  const handleOpenModal = async (impuesto = null) => {
    setModalError(null);
    if (impuesto) {
      try {
        const response = await apiFetch(`/impuestos/${impuesto.id}`);
        impuesto = response?.data || impuesto;
      } catch {
        impuesto = impuesto || {};
      }

      setIsEditing(true);
      setEditingItem(impuesto);
      setFormData({
        nombre: impuesto.nombre || "",
        porcentaje: impuesto.porcentaje || impuesto.valor || "",
        tipo: impuesto.tipo || impuesto.clasificacion || "",
      });
    } else {
      setIsEditing(false);
      setEditingItem(null);
      setFormData({
        nombre: "",
        porcentaje: "",
        tipo: "",
      });
    }
    setShowModal(true);
  };

  const handleCloseModal = () => {
    setShowModal(false);
    setIsEditing(false);
    setEditingItem(null);
    setModalError(null);
    setFormData({ nombre: "", porcentaje: "", tipo: "" });
  };

  const validateForm = () => {
    if (!formData.nombre.trim()) return "El nombre del impuesto es obligatorio.";
    const valorNum = parseFloat(formData.porcentaje);
    if (isNaN(valorNum) || valorNum < 0 || valorNum > 100)
      return "El valor porcentual debe ser un número positivo entre 0 y 100.";
    if (!formData.tipo.trim()) return "Debe seleccionar un tipo de impuesto válido.";

    const matchVal = formData.nombre.match(/(\d+(\.\d+)?)\s*%/);
    if (matchVal && formData.tipo !== "EXENTO") {
      const percentageInName = parseFloat(matchVal[1]);
      if (percentageInName !== valorNum) {
        return `Incoherencia detectada: El valor ingresado (${valorNum}%) no coincide con el porcentaje '${matchVal[1]}%' descrito en el nombre.`;
      }
    }

    if (formData.tipo === "EXENTO" && valorNum !== 0) {
      return "Obligatorio: Un impuesto clasificado como EXENTO debe tener un valor porcentual de exactamente 0.";
    }

    return null;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const errorMsg = validateForm();
    if (errorMsg) {
      setModalError(errorMsg);
      return;
    }

    setModalLoading(true);
    setModalError(null);

    const payload = {
      nombre: formData.nombre,
      porcentaje: parseFloat(formData.porcentaje),
      tipo: formData.tipo,
      clasificacion: formData.tipo,
    };

    try {
      if (isEditing) {
        await apiFetch(`/impuestos/${editingItem.id}`, {
          method: "PUT",
          body: payload,
        });
        showToast("Impuesto actualizado correctamente", "success");
      } else {
        await apiFetch("/impuestos", {
          method: "POST",
          body: payload,
        });
        showToast("Impuesto creado correctamente", "success");
      }
      await fetchImpuestos();
      handleCloseModal();
    } catch (err) {
      setModalError(err.message || "Upps! Hubo un error al procesar la solicitud para el impuesto.");
    } finally {
      setModalLoading(false);
    }
  };

  const handleDeleteClick = (item) => {
    setItemToDelete(item);
  };

  const confirmDelete = async () => {
    if (!itemToDelete) return;
    setIsDeleting(true);

    try {
      await apiFetch(`/impuestos/${itemToDelete.id}/estado`, {
        method: "PATCH",
        body: { activo: !itemToDelete.activo },
      });
      await fetchImpuestos();
      setItemToDelete(null);
      showToast(`El impuesto ha sido ${itemToDelete.activo ? "inactivado" : "activado"} correctamente`, "success");
    } catch (err) {
      showToast(err.message || "Error técnico al actualizar el estado del impuesto", "error");
    } finally {
      setIsDeleting(false);
    }
  };

  if (!hasAccess && !loading) {
    return (
      <div className="glass-card relative flex h-full items-center justify-center p-10 flex-col overflow-hidden">
        <div className="bg-rose-100 p-6 rounded-full mb-4 shadow-inner">
          <svg className="h-12 w-12 text-rose-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="2.5"
              d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
            />
          </svg>
        </div>
        <h2 className="text-2xl font-black text-rose-800 tracking-tight uppercase">Acceso Restringido</h2>
        <p className="mt-2 text-sm font-medium text-rose-600/80">{error}</p>
      </div>
    );
  }

  return (
    <div className="glass-card relative flex h-full w-full flex-col overflow-hidden">
      <header className="z-10 shrink-0 border-b border-slate-200/60 bg-white/40 px-6 py-6 backdrop-blur-xl md:px-10 transition-shadow">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between w-full">
          <div>
            <div className="pill w-fit bg-emerald-100 text-emerald-700">Configuración Financiera</div>
            <h1 className="mt-4 text-2xl font-semibold text-slate-900 md:text-3xl">Gestión de Impuestos</h1>
            <p className="mt-2 text-sm text-slate-600">
              Configura los impuestos disponibles y tasas aplicables (ej. IVA, Retención).
            </p>
          </div>
          <div className="flex flex-col md:flex-row md:items-center gap-4 fade-in animate-in">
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
                placeholder="Buscar por nombre..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="soft-input !pl-10 h-11 min-w-[200px] md:min-w-[260px] text-sm text-slate-900"
              />
            </div>
            <button
              onClick={() => handleOpenModal()}
              className="cta-button shadow-md flex h-11 items-center justify-center gap-2 whitespace-nowrap text-sm px-6"
            >
              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
              </svg>
              Nuevo Impuesto
            </button>
          </div>
        </div>
      </header>

      <div className="flex-1 overflow-x-auto bg-slate-100/30">
        <div className="flex h-full min-w-[800px] flex-col">
          <div className="header-scroll-sync shrink-0 pl-6 pr-6 pt-6 md:pl-10 md:pr-[calc(2.5rem+16px)] overflow-y-hidden">
            <div className="grid grid-cols-[2.5fr_1.5fr_1.5fr_1fr_1.5fr] items-center rounded-2xl bg-blue-100 px-6 py-4 border-2 border-slate-900 shadow-md backdrop-blur-md divide-x divide-black/50">
              <span className="text-center text-xs font-black uppercase tracking-wider text-slate-900">
                Nombre del Impuesto
              </span>
              <span className="text-center text-xs font-black uppercase tracking-wider text-slate-900">Valor (%)</span>
              <span className="text-center text-xs font-black uppercase tracking-wider text-slate-900">
                Clasificación
              </span>
              <span className="text-center text-xs font-black uppercase tracking-wider text-slate-900">Estado</span>
              <span className="text-center text-xs font-black uppercase tracking-wider text-slate-900">
                Acciones Directas
              </span>
            </div>
          </div>

          <div className="flex-1 overflow-y-scroll px-6 py-4 md:px-10" style={{ scrollbarGutter: "stable" }}>
            {loading ? (
              <div className="flex h-60 flex-col items-center justify-center gap-4 fade-in animate-in">
                <svg
                  className="h-10 w-10 animate-spin text-emerald-600"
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
                <p className="text-sm font-bold text-slate-500 uppercase tracking-widest">Sincronizando impuestos...</p>
              </div>
            ) : error ? (
              <div className="rounded-2xl border-2 border-rose-300 bg-rose-50 p-6 flex items-start gap-4 shadow-sm animate-in fade-in">
                <svg className="h-6 w-6 text-rose-500 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2.5"
                    d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
                  />
                </svg>
                <div>
                  <h4 className="font-black text-rose-800 text-base uppercase tracking-tight">Error de Recuperación</h4>
                  <p className="text-sm text-rose-700 font-medium mt-1">{error}</p>
                </div>
              </div>
            ) : (
              <div className="flex flex-col gap-2 pb-10">
                {filteredItems.length ? (
                  filteredItems.map((impuesto) => {
                    const rawTipo = (impuesto.tipo || impuesto.clasificacion || "GENERAL").toUpperCase();
                    let badgeClass = "bg-slate-100 border-slate-200 text-slate-600";
                    let badgeText = rawTipo;

                    if (rawTipo.includes("IVA")) {
                      badgeClass = "bg-indigo-50 border-indigo-200 text-indigo-700";
                    } else if (rawTipo.includes("RETEN")) {
                      badgeClass = "bg-orange-50 border-orange-200 text-orange-700";
                    } else if (rawTipo.includes("EXEN") || parseFloat(impuesto.porcentaje) === 0) {
                      badgeClass = "bg-gray-100 border-gray-300 text-gray-600";
                      badgeText = "EXENTO";
                    } else if (rawTipo.includes("ICA")) {
                      badgeClass = "bg-emerald-50 border-emerald-200 text-emerald-700";
                    }

                    return (
                      <div
                        key={impuesto.id}
                        className={`group grid grid-cols-[2.41fr_1.45fr_1.4fr_0.9fr_1.55fr] items-center overflow-hidden rounded-2xl border border-slate-900/30 bg-white shadow-sm transition-all duration-300 hover:-translate-y-1 hover:shadow-lg ${!impuesto.activo ? "opacity-60 grayscale-[0.5]" : ""
                          }`}
                      >
                        <div className="px-6 py-4 text-center text-sm font-bold text-slate-900 truncate">
                          {impuesto.nombre}
                        </div>
                        <div className="relative px-4 py-4 text-center text-sm font-black text-emerald-700 before:absolute before:left-0 before:top-1/2 before:h-6 before:w-px before:-translate-y-1/2 before:bg-slate-900/30 before:content-['']">
                          {!isNaN(parseFloat(impuesto.porcentaje))
                            ? parseFloat(impuesto.porcentaje).toFixed(2)
                            : "0.00"}{" "}
                          %
                        </div>
                        <div className="relative flex justify-center px-4 py-4 before:absolute before:left-0 before:top-1/2 before:h-6 before:w-px before:-translate-y-1/2 before:bg-slate-900/30 before:content-['']">
                          <span
                            className={`inline-flex items-center rounded-lg border px-3 py-1 text-[10px] font-black uppercase tracking-widest shadow-sm whitespace-nowrap ${badgeClass}`}
                          >
                            {badgeText}
                          </span>
                        </div>
                        <div className="relative flex justify-center px-4 py-4 before:absolute before:left-0 before:top-1/2 before:h-6 before:w-px before:-translate-y-1/2 before:bg-slate-900/30 before:content-['']">
                          {impuesto.activo ? (
                            <span className="inline-flex items-center rounded-full bg-emerald-100 border border-emerald-200 px-3 py-1 text-[10px] font-black text-emerald-800 uppercase tracking-widest">
                              Activo
                            </span>
                          ) : (
                            <span className="inline-flex items-center rounded-full bg-rose-100 border border-rose-200 px-3 py-1 text-[10px] font-black text-rose-800 uppercase tracking-widest">
                              Inactivo
                            </span>
                          )}
                        </div>
                        <div className="relative flex items-center justify-center gap-2 px-5 py-4 before:absolute before:left-0 before:top-1/2 before:h-6 before:w-px before:-translate-y-1/2 before:bg-slate-900/30 before:content-['']">
                          <button
                            onClick={() => handleOpenModal(impuesto)}
                            className={`rounded-lg px-3 py-1.5 text-xs font-semibold text-white transition-all duration-300 ${impuesto.activo
                                ? "bg-blue-600 hover:bg-blue-700 shadow-blue-500/20 shadow-md hover:-translate-y-0.5 hover:shadow-blue-500/40"
                                : "bg-slate-500 hover:bg-slate-600 shadow-slate-500/20 shadow-md hover:-translate-y-0.5 hover:shadow-slate-500/40"
                              }`}
                          >
                            Editar
                          </button>

                          <button
                            onClick={() => handleDeleteClick(impuesto)}
                            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-all duration-300 ${impuesto.activo
                                ? "bg-red-600 hover:bg-red-700 text-white shadow-red-500/20 shadow-md hover:-translate-y-0.5 hover:shadow-red-500/40"
                                : "bg-emerald-600 hover:bg-emerald-700 text-white shadow-emerald-500/20 shadow-md hover:-translate-y-0.5 hover:shadow-emerald-500/40"
                              }`}
                            title={impuesto.activo ? "Inactivar impuesto" : "Reactivar impuesto"}
                          >
                            {impuesto.activo ? "Inactivar" : "Activar"}
                          </button>
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <div className="rounded-2xl border-2 border-dashed border-slate-300 py-16 text-center text-sm text-slate-500 bg-white/50 backdrop-blur-sm shadow-inner">
                    <p className="font-bold text-slate-600 uppercase tracking-wider mb-2">Sin Resultados</p>
                    <p>No se encontraron impuestos en el sistema según tus criterios.</p>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 px-4 py-8 backdrop-blur-[2px]">
          <div className="glass-card w-full max-w-lg p-0 animate-in fade-in zoom-in-95 duration-200 overflow-hidden">
            <div className={`h-1.5 w-full shrink-0 ${isEditing ? "bg-blue-600" : "bg-emerald-500"}`}></div>
            <div className="p-8">
              <div className="flex items-start justify-between">
                <div>
                  <h2 className="text-2xl font-black text-slate-900 uppercase tracking-tight">
                    {isEditing ? "Editar Impuesto" : "Nuevo Impuesto"}
                  </h2>
                  <p className="mt-1 text-sm text-slate-500 font-medium">
                    {isEditing
                      ? "Modifica los parámetros existentes en el catálogo."
                      : "Define los valores financieros a ser registrados."}
                  </p>
                </div>
                <button className="ghost-button" type="button" onClick={handleCloseModal}>
                  Cerrar
                </button>
              </div>

              <form className="mt-8 grid gap-6" onSubmit={handleSubmit} autoComplete="off">
                <label className="block text-sm font-bold text-slate-700 uppercase tracking-wider text-[11px]">
                  Nombre del Impuesto
                  <input
                    type="text"
                    required
                    value={formData.nombre || ""}
                    onChange={(e) => setFormData({ ...formData, nombre: e.target.value })}
                    className="soft-input mt-2 w-full text-slate-950 font-bold placeholder:text-slate-400 placeholder:font-normal text-sm h-11"
                    placeholder="Ej. IVA 19%"
                  />
                </label>

                <div className="grid gap-5 md:grid-cols-2">
                  <label className="block text-sm font-bold text-slate-700 uppercase tracking-wider text-[11px]">
                    Valor Porcentual (%)
                    <input
                      type="number"
                      required
                      step="0.01"
                      min="0"
                      max="100"
                      value={formData.porcentaje ?? ""}
                      onChange={(e) => setFormData({ ...formData, porcentaje: e.target.value })}
                      className="soft-input mt-2 w-full text-slate-950 font-bold placeholder:text-slate-400 placeholder:font-normal text-sm h-11"
                      placeholder="Ej. 19.00"
                    />
                  </label>

                  <label className="block text-sm font-bold text-slate-700 uppercase tracking-wider text-[11px]">
                    Clasificación del Impuesto
                    <select
                      required
                      value={formData.tipo || ""}
                      onChange={(e) => {
                        const newTipo = e.target.value;
                        let newVal = formData.porcentaje;
                        if (newTipo === "EXENTO") newVal = "0";
                        setFormData({ ...formData, tipo: newTipo, porcentaje: newVal });
                      }}
                      className="soft-input mt-2 w-full text-slate-950 font-bold text-sm h-11 bg-white"
                    >
                      <option value="" disabled className="font-normal text-slate-400">
                        Seleccionar Tipo...
                      </option>
                      <option value="IVA">Impuesto al Valor Agregado (IVA)</option>
                      <option value="RETENCION">Retención en la Fuente</option>
                      <option value="EXENTO">Exento (Tasa 0%)</option>
                      <option value="ICA">Impuesto de Industria y Comercio (ICA)</option>
                      <option value="OTRO">Otro Impuesto Configurado</option>
                    </select>
                  </label>
                </div>

                {modalError && (
                  <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-[11px] font-bold text-rose-600 shadow-sm animate-in fade-in">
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

                <div className="flex flex-wrap gap-3 pt-5 border-t border-slate-200/60 mt-2">
                  <button
                    className="cta-button flex-1 disabled:opacity-50 font-black shadow-emerald-500/20 hover:shadow-emerald-500/40 shadow-lg text-sm tracking-wider uppercase py-3.5"
                    type="submit"
                    disabled={modalLoading}
                  >
                    {modalLoading ? "Guardando..." : isEditing ? "Actualizar Registro" : "Crear Impuesto"}
                  </button>
                  <button
                    className="ghost-button flex-1 bg-slate-50 hover:bg-slate-100 text-slate-700 font-bold border-2 border-slate-200 text-sm tracking-wider uppercase py-3.5"
                    type="button"
                    onClick={handleCloseModal}
                    disabled={modalLoading}
                  >
                    Cancelar
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {itemToDelete ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 px-4 py-8 backdrop-blur-[2px]">
          <div className="glass-card w-full max-w-sm p-0 animate-in fade-in zoom-in-95 duration-200 text-center overflow-hidden">
            <div className={`h-1.5 w-full shrink-0 ${itemToDelete.activo ? "bg-rose-600" : "bg-emerald-600"}`}></div>
            <div className="p-8">
              <div className="flex justify-center mb-5">
                <div className="bg-red-50 p-4 rounded-full shadow-inner border border-red-100">
                  <svg className="h-10 w-10 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth="2.5"
                      d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                    />
                  </svg>
                </div>
              </div>
              <h2 className="text-xl md:text-2xl font-black text-slate-900 tracking-tight uppercase">
                {itemToDelete.activo ? "¿Inactivar impuesto?" : "¿Activar impuesto?"}
              </h2>
              <p className="mt-3 text-sm text-slate-600 leading-relaxed font-medium">
                Estás a punto de {itemToDelete.activo ? "inactivar" : "reactivar"} el impuesto{" "}
                <strong className={`${itemToDelete.activo ? "text-rose-600" : "text-emerald-600"} font-bold uppercase`}>
                  {itemToDelete.nombre}
                </strong>.{" "}
                {itemToDelete.activo
                  ? "Este impuesto dejará de estar disponible para ser asignado en transacciones futuras."
                  : "Este impuesto volverá a estar disponible para ser asignado en transacciones futuras."}
              </p>
              <div className="mt-8 flex flex-col gap-3">
                <button
                  className={`w-full rounded-xl px-4 py-3.5 text-sm font-black uppercase tracking-wider text-white transition-all hover:scale-[1.02] shadow-lg ${itemToDelete.activo
                      ? "bg-red-600 hover:bg-red-700 shadow-red-500/30"
                      : "bg-emerald-600 hover:bg-emerald-700 shadow-emerald-500/30"
                    }`}
                  onClick={confirmDelete}
                  disabled={isDeleting}
                >
                  {isDeleting
                    ? itemToDelete.activo
                      ? "Inactivando..."
                      : "Activando..."
                    : itemToDelete.activo
                      ? "Sí, Inactivar"
                      : "Sí, Activar"}
                </button>
                <button
                  className="w-full ghost-button border-2 border-slate-200 py-3.5 text-sm font-black uppercase tracking-wider text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-all"
                  onClick={() => !isDeleting && setItemToDelete(null)}
                  disabled={isDeleting}
                >
                  Cancelar y Regresar
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : null}

      {toast ? (
        <div
          className={`fixed bottom-6 right-6 z-50 rounded-xl px-5 py-3.5 shadow-[0_10px_40px_-10px_rgba(0,0,0,0.3)] transition-all animate-in slide-in-from-bottom-5 fade-in duration-300 flex items-center gap-3 border ${toast.type === "success" ? "bg-emerald-600 text-white border-emerald-500" : "bg-rose-600 text-white border-rose-500"}`}
        >
          {toast.type === "success" ? (
            <svg
              className="h-5 w-5 opacity-100"
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <polyline points="20 6 9 17 4 12"></polyline>
            </svg>
          ) : (
            <svg
              className="h-5 w-5 opacity-100"
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <circle cx="12" cy="12" r="10"></circle>
              <line x1="12" y1="8" x2="12" y2="12"></line>
              <line x1="12" y1="16" x2="12.01" y2="16"></line>
            </svg>
          )}
          <span className="text-xs font-black uppercase tracking-widest">{toast.message}</span>
        </div>
      ) : null}
    </div>
  );
}
