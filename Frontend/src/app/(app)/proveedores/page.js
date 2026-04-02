/**
 * @file page.js
 * @description Módulo administrativo para Gestión de Proveedores.
 * Cataloga la lista de proveedores autorizados que abastecen el inventario.
 */

"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { apiFetch } from "@/lib/api";
import { decodeAccessToken } from "@/lib/auth";
import { COLOMBIA_DATA } from "@/constants/colombia";

const normalize = (text) =>
  (text || "").trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

const CATEGORIAS = [
  { value: "INSUMOS", label: "🔩 Insumos" },
  { value: "SERVICIOS_PUBLICOS", label: "💡 Servicios Públicos" },
  { value: "PAPELERIA", label: "📄 Papelería" },
  { value: "ASEO", label: "🧹 Aseo" },
  { value: "MANTENIMIENTO", label: "🛠 Mantenimiento" },
  { value: "TECNOLOGIA", label: "💻 Tecnología" },
  { value: "OTROS", label: "📦 Otros" },
];

const DIAS_SEMANA = ["Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];

const BANCOS = [
  "Bancolombia", "Banco de Bogotá", "Davivienda", "BBVA", "Banco Popular",
  "Nequi", "Daviplata", "Banco Agrario", "Banco Caja Social", "Banco Falabella",
  "Scotiabank Colpatria", "Otro"
];

const DOC_TYPES = [
  { value: "NIT", label: "NIT" },
  { value: "CC", label: "Cédula" },
  { value: "CE", label: "C. de Extranjería" },
  { value: "PASAPORTE", label: "Pasaporte" },
];

const PLAZO_RAPIDO = [
  { value: 0, label: "Contado (0d)" },
  { value: 8, label: "8 días" },
  { value: 15, label: "15 días" },
  { value: 30, label: "30 días" },
  { value: 60, label: "60 días" },
];

const INITIAL_FORM = {
  nombre: "",
  tipo_documento: "NIT",
  numero_documento: "",
  dv: "",
  email: "",
  telefono: "",
  direccion: "",
  ciudad: "",
  // Financieros
  plazo_pago: 30,
  banco: "",
  tipo_cuenta: "AHORROS",
  numero_cuenta: "",
  // Contacto
  nombre_asesor: "",
  telefono_asesor: "",
  // Clasificación
  categoria: "INSUMOS",
  dias_pedido: [],
};

export default function ProveedoresPage() {
  const [proveedores, setProveedores] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [userRole, setUserRole] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [categoriaFilter, setCategoriaFilter] = useState("TODOS");

  // Modal states
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [form, setForm] = useState(INITIAL_FORM);
  const [formError, setFormError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [selectedId, setSelectedId] = useState(null);
  const [activeTab, setActiveTab] = useState("general");

  // City selector state
  const [ciudadOpen, setCiudadOpen] = useState(false);
  const [ciudadSearch, setCiudadSearch] = useState("");
  const ciudadButtonRef = useRef(null);

  // Delete/Toggle states
  const [proveedorToDelete, setProveedorToDelete] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [togglingId, setTogglingId] = useState(null);

  // Toast
  const [toast, setToast] = useState(null);
  const showToast = (message, type = "success") => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3500);
  };

  const fetchProveedores = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({ limit: 100, offset: 0 });
      const response = await apiFetch(`/proveedores?${params}`);
      const items = response?.data?.items ?? response?.data ?? [];
      setProveedores(Array.isArray(items) ? items : []);
    } catch (err) {
      setError(err?.message || "No se pudo cargar la lista de proveedores.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchProveedores();
  }, [fetchProveedores]);

  useEffect(() => {
    const payload = decodeAccessToken();
    if (payload?.rol) setUserRole(payload.rol);
  }, []);

  const handleOpenModal = () => {
    setForm(INITIAL_FORM);
    setFormError("");
    setIsEditing(false);
    setSelectedId(null);
    setActiveTab("general");
    setCiudadOpen(false);
    setCiudadSearch("");
    setIsModalOpen(true);
  };

  const handleEdit = async (proveedor) => {
    try {
      const response = await apiFetch(`/proveedores/${proveedor.id}`);
      proveedor = response?.data || proveedor;
    } catch {
      proveedor = proveedor || {};
    }

    const diasArr = proveedor.dias_pedido
      ? proveedor.dias_pedido.split(",").map(d => d.trim()).filter(Boolean)
      : [];
    setForm({
      nombre: proveedor.nombre || "",
      tipo_documento: proveedor.tipo_documento || "NIT",
      numero_documento: proveedor.numero_documento || "",
      dv: proveedor.dv ?? "",
      email: proveedor.email || "",
      telefono: proveedor.telefono || "",
      direccion: proveedor.direccion || "",
      ciudad: proveedor.ciudad || "",
      plazo_pago: proveedor.plazo_pago ?? 30,
      banco: proveedor.banco || "",
      tipo_cuenta: proveedor.tipo_cuenta || "AHORROS",
      numero_cuenta: proveedor.numero_cuenta || "",
      nombre_asesor: proveedor.nombre_asesor || "",
      telefono_asesor: proveedor.telefono_asesor || "",
      categoria: proveedor.categoria || "INSUMOS",
      dias_pedido: diasArr,
    });
    setFormError("");
    setIsEditing(true);
    setSelectedId(proveedor.id);
    setActiveTab("general");
    setCiudadOpen(false);
    setCiudadSearch("");
    setIsModalOpen(true);
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setForm(INITIAL_FORM);
    setFormError("");
    setIsEditing(false);
    setSelectedId(null);
    setCiudadOpen(false);
    setCiudadSearch("");
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm(prev => {
      if (name === "tipo_documento") {
        return { ...prev, tipo_documento: value, dv: value === "NIT" ? prev.dv : "" };
      }
      if (name === "dv") {
        return { ...prev, dv: value.replace(/\D/g, "").slice(0, 1) };
      }
      return { ...prev, [name]: value };
    });
  };

  const toggleDia = (dia) => {
    setForm(prev => ({
      ...prev,
      dias_pedido: prev.dias_pedido.includes(dia)
        ? prev.dias_pedido.filter(d => d !== dia)
        : [...prev.dias_pedido, dia],
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError("");
    setIsSubmitting(true);

    if (!form.nombre.trim()) {
      setFormError("El nombre del proveedor es requerido.");
      setIsSubmitting(false);
      return;
    }
    if (!form.ciudad) {
      setFormError("Por favor selecciona una ciudad válida del selector.");
      setIsSubmitting(false);
      return;
    }

    const payload = {
      ...form,
      plazo_pago: parseInt(form.plazo_pago) || 30,
      dias_pedido: form.dias_pedido.join(", "),
      dv: form.dv || null,
    };

    try {
      const endpoint = isEditing ? `/proveedores/${selectedId}` : "/proveedores";
      const method = isEditing ? "PUT" : "POST";
      await apiFetch(endpoint, { method, body: payload });
      setIsSubmitting(false);
      await fetchProveedores();
      handleCloseModal();
      showToast(`Proveedor ${isEditing ? "actualizado" : "registrado"} correctamente.`);
    } catch (err) {
      const msg = err?.message || "";
      if (msg.toLowerCase().includes("conflict") || msg.toLowerCase().includes("dup")) {
        setFormError("El NIT/Cédula o el Email ya están registrados para otro proveedor.");
      } else if (msg.toLowerCase().includes("ciudad") || msg.toLowerCase().includes("municipio")) {
        setFormError("La ciudad seleccionada no es válida. Usa el buscador.");
        setActiveTab("general");
      } else {
        setFormError(msg || "No se pudo guardar el proveedor.");
      }
      setIsSubmitting(false);
    }
  };

  const handleToggleStatus = async (proveedor) => {
    setTogglingId(proveedor.id);
    try {
      await apiFetch(`/proveedores/${proveedor.id}`, {
        method: "PUT",
        body: { activo: !proveedor.activo },
      });
      await fetchProveedores();
      showToast("Estado del proveedor actualizado", "success");
    } catch (err) {
      showToast(err?.message || "Error al actualizar el proveedor", "error");
    } finally {
      setTogglingId(null);
    }
  };

  const handleDeleteClick = (proveedor) => {
    setProveedorToDelete(proveedor);
  };

  const confirmDelete = async () => {
    if (!proveedorToDelete) return;
    setIsDeleting(true);
    try {
      await apiFetch(`/proveedores/${proveedorToDelete.id}`, { method: "DELETE" });
      await fetchProveedores();
      setProveedorToDelete(null);
      showToast("Proveedor inactivado correctamente", "success");
    } catch (err) {
      showToast(err?.message || "Error al inactivar el proveedor", "error");
    } finally {
      setIsDeleting(false);
    }
  };

  const rows = useMemo(() => {
    return proveedores.filter((p) => {
      const matchCategoria = categoriaFilter === "TODOS" || p.categoria === categoriaFilter;
      if (!matchCategoria) return false;
      if (!searchTerm.trim()) return true;
      const lower = normalize(searchTerm);
      return (
        normalize(p.nombre).includes(lower) ||
        normalize(p.numero_documento).includes(lower) ||
        normalize(p.email).includes(lower) ||
        normalize(p.ciudad).includes(lower)
      );
    });
  }, [proveedores, searchTerm, categoriaFilter]);

  const categoriaLabel = (val) => CATEGORIAS.find(c => c.value === val)?.label || val;
  const categoriaIcon = (val) => CATEGORIAS.find(c => c.value === val)?.label?.split(" ")[0] || "📦";

  return (
    <div className="glass-card relative flex h-full flex-col overflow-hidden">
      {/* HEADER */}
      <header className="z-10 shrink-0 border-b border-amber-100/70 bg-white/40 px-6 py-6 backdrop-blur-xl md:px-10">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="pill w-fit border border-amber-200 bg-amber-100 text-amber-700">Proveedores</div>
            <h1 className="mt-4 text-2xl font-semibold text-slate-900 md:text-3xl">Gestión de Proveedores</h1>
            <p className="mt-2 text-sm text-slate-600">
              Administra tus relaciones comerciales, datos bancarios y condiciones de pago.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-3 items-center mt-4 md:mt-0">
            {/* Filtro de Categoría */}
            <select
              value={categoriaFilter}
              onChange={e => setCategoriaFilter(e.target.value)}
              className="soft-input py-2.5 text-sm font-medium text-slate-700 bg-white/70 border-slate-200/80"
            >
              <option value="TODOS">Todas las categorías</option>
              {CATEGORIAS.map(c => (
                <option key={c.value} value={c.value}>{c.label}</option>
              ))}
            </select>

            {/* Buscador */}
            <div className="relative w-full sm:w-72">
              <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5">
                <svg className="h-4 w-4 text-amber-500/80" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
              </div>
              <input
                type="text"
                style={{ paddingLeft: "42px", paddingRight: "36px" }}
                className="soft-input w-full py-2.5 bg-white/70 border-slate-200/80 shadow-sm focus:bg-white focus:ring-2 focus:ring-amber-500/30 font-medium text-slate-900 transition-all placeholder:text-slate-400 placeholder:font-normal"
                placeholder="Buscar por Nombre, NIT o Ciudad..."
                value={searchTerm}
                onChange={e => setSearchTerm(e.target.value)}
              />
              {searchTerm && (
                <button
                  type="button"
                  className="absolute inset-y-0 right-0 flex items-center pr-3.5 text-slate-400 hover:text-rose-600 transition-colors"
                  onClick={() => setSearchTerm("")}
                >
                  <div className="bg-slate-100 hover:bg-rose-100 p-1 rounded-full transition-colors">
                    <svg className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  </div>
                </button>
              )}
            </div>

            <button onClick={handleOpenModal} className="cta-button w-full sm:w-auto flex items-center justify-center gap-2 whitespace-nowrap" style={{ background: "linear-gradient(135deg, #f59e0b, #f97316)" }}>
              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
              </svg>
              Nuevo Proveedor
            </button>
          </div>
        </div>
      </header>

      {/* TABLE BODY */}
      <div className="flex-1 overflow-x-auto">
        <div className="flex h-full min-w-[900px] flex-col">
          {!loading && !error && rows.length > 0 && (
            <div className="shrink-0 pl-6 pr-6 pt-6 md:pl-10 md:pr-[calc(2.5rem+16px)] overflow-y-hidden" style={{ scrollbarWidth: "none" }}>
              <div className="grid grid-cols-[2fr_1.2fr_1.8fr_1fr_1.5fr_1.4fr] items-center rounded-2xl bg-amber-100 px-6 py-4 border-2 border-slate-900 shadow-md backdrop-blur-md divide-x divide-black/50">
                {["Proveedor", "Identificación", "Contacto", "Plazo Pago", "Categoría", "Acciones"].map(h => (
                  <span key={h} className="text-center text-xs font-bold uppercase tracking-wider text-slate-700">{h}</span>
                ))}
              </div>
            </div>
          )}

          <div className="flex-1 overflow-y-auto px-6 py-4 md:px-10" style={{ scrollbarGutter: "stable" }}>
            {loading ? (
              <div className="flex h-40 flex-col items-center justify-center gap-3">
                <svg className="h-8 w-8 animate-spin text-amber-500" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                </svg>
                <p className="text-sm font-medium text-slate-500">Cargando proveedores...</p>
              </div>
            ) : error ? (
              <p className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</p>
            ) : (
              <div className="flex flex-col gap-2 pb-10">
                {rows.length ? rows.map(p => (
                  <div
                    key={p.id}
                    className={`group grid grid-cols-[2fr_1.2fr_1.8fr_1fr_1.5fr_1.4fr] items-center rounded-2xl bg-slate-200 px-6 py-4 shadow-sm transition-all duration-300 hover:-translate-y-1 hover:border-amber-300/70 border border-transparent ${!p.activo ? "opacity-60 grayscale-[0.3]" : ""}`}
                  >
                    {/* Proveedor */}
                    <div className="text-center">
                      <p className="text-sm font-bold text-slate-900">{p.nombre}</p>
                      <p className="mt-1 inline-flex max-w-[180px] items-center gap-1 truncate text-xs text-slate-500">
                        <span>{categoriaIcon(p.categoria)}</span>
                        <span className="truncate">{categoriaLabel(p.categoria).replace(/^[^\s]+\s/, "")}</span>
                      </p>
                      {!p.activo && (
                        <span className="ml-1 inline-flex items-center rounded bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-800 uppercase">Inactivo</span>
                      )}
                    </div>

                    {/* Identificación */}
                    <div className="text-center text-sm text-slate-600 flex items-center justify-center gap-1.5">
                      <span className="bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider border border-slate-200">{p.tipo_documento}</span>
                      <span className="truncate">{p.numero_documento}{p.dv ? `-${p.dv}` : ""}</span>
                    </div>

                    {/* Contacto */}
                    <div className="flex flex-col items-center justify-center gap-1 text-center text-xs text-slate-600 px-2">
                      {p.email && (
                        <a href={`mailto:${p.email}`} className="truncate max-w-[160px] text-xs hover:text-amber-600 transition-colors">{p.email}</a>
                      )}
                      {p.nombre_asesor && (
                        <span className="text-slate-500">{p.nombre_asesor}</span>
                      )}
                      {p.telefono_asesor && (
                        <a
                          href={`https://wa.me/${String(p.telefono_asesor).replace(/\D/g, "")}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs hover:text-amber-600 transition-colors"
                        >
                          <span className="text-green-500">◉</span>
                          {p.telefono_asesor}
                        </a>
                      )}
                    </div>

                    {/* Plazo de Pago */}
                    <div className="flex flex-col items-center justify-center gap-1">
                      <span className="text-lg font-bold text-amber-600">{p.plazo_pago ?? 30}</span>
                      <span className="text-[10px] text-slate-500 uppercase tracking-wider">días</span>
                    </div>

                    {/* Categoría */}
                    <div className="flex items-center justify-center">
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 text-xs font-semibold border border-amber-200">
                        {categoriaLabel(p.categoria)}
                      </span>
                    </div>

                    {/* Acciones */}
                    <div className="flex items-center justify-center gap-2">
                      <button
                        onClick={() => handleEdit(p)}
                        disabled={!p.activo}
                        className={`rounded-lg px-3 py-1.5 text-xs font-semibold text-white transition-colors ${p.activo ? "bg-amber-500 hover:bg-amber-600 shadow-amber-500/20 shadow-md" : "bg-slate-400 cursor-not-allowed"} disabled:opacity-50`}
                      >
                        Editar
                      </button>
                      {(userRole === "superusuario" || userRole === "admin") && (
                        <button
                          onClick={() => handleToggleStatus(p)}
                          disabled={togglingId === p.id}
                          className={`rounded-lg px-3 py-1.5 text-xs font-semibold text-white transition-colors ${p.activo ? "bg-amber-500 hover:bg-amber-600" : "bg-orange-500 hover:bg-orange-600"} ${togglingId === p.id ? "cursor-wait opacity-50" : ""}`}
                        >
                          {togglingId === p.id ? "..." : p.activo ? "Inactivar" : "Activar"}
                        </button>
                      )}
                      {userRole === "superusuario" && (
                        <button
                          onClick={() => handleDeleteClick(p)}
                          className="rounded-lg px-3 py-1.5 text-xs font-semibold bg-red-600 hover:bg-red-700 text-white shadow-red-500/20 shadow-md"
                        >
                          Borrar
                        </button>
                      )}
                    </div>
                  </div>
                )) : (
                  <div className="rounded-2xl border border-dashed border-slate-300 py-16 text-center text-sm text-slate-500">
                    <div className="text-4xl mb-3">🏭</div>
                    No hay proveedores registrados todavía.
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ============ MODAL CREAR / EDITAR ============ */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 px-4 py-6 backdrop-blur-[3px]">
          <div className="glass-card w-full max-w-3xl max-h-[90vh] animate-in fade-in zoom-in-95 duration-200 overflow-hidden p-0 flex flex-col">
            {/* Franja Superior */}
            <div className="h-1.5 w-full shrink-0" style={{ background: "linear-gradient(90deg, #f59e0b, #f97316, #f59e0b)" }} />

            {/* Header */}
            <div className="px-8 pt-7 pb-4 shrink-0">
              <div className="flex items-start justify-between">
                <div>
                  <h2 className="text-xl font-semibold text-slate-900">
                    {isEditing ? "Editar Proveedor" : "Nuevo Proveedor"}
                  </h2>
                  <p className="mt-1 text-sm text-slate-500">
                    {isEditing ? "Actualiza la información comercial del proveedor." : "Completa los datos para registrar el proveedor."}
                  </p>
                </div>
                <button className="ghost-button" type="button" onClick={handleCloseModal}>Cerrar</button>
              </div>

              {/* Tabs */}
              <div className="mt-5 flex gap-1 border-b border-slate-200">
                {[
                  { id: "general", label: "📋 General" },
                  { id: "financiero", label: "💳 Financiero" },
                  { id: "comercial", label: "🤝 Comercial" },
                ].map(tab => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`px-4 py-2 text-sm font-medium rounded-t-lg transition-colors ${activeTab === tab.id
                      ? "text-amber-700 border-b-2 border-amber-500 bg-amber-50"
                      : "text-slate-500 hover:text-slate-700"}`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Form Body */}
            <div className="flex-1 overflow-y-auto px-8 pb-6">
              <form onSubmit={handleSubmit}>

                {/* TAB: GENERAL */}
                {activeTab === "general" && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-4">
                    <div className="space-y-4">
                      <h4 className="text-xs font-bold text-amber-600 uppercase tracking-widest border-b border-slate-100 pb-2">Datos Básicos</h4>
                      <label className="block text-sm font-medium text-slate-700">
                        Nombre / Razón Social *
                        <input className="soft-input mt-2 w-full font-bold text-slate-900 placeholder:text-slate-400 placeholder:font-normal" name="nombre" required value={form.nombre} onChange={handleChange} placeholder="Ej. Distribuidora Nacional S.A.S." />
                      </label>
                      <label className="block text-sm font-medium text-slate-700">
                        Email *
                        <input className="soft-input mt-2 w-full font-bold text-slate-900 placeholder:text-slate-400 placeholder:font-normal" type="email" name="email" required value={form.email} onChange={handleChange} placeholder="contacto@proveedor.com" />
                      </label>
                      <label className="block text-sm font-medium text-slate-700">
                        Teléfono
                        <input className="soft-input mt-2 w-full font-bold text-slate-900 placeholder:text-slate-400 placeholder:font-normal" name="telefono" value={form.telefono} onChange={handleChange} placeholder="Ej. 6012345678" />
                      </label>
                      <label className="block text-sm font-medium text-slate-700">
                        Dirección
                        <input className="soft-input mt-2 w-full font-bold text-slate-900 placeholder:text-slate-400 placeholder:font-normal" name="direccion" value={form.direccion} onChange={handleChange} placeholder="Ej. Cra 30 # 45-10" />
                      </label>

                      {/* City Combobox */}
                      <div className="block text-sm font-medium text-slate-700">
                        Ciudad / Municipio *
                        <div className="relative mt-2">
                          <button
                            type="button"
                            ref={ciudadButtonRef}
                            onClick={() => { setCiudadOpen(v => !v); setCiudadSearch(""); }}
                            className="soft-input w-full text-left flex items-center justify-between font-bold"
                          >
                            <span className={form.ciudad ? "text-slate-900" : "text-slate-400 font-normal"}>
                              {form.ciudad || "Seleccionar municipio..."}
                            </span>
                            <svg className={`h-4 w-4 text-slate-400 flex-shrink-0 transition-transform ${ciudadOpen ? "rotate-180" : ""}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                            </svg>
                          </button>
                          {ciudadOpen && (
                            <div className="absolute left-0 right-0 rounded-2xl bg-white border border-slate-200 shadow-2xl z-[200] overflow-hidden"
                              style={{
                                bottom: ciudadButtonRef.current?.getBoundingClientRect().bottom > window.innerHeight - 280 ? "100%" : "auto",
                                top: ciudadButtonRef.current?.getBoundingClientRect().bottom > window.innerHeight - 280 ? "auto" : "100%",
                                marginTop: "4px",
                                marginBottom: "4px",
                              }}
                            >
                              <div className="p-3 border-b border-slate-100 bg-slate-50">
                                <div className="relative">
                                  <svg className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                                  </svg>
                                  <input
                                    type="text"
                                    className="w-full text-xs font-medium text-slate-900 border border-slate-200 rounded-lg focus:border-amber-400 focus:ring-1 focus:ring-amber-300 pl-8 pr-3 py-2 bg-white placeholder:text-slate-400"
                                    placeholder="Buscar municipio o departamento..."
                                    autoFocus
                                    value={ciudadSearch}
                                    onChange={e => setCiudadSearch(e.target.value)}
                                  />
                                </div>
                              </div>
                              <div className="overflow-y-auto" style={{ maxHeight: "200px" }}>
                                {COLOMBIA_DATA.map(dept => {
                                  const filtered = dept.municipios.filter(m =>
                                    normalize(m).includes(normalize(ciudadSearch)) ||
                                    normalize(dept.departamento).includes(normalize(ciudadSearch))
                                  );
                                  if (!filtered.length) return null;
                                  return (
                                    <div key={dept.departamento}>
                                      <div className="px-4 py-1.5 text-[10px] font-bold uppercase tracking-widest text-slate-400 bg-slate-50 sticky top-0">{dept.departamento}</div>
                                      {filtered.map(muni => (
                                        <button
                                          key={muni}
                                          type="button"
                                          className="w-full text-left px-5 py-2 text-sm text-slate-800 hover:bg-amber-50 hover:text-amber-700 transition-colors"
                                          onClick={() => {
                                            setForm(prev => ({ ...prev, ciudad: `${muni}, ${dept.departamento}` }));
                                            setCiudadOpen(false);
                                            setCiudadSearch("");
                                          }}
                                        >
                                          {muni}
                                        </button>
                                      ))}
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="space-y-4">
                      <h4 className="text-xs font-bold text-amber-600 uppercase tracking-widest border-b border-slate-100 pb-2">Identificación Fiscal</h4>
                      <label className="block text-sm font-medium text-slate-700">
                        Tipo de Documento
                        <select className="soft-input mt-2 w-full font-bold text-slate-900" name="tipo_documento" value={form.tipo_documento} onChange={handleChange}>
                          {DOC_TYPES.map(t => <option key={t.value} value={t.value}>{t.label}</option>)}
                        </select>
                      </label>
                      <label className="block text-sm font-medium text-slate-700">
                        Número de Identificación *
                        <div className="mt-2 flex gap-2">
                          <input
                            className="soft-input flex-1 font-bold text-slate-900 placeholder:text-slate-400 placeholder:font-normal"
                            name="numero_documento"
                            required
                            value={form.numero_documento}
                            onChange={handleChange}
                            placeholder={form.tipo_documento === "NIT" ? "Ej. 900123456" : "Ej. 1020304050"}
                          />
                          {form.tipo_documento === "NIT" && (
                            <div className="flex items-center gap-1 w-20">
                              <span className="text-slate-400 font-bold">-</span>
                              <input
                                className="soft-input w-full text-center px-1 font-bold text-slate-900"
                                name="dv"
                                value={form.dv}
                                onChange={handleChange}
                                inputMode="numeric"
                                placeholder="DV"
                                maxLength={1}
                              />
                            </div>
                          )}
                        </div>
                      </label>

                      <h4 className="text-xs font-bold text-amber-600 uppercase tracking-widest border-b border-slate-100 pb-2 pt-2">Clasificación</h4>
                      <label className="block text-sm font-medium text-slate-700">
                        Categoría
                        <select className="soft-input mt-2 w-full font-bold text-slate-900" name="categoria" value={form.categoria} onChange={handleChange}>
                          {CATEGORIAS.map(c => <option key={c.value} value={c.value}>{c.label}</option>)}
                        </select>
                      </label>
                      <div className="block text-sm font-medium text-slate-700">
                        Días de Pedido / Visita
                        <div className="mt-2 flex flex-wrap gap-2">
                          {DIAS_SEMANA.map(dia => (
                            <button
                              key={dia}
                              type="button"
                              onClick={() => toggleDia(dia)}
                              className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all ${form.dias_pedido.includes(dia)
                                ? "bg-amber-500 text-white border-amber-500 shadow-md"
                                : "bg-white text-slate-600 border-slate-300 hover:border-amber-400"}`}
                            >
                              {dia}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* TAB: FINANCIERO */}
                {activeTab === "financiero" && (
                  <div className="space-y-5 pt-4">
                    <div className="rounded-2xl bg-amber-50 border border-amber-100 p-5">
                      <h4 className="text-xs font-bold text-amber-700 uppercase tracking-widest mb-4">💳 Condiciones de Pago</h4>
                      <label className="block text-sm font-medium text-slate-700">
                        Plazo de Pago (en días)
                        <div className="mt-2 flex items-center gap-4">
                          <input
                            type="number"
                            name="plazo_pago"
                            min={0}
                            max={365}
                            value={form.plazo_pago}
                            onChange={handleChange}
                            className="soft-input w-32 font-bold text-slate-900 text-center text-lg"
                          />
                          <div className="flex flex-wrap gap-2">
                            {PLAZO_RAPIDO.map(({ value, label }) => (
                              <button
                                key={value}
                                type="button"
                                onClick={() => setForm(prev => ({ ...prev, plazo_pago: value }))}
                                className={`px-3 py-1.5 text-xs font-semibold rounded-lg border transition-all ${Number(form.plazo_pago) === value ? "bg-amber-500 text-white border-amber-500" : "bg-white text-slate-600 border-slate-300 hover:border-amber-400"}`}
                              >
                                {label}
                              </button>
                            ))}
                          </div>
                        </div>
                        <p className="text-xs text-slate-500 mt-2">
                          📅 Al registrar una factura de compra, la fecha de vencimiento se calculará automáticamente sumando estos días.
                        </p>
                      </label>
                    </div>

                    <div className="rounded-2xl bg-slate-50 border border-slate-200 p-5">
                      <h4 className="text-xs font-bold text-slate-700 uppercase tracking-widest mb-4">🏦 Datos Bancarios</h4>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <label className="block text-sm font-medium text-slate-700">
                          Banco
                          <select className="soft-input mt-2 w-full font-bold text-slate-900" name="banco" value={form.banco} onChange={handleChange}>
                            <option value="">Sin especificar</option>
                            {BANCOS.map(b => <option key={b} value={b}>{b}</option>)}
                          </select>
                        </label>
                        <label className="block text-sm font-medium text-slate-700">
                          Tipo de Cuenta
                          <select className="soft-input mt-2 w-full font-bold text-slate-900" name="tipo_cuenta" value={form.tipo_cuenta} onChange={handleChange}>
                            <option value="AHORROS">Ahorros</option>
                            <option value="CORRIENTE">Corriente</option>
                          </select>
                        </label>
                        <label className="block text-sm font-medium text-slate-700 md:col-span-2">
                          Número de Cuenta
                          <input
                            className="soft-input mt-2 w-full font-bold text-slate-900 placeholder:text-slate-400 placeholder:font-normal"
                            name="numero_cuenta"
                            value={form.numero_cuenta}
                            onChange={handleChange}
                            placeholder="Ej. 123-456789-00"
                          />
                        </label>
                      </div>
                    </div>
                  </div>
                )}

                {/* TAB: COMERCIAL */}
                {activeTab === "comercial" && (
                  <div className="space-y-5 pt-4">
                    <div className="rounded-2xl bg-amber-50 border border-amber-100 p-5">
                      <h4 className="text-xs font-bold text-amber-700 uppercase tracking-widest mb-4">🤝 Contacto Comercial</h4>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <label className="block text-sm font-medium text-slate-700">
                          Nombre del Asesor / Contacto
                          <input
                            className="soft-input mt-2 w-full font-bold text-slate-900 placeholder:text-slate-400 placeholder:font-normal"
                            name="nombre_asesor"
                            value={form.nombre_asesor}
                            onChange={handleChange}
                            placeholder="Ej. Carlos Pérez"
                          />
                        </label>
                        <label className="block text-sm font-medium text-slate-700">
                          Teléfono Directo del Asesor
                          <input
                            className="soft-input mt-2 w-full font-bold text-slate-900 placeholder:text-slate-400 placeholder:font-normal"
                            name="telefono_asesor"
                            value={form.telefono_asesor}
                            onChange={handleChange}
                            placeholder="Ej. 3101234567"
                          />
                        </label>
                      </div>
                    </div>
                    <div className="rounded-2xl bg-slate-50 border border-slate-200 p-5">
                      <h4 className="text-xs font-bold text-slate-600 uppercase tracking-widest mb-3">📦 Resumen del Proveedor</h4>
                      <div className="grid grid-cols-2 gap-3 text-sm">
                        <div><span className="text-slate-500">Nombre:</span> <span className="font-semibold text-slate-800">{form.nombre || "—"}</span></div>
                        <div><span className="text-slate-500">Ciudad:</span> <span className="font-semibold text-slate-800">{form.ciudad || "—"}</span></div>
                        <div><span className="text-slate-500">Plazo pago:</span> <span className="font-bold text-amber-700">{form.plazo_pago} días</span></div>
                        <div><span className="text-slate-500">Categoría:</span> <span className="font-semibold text-slate-800">{categoriaLabel(form.categoria)}</span></div>
                        <div><span className="text-slate-500">Días pedido:</span> <span className="font-semibold text-slate-800">{form.dias_pedido.length ? form.dias_pedido.join(", ") : "No especificado"}</span></div>
                        <div><span className="text-slate-500">Banco:</span> <span className="font-semibold text-slate-800">{form.banco || "No especificado"}</span></div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Error & Actions */}
                {formError && (
                  <p className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{formError}</p>
                )}

                <div className="flex flex-wrap gap-3 pt-5 mt-4 border-t border-slate-100">
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="cta-button disabled:opacity-50 disabled:cursor-wait"
                    style={{ background: "linear-gradient(135deg, #f59e0b, #f97316)" }}
                  >
                    {isSubmitting ? "Guardando..." : isEditing ? "Actualizar Proveedor" : "Guardar Proveedor"}
                  </button>
                  <button className="ghost-button" type="button" onClick={handleCloseModal}>Cancelar</button>
                  {activeTab !== "comercial" && (
                    <button
                      type="button"
                      className="ml-auto text-sm text-amber-600 font-medium hover:text-amber-800 transition-colors"
                      onClick={() => setActiveTab(activeTab === "general" ? "financiero" : "comercial")}
                    >
                      Siguiente →
                    </button>
                  )}
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* DELETE CONFIRM MODAL */}
      {proveedorToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 px-4 backdrop-blur-[2px]">
          <div className="glass-card w-full max-w-sm p-0 animate-in fade-in zoom-in-95 duration-200 overflow-hidden">
            <div className="h-1.5 w-full bg-rose-600 shrink-0" />
            <div className="p-8">
              <h2 className="text-xl font-semibold text-slate-900">¿Inactivar proveedor?</h2>
              <p className="mt-2 text-sm text-slate-600">
                Se inactivará a <strong>{proveedorToDelete.nombre}</strong>. Puedes reactivarlo después.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <button className="w-full rounded-xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-red-700 disabled:opacity-50" onClick={confirmDelete} disabled={isDeleting}>
                  {isDeleting ? "Procesando..." : "Sí, inactivar"}
                </button>
                <button className="w-full ghost-button" onClick={() => !isDeleting && setProveedorToDelete(null)} disabled={isDeleting}>Cancelar</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TOAST */}
      {toast && (
        <div className={`fixed bottom-6 right-6 z-50 rounded-xl px-5 py-3 shadow-[0_10px_40px_-10px_rgba(0,0,0,0.3)] transition-all animate-in slide-in-from-bottom-5 fade-in duration-300 flex items-center gap-3 ${toast.type === "success" ? "bg-amber-500 text-white" : "bg-rose-600 text-white"}`}>
          {toast.type === "success" ? (
            <svg className="h-5 w-5 opacity-90" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="20 6 9 17 4 12" /></svg>
          ) : (
            <svg className="h-5 w-5 opacity-90" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10" /><line x1="12" y1="8" x2="12" y2="12" /><line x1="12" y1="16" x2="12.01" y2="16" /></svg>
          )}
          <span className="text-sm font-semibold">{toast.message}</span>
        </div>
      )}
    </div>
  );
}
