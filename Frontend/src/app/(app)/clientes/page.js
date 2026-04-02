/**
 * @file page.js
 * @description Gestión operativa de clientes.
 * Reúne registro, actualización, estado comercial y consulta de saldos a favor.
 */

"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { apiFetch } from "@/lib/api";
import { decodeAccessToken } from "@/lib/auth";
import { COLOMBIA_DATA } from "@/constants/colombia";

const INITIAL_FORM = {
  nombre: "",
  tipo_documento: "",
  documento: "",
  dv: "",
  email: "",
  direccion: "",
  ciudad: "",
  telefono: "",
  tieneHistorial: false,
};

const normalize = (text) =>
  (text || "")
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

const DOC_TYPES = [
  { value: "NIT", label: "NIT" },
  { value: "CC", label: "Cédula" },
  { value: "CE", label: "Cédula de extranjería" },
  { value: "PASAPORTE", label: "Pasaporte" },
];

const money = (value) =>
  new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    minimumFractionDigits: 0,
  }).format(Number(value || 0));

export default function ClientesPage() {
  const [clientes, setClientes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [userRole, setUserRole] = useState(null);
  const [searchTerm, setSearchTerm] = useState("");

  const [ciudadOpen, setCiudadOpen] = useState(false);
  const [ciudadSearch, setCiudadSearch] = useState("");
  const ciudadButtonRef = useRef(null);
  const ciudadDropdownRef = useRef(null);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [form, setForm] = useState(INITIAL_FORM);
  const [formError, setFormError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [isEditing, setIsEditing] = useState(false);
  const [selectedId, setSelectedId] = useState(null);
  const [originalClient, setOriginalClient] = useState(null);
  const [togglingId, setTogglingId] = useState(null);
  const [clientToDelete, setClientToDelete] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [saldoFavorModalOpen, setSaldoFavorModalOpen] = useState(false);
  const [saldoFavorLoading, setSaldoFavorLoading] = useState(false);
  const [saldoFavorData, setSaldoFavorData] = useState(null);

  const [toast, setToast] = useState(null);

  const showToast = (message, type = "success") => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  };

  const fetchClientes = async () => {
    setLoading(true);
    setError("");
    try {
      const response = await apiFetch("/clientes");
      const items = response?.data?.items ?? response?.data ?? [];
      setClientes(Array.isArray(items) ? items : []);
    } catch (err) {
      setError(err?.message || "No se pudo cargar la lista de clientes.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchClientes();
    const payload = decodeAccessToken();
    if (payload?.rol) {
      setUserRole((payload.rol || "").toString().trim().toUpperCase());
    }
  }, []);

  const handleOpenModal = () => {
    setForm(INITIAL_FORM);
    setFormError("");
    setIsEditing(false);
    setSelectedId(null);
    setIsModalOpen(true);
  };

  const handleEdit = async (cliente) => {
    try {
      const response = await apiFetch(`/clientes/${cliente.id}`);
      cliente = response?.data || cliente;
    } catch {
      cliente = cliente || {};
    }

    setOriginalClient(cliente);
    let doc = cliente.numero_documento || cliente.documento || "";
    let baseDoc = doc;
    let baseDv = "";
    if ((cliente.tipo_documento || "NIT") === "NIT" && doc.includes("-")) {
      const parts = doc.split("-");
      baseDoc = parts[0];
      baseDv = parts[1] || "";
    }

    setForm({
      nombre: cliente.nombre || "",
      tipo_documento: cliente.tipo_documento || "NIT",
      documento: baseDoc,
      dv: baseDv,
      email: cliente.email || "",
      direccion: cliente.direccion || "",
      ciudad: cliente.ciudad || "",
      telefono: cliente.telefono || "",
      tieneHistorial: cliente.tieneHistorial || false,
    });
    setCiudadSearch("");
    setFormError("");
    setIsEditing(true);
    setSelectedId(cliente.id);
    setIsModalOpen(true);
  };

  const handleToggleStatus = async (cliente) => {
    setTogglingId(cliente.id);
    try {
      await apiFetch(`/clientes/${cliente.id}`, {
        method: "PUT",
        body: { activo: !cliente.activo },
      });
      await fetchClientes();
      showToast("Estado del cliente actualizado", "success");
    } catch (err) {
      showToast(err?.message || `Error al actualizar el cliente`, "error");
    } finally {
      setTogglingId(null);
    }
  };

  const handleDeleteClick = (cliente) => {
    if (cliente.tieneHistorial) {
      showToast("No se puede eliminar porque tiene movimientos asociados.", "error");
      return;
    }
    setClientToDelete(cliente);
  };

  const confirmDelete = async () => {
    if (!clientToDelete) return;
    setIsDeleting(true);

    try {
      await apiFetch(`/clientes/${clientToDelete.id}`, { method: "DELETE" });
      await fetchClientes();
      setClientToDelete(null);
      showToast("Cliente eliminado correctamente", "success");
    } catch (err) {
      showToast(err?.message || "Error al eliminar el cliente", "error");
    } finally {
      setIsDeleting(false);
    }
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

  const openSaldoFavorModal = async (cliente) => {
    setSaldoFavorLoading(true);
    setSaldoFavorModalOpen(true);
    try {
      const response = await apiFetch(`/clientes/${cliente.id}/saldos-favor`);
      setSaldoFavorData(response?.data ?? null);
    } catch (err) {
      setSaldoFavorData(null);
      showToast(err?.message || "No se pudo cargar el saldo a favor del cliente.", "error");
    } finally {
      setSaldoFavorLoading(false);
    }
  };

  const closeSaldoFavorModal = () => {
    setSaldoFavorModalOpen(false);
    setSaldoFavorData(null);
    setSaldoFavorLoading(false);
  };

  const handleChange = (event) => {
    const { name, value } = event.target;

    if ((name === "documento" || name === "dv") && (form.tipo_documento === "CC" || form.tipo_documento === "NIT")) {
      if (value !== "" && !/^\d+$/.test(value)) return;
      if (name === "dv" && value.length > 1) return;
    }

    if (name === "tipo_documento") {
      setForm((prev) => ({ ...prev, [name]: value, documento: "", dv: "" }));
      return;
    }

    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setFormError("");
    setIsSubmitting(true);

    if (!/^\S+@\S+\.\S+$/.test(form.email)) {
      setFormError("Por favor, ingrese un correo electrónico con formato válido.");
      setIsSubmitting(false);
      return;
    }

    const finalDocumento = form.tipo_documento === "NIT" && form.dv ? `${form.documento}-${form.dv}` : form.documento;

    if (isEditing && form.tieneHistorial && originalClient) {
      const origDoc = String(originalClient.numero_documento || originalClient.documento || "");
      const formDoc = String(finalDocumento || "");
      const origTipo = String(originalClient.tipo_documento || "NIT");
      const formTipo = String(form.tipo_documento || "NIT");

      if (origDoc !== formDoc || origTipo !== formTipo) {
        setFormError("No se puede modificar la identificación de un cliente con historial activo");
        setIsSubmitting(false);
        return;
      }
    }

    try {
      const endpoint = isEditing ? `/clientes/${selectedId}` : "/clientes";
      const method = isEditing ? "PUT" : "POST";

      await apiFetch(endpoint, {
        method,
        body: {
          nombre: form.nombre,
          tipo_documento: form.tipo_documento,
          numero_documento: finalDocumento,
          email: form.email,
          direccion: form.direccion,
          ciudad: form.ciudad || null,
          telefono: form.telefono,
        },
      });
      setIsSubmitting(false);
      await fetchClientes(); // Refrescar tabla
      handleCloseModal(); // Limpiar y cerrar
      showToast(`Cliente ${isEditing ? "actualizado" : "registrado"} correctamente.`);
    } catch (err) {
      const rawMsg = (err?.message || "").toLowerCase();

      if (
        rawMsg.includes("unicidad") ||
        rawMsg.includes("unique") ||
        rawMsg.includes("duplicate") ||
        rawMsg.includes("ya existe") ||
        rawMsg.includes("conflict")
      ) {
        if (rawMsg.includes("documento") || rawMsg.includes("identificaci")) {
          setFormError(
            `El número de identificación "${form.documento}" ya está registrado. Verifique el documento e intente de nuevo.`,
          );
        } else if (rawMsg.includes("email") || rawMsg.includes("correo")) {
          setFormError(`El email "${form.email}" ya está en uso por otro cliente. Use un correo diferente.`);
        } else if (rawMsg.includes("nombre")) {
          setFormError(`Ya existe un cliente registrado con el nombre "${form.nombre}".`);
        } else {
          setFormError(
            `Error al guardar cliente: el número de identificación "${form.documento}" o el email "${form.email}" ya pertenecen a un cliente registrado. Por favor, revise estos campos.`,
          );
        }
      } else {
        setFormError(err?.message || "No se pudo guardar el cliente.");
      }
      setIsSubmitting(false);
    }
  };

  const rows = useMemo(() => {
    let filtered = clientes;

    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      if (params.get("status") === "inactivo") {
        filtered = clientes.filter((c) => !c.activo);
      }
    }

    if (searchTerm.trim() !== "") {
      const lower = searchTerm.toLowerCase();
      filtered = filtered.filter(
        (c) =>
          (c.nombre && c.nombre.toLowerCase().includes(lower)) ||
          ((c.numero_documento || c.documento) &&
            String(c.numero_documento || c.documento)
              .toLowerCase()
              .includes(lower)) ||
          (c.email && c.email.toLowerCase().includes(lower)),
      );
    }

    return filtered.map((cliente) => ({
      ...cliente,
      documento: cliente.numero_documento || cliente.documento,
      saldo_favor_disponible: Number(cliente.saldo_favor_disponible || 0),
      total_saldo_favor: Number(cliente.total_saldo_favor || 0),
      saldos_favor_activos: Number(cliente.saldos_favor_activos || 0),
      id: cliente.id ?? cliente.numero_documento ?? cliente.documento ?? Math.random(),
    }));
  }, [clientes, searchTerm]);

  const saldoFavorSummary = useMemo(
    () =>
      rows.reduce(
        (acc, cliente) => {
          acc.totalDisponible += Number(cliente.saldo_favor_disponible || 0);
          acc.totalHistorico += Number(cliente.total_saldo_favor || 0);
          if (Number(cliente.saldo_favor_disponible || 0) > 0) acc.clientesConSaldo += 1;
          return acc;
        },
        { totalDisponible: 0, totalHistorico: 0, clientesConSaldo: 0 },
      ),
    [rows],
  );

  return (
    <div className="glass-card relative flex h-full flex-col overflow-hidden">
      <header className="z-10 shrink-0 border-b border-slate-200/60 bg-white/40 px-6 py-6 backdrop-blur-xl md:px-10">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="pill w-fit bg-cyan-100 text-cyan-700">Clientes</div>
            <h1 className="mt-4 text-2xl font-semibold text-slate-900 md:text-3xl">Gestión de clientes</h1>
            <p className="mt-2 text-sm text-slate-600">
              Administra la información de tus clientes y controla su estado operativo.
            </p>
          </div>
          <div className="flex flex-col sm:flex-row gap-4 items-center mt-4 md:mt-0">
            <div className="grid w-full gap-3 sm:w-auto sm:grid-cols-3">
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-center shadow-sm">
                <div className="text-[10px] font-black uppercase tracking-[0.28em] text-emerald-600">Saldo Disponible</div>
                <div className="mt-2 text-lg font-black text-emerald-900">{money(saldoFavorSummary.totalDisponible)}</div>
              </div>
              <div className="rounded-2xl border border-cyan-200 bg-cyan-50 px-4 py-3 text-center shadow-sm">
                <div className="text-[10px] font-black uppercase tracking-[0.28em] text-cyan-600">Histórico Crédito</div>
                <div className="mt-2 text-lg font-black text-cyan-900">{money(saldoFavorSummary.totalHistorico)}</div>
              </div>
              <div className="rounded-2xl border border-slate-200 bg-white px-4 py-3 text-center shadow-sm">
                <div className="text-[10px] font-black uppercase tracking-[0.28em] text-slate-500">Clientes Con Saldo</div>
                <div className="mt-2 text-lg font-black text-slate-900">{saldoFavorSummary.clientesConSaldo}</div>
              </div>
            </div>
            <div className="relative w-full sm:w-80">
              <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3.5">
                <svg className="h-4 w-4 text-cyan-600/70" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2.5}
                    d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                  />
                </svg>
              </div>
              <input
                type="text"
                style={{ paddingLeft: "42px", paddingRight: "36px" }}
                className="soft-input w-full py-2.5 bg-white/70 border-slate-200/80 shadow-sm focus:bg-white focus:ring-2 focus:ring-cyan-500/30 font-medium text-slate-900 transition-all placeholder:text-slate-400 placeholder:font-normal"
                placeholder="Buscar por Nombre, NIT o Correo..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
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

            <button
              onClick={() => handleOpenModal()}
              className="cta-button w-full sm:w-auto flex items-center justify-center gap-2 whitespace-nowrap"
            >
              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
              </svg>
              Nuevo Cliente
            </button>
          </div>
        </div>
      </header>
      <div className="flex-1 overflow-x-auto">
        <div className="flex h-full min-w-[1150px] flex-col">
          {!loading && !error && rows.length > 0 && (
            <div
              className="header-scroll-sync shrink-0 pl-6 pr-6 pt-6 md:pl-10 md:pr-[calc(2.5rem+16px)] overflow-y-hidden"
              style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
            >
              <style
                dangerouslySetInnerHTML={{
                  __html: `
                .header-scroll-sync::-webkit-scrollbar { display: none; }
              `,
                }}
              />
              <div className="grid grid-cols-[1.7fr_1.15fr_2.1fr_1.35fr_1fr_1.35fr] items-center rounded-2xl bg-blue-100 px-6 py-4 border-2 border-slate-900 shadow-md backdrop-blur-md divide-x divide-black/50">
                <span className="text-center text-xs font-bold uppercase tracking-wider text-slate-500">
                  Nombre / Razón Social
                </span>
                <span className="text-center text-xs font-bold uppercase tracking-wider text-slate-500">
                  Identificación
                </span>
                <span className="text-center text-xs font-bold uppercase tracking-wider text-slate-500">Contacto</span>
                <span className="text-center text-xs font-bold uppercase tracking-wider text-slate-500">
                  Ciudad / Dirección
                </span>
                <span className="text-center text-xs font-bold uppercase tracking-wider text-slate-500">Finanzas</span>
                <span className="text-center text-xs font-bold uppercase tracking-wider text-slate-500">Acciones</span>
              </div>
            </div>
          )}

          <div className="flex-1 overflow-y-auto px-6 py-4 md:px-10" style={{ scrollbarGutter: "stable" }}>
            {loading ? (
              <div className="flex h-40 flex-col items-center justify-center gap-3">
                <svg
                  className="h-8 w-8 animate-spin text-cyan-600"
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
                <p className="text-sm font-medium text-slate-500">Cargando clientes...</p>
              </div>
            ) : null}

            {error ? (
              <p className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</p>
            ) : null}

            {!loading && !error && (
              <div className="flex flex-col gap-2 pb-10">
                {rows.length ? (
                  rows.map((cliente) => (
                    <div
                      key={cliente.id}
                      className={`group grid grid-cols-[1.7fr_1.15fr_2.1fr_1.35fr_1fr_1.35fr] items-center rounded-2xl bg-white px-6 py-4 shadow-sm transition-all duration-300 hover:-translate-y-1 border border-slate-900/30 ${!cliente.activo ? "opacity-60 grayscale-[0.3]" : ""
                        }`}
                    >
                      <div className="text-center text-sm font-medium text-slate-900 px-2">
                        {cliente.nombre || "Sin nombre"}
                        {!cliente.activo && (
                          <span className="ml-2 inline-flex items-center rounded bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-800 uppercase">
                            Inactivo
                          </span>
                        )}
                      </div>
                      <div className="flex flex-col items-center justify-center gap-1.5 border-l border-slate-900/30 px-3 text-center text-sm text-slate-600">
                        <span className="bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider border border-slate-200 shadow-sm">
                          {cliente.tipo_documento}
                        </span>
                        <span>{cliente.documento || "-"}</span>
                      </div>
                      <div className="flex flex-col items-center justify-center gap-1.5 border-l border-slate-900/30 px-3 text-center text-sm text-slate-600">
                        {cliente.email ? (
                          <a
                            href={`mailto:${cliente.email}`}
                            className="inline-flex items-center gap-1.5 hover:text-cyan-600 transition-colors"
                          >
                            <svg
                              className="w-3.5 h-3.5 opacity-70"
                              fill="none"
                              viewBox="0 0 24 24"
                              stroke="currentColor"
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
                              />
                            </svg>
                            <span className="truncate max-w-[220px]">{cliente.email}</span>
                          </a>
                        ) : null}
                        {cliente.telefono ? (
                          <a
                            target="_blank"
                            rel="noopener noreferrer"
                            href={
                              "https://wa.me/" +
                              cliente.telefono.replace(/\\D/g, "") +
                              "?text=" +
                              encodeURIComponent(
                                "Hola " + (cliente.nombre || "") + ", te saludamos de nuestra empresa...",
                              )
                            }
                            className="inline-flex items-center gap-1 hover:text-green-600 transition-colors group/wa"
                          >
                            <svg
                              className="w-[15px] h-[15px] text-[#25D366] opacity-80 group-hover/wa:opacity-100 transition-opacity"
                              fill="currentColor"
                              viewBox="0 0 24 24"
                            >
                              <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51a12.8 12.8 0 0 0-.57-.01c-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 0 1-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 0 1 2.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 0 0 5.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 0 0-3.48-8.413Z" />
                            </svg>
                            {cliente.telefono}
                          </a>
                        ) : null}
                      </div>
                      <div className="flex flex-col items-center justify-center gap-1.5 border-l border-slate-900/30 px-3 text-center text-sm text-slate-600">
                        {cliente.ciudad ? (
                          <span className="inline-flex items-center gap-1 font-semibold text-slate-800 text-xs">
                            <svg
                              className="w-3 h-3 text-cyan-500 flex-shrink-0"
                              fill="currentColor"
                              viewBox="0 0 24 24"
                            >
                              <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z" />
                            </svg>
                            <span className="truncate max-w-[120px]" title={cliente.ciudad}>
                              {cliente.ciudad}
                            </span>
                          </span>
                        ) : (
                          <span className="text-slate-400 text-xs italic">Sin ciudad</span>
                        )}
                        {cliente.direccion ? (
                          <a
                            target="_blank"
                            rel="noopener noreferrer"
                            href={"https://maps.google.com/?q=" + encodeURIComponent(cliente.direccion)}
                            className="inline-flex items-center gap-1 text-slate-500 hover:text-cyan-600 transition-colors group/map"
                          >
                            <svg
                              className="w-[13px] h-[13px] opacity-70 group-hover/map:opacity-100 flex-shrink-0"
                              fill="none"
                              viewBox="0 0 24 24"
                              stroke="currentColor"
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"
                              />
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"
                              />
                            </svg>
                            <span className="truncate max-w-[110px] text-xs" title={cliente.direccion}>
                              {cliente.direccion}
                            </span>
                          </a>
                        ) : null}
                      </div>
                      <div className="flex flex-col items-center justify-center gap-1.5 border-l border-slate-900/30 pl-2">
                        <span className="font-bold text-slate-700">{money(cliente.total_ventas || 0)}</span>
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${cliente.estado_financiero === "DEUDOR"
                              ? "bg-rose-100 text-rose-700 border border-rose-200"
                              : "bg-emerald-100 text-emerald-700 border border-emerald-200"
                            }`}
                        >
                          {cliente.estado_financiero || "AL DIA"}
                        </span>
                        {cliente.saldo_favor_disponible > 0 ? (
                          <>
                            <button
                              type="button"
                              onClick={() => openSaldoFavorModal(cliente)}
                              className="rounded-full border border-emerald-300 bg-emerald-100 px-3 py-1 text-[10px] font-black uppercase tracking-[0.2em] text-emerald-700 transition hover:border-emerald-500 hover:bg-emerald-200"
                              title="Ver saldo a favor disponible"
                            >
                              Crédito {money(cliente.saldo_favor_disponible)}
                            </button>
                            <span className="text-[10px] font-semibold uppercase tracking-[0.18em] text-slate-500">
                              {cliente.saldos_favor_activos} activo{cliente.saldos_favor_activos === 1 ? "" : "s"}
                            </span>
                          </>
                        ) : null}
                      </div>
                      <div className="flex items-center justify-center gap-1 border-l border-slate-900/30 pl-1">
                        <button
                          onClick={() => handleEdit(cliente)}
                          disabled={!cliente.activo}
                          className={`rounded-lg px-3 py-1.5 text-xs font-semibold text-white transition-colors ${cliente.activo
                              ? "bg-blue-600 hover:bg-blue-700 shadow-blue-500/20 shadow-md"
                              : "bg-slate-400 cursor-not-allowed shadow-none"
                            } disabled:opacity-50`}
                          title={cliente.activo ? "Editar Cliente" : "No se puede editar un cliente inactivo"}
                        >
                          Editar
                        </button>

                        {(userRole === "SUPERUSUARIO" || userRole === "ADMIN") && (
                          <button
                            onClick={() => handleToggleStatus(cliente)}
                            disabled={togglingId === cliente.id}
                            className={`rounded-lg px-1.5 py-1.5 text-xs font-semibold text-white transition-colors ${cliente.activo
                                ? "bg-amber-500 hover:bg-amber-600 shadow-amber-500/20 shadow-md"
                                : "bg-cyan-600 hover:bg-cyan-700 shadow-cyan-500/20 shadow-md"
                              } ${togglingId === cliente.id ? "cursor-wait opacity-50" : ""}`}
                            title={cliente.activo ? "Inactivar Cliente" : "Activar Cliente"}
                          >
                            {togglingId === cliente.id ? "..." : cliente.activo ? "Inactivar" : "Activar"}
                          </button>
                        )}

                        {userRole === "SUPERUSUARIO" && (
                          <button
                            onClick={() => handleDeleteClick(cliente)}
                            disabled={cliente.tieneHistorial === 1 || cliente.tieneHistorial === true}
                            className={`rounded-lg px-1.5 py-1.5 text-xs font-semibold transition-colors ${cliente.tieneHistorial === 1 || cliente.tieneHistorial === true
                                ? "bg-red-100 text-red-400 cursor-not-allowed opacity-80"
                                : "bg-red-600 hover:bg-red-700 text-white shadow-red-500/20 shadow-md"
                              }`}
                            title={
                              cliente.tieneHistorial === 1 || cliente.tieneHistorial === true
                                ? "No se puede eliminar: Cliente con transacciones asociadas"
                                : "Eliminar Cliente"
                            }
                          >
                            Borrar
                          </button>
                        )}
                      </div>
                    </div>
                  ))
                ) : (
                  <div className="rounded-2xl border border-dashed border-slate-300 py-12 text-center text-sm text-slate-500">
                    No hay clientes registrados todavía.
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
      {isModalOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 px-4 py-8 backdrop-blur-[2px]">
          <div className="glass-card w-full max-w-2xl h-fit animate-in fade-in zoom-in-95 duration-200 overflow-hidden p-0">
            {/* Franja superior para distinguir el modo de creación o edición */}
            <div className={`h-1.5 w-full shrink-0 ${isEditing ? "bg-blue-600" : "bg-emerald-500"}`}></div>
            <div className="p-8">
              {/* Encabezado del formulario de cliente */}
              <div className="flex items-start justify-between">
                <div>
                  <h2 className="text-xl font-semibold text-slate-900">
                    {isEditing ? "Editar Cliente" : "Nuevo Cliente"}
                  </h2>
                  <p className="mt-1 text-sm text-slate-500">
                    {isEditing
                      ? "Actualiza la información del cliente."
                      : "Completa la información para registrar el cliente."}
                  </p>
                </div>
                <button className="ghost-button" type="button" onClick={handleCloseModal}>
                  Cerrar
                </button>
              </div>

              {/* Contenedor principal del formulario */}
              <div className="mt-6">
                <form className="flex flex-col gap-6" onSubmit={handleSubmit}>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                    {/* Datos generales de contacto */}
                    <div className="space-y-4">
                      <h3 className="text-sm font-bold text-cyan-600 uppercase tracking-widest border-b border-slate-200 pb-2">
                        Datos Personales
                      </h3>

                      <label className="block text-sm font-medium text-slate-700">
                        Nombre / Razón Social
                        <input
                          className="soft-input mt-2 w-full text-slate-950 font-bold placeholder:text-slate-400 placeholder:font-normal"
                          name="nombre"
                          value={form.nombre || ""}
                          onChange={handleChange}
                          required
                          placeholder="Ej. Drumon S.A.S."
                        />
                      </label>

                      <label className="block text-sm font-medium text-slate-700">
                        Email
                        <input
                          className="soft-input mt-2 w-full text-slate-950 font-bold placeholder:text-slate-400 placeholder:font-normal"
                          type="email"
                          name="email"
                          value={form.email || ""}
                          onChange={handleChange}
                          required
                          placeholder="contacto@empresa.com"
                        />
                      </label>

                      <label className="block text-sm font-medium text-slate-700">
                        Teléfono
                        <input
                          className="soft-input mt-2 w-full text-slate-950 font-bold placeholder:text-slate-400 placeholder:font-normal"
                          name="telefono"
                          value={form.telefono || ""}
                          onChange={handleChange}
                          required
                          placeholder="Ej. 3001234567"
                        />
                      </label>

                      <label className="block text-sm font-medium text-slate-700">
                        Dirección
                        <input
                          className="soft-input mt-2 w-full text-slate-950 font-bold placeholder:text-slate-400 placeholder:font-normal"
                          name="direccion"
                          value={form.direccion || ""}
                          onChange={handleChange}
                          required
                          placeholder="Ej. Calle 45 # 23-10, Bogotá"
                        />
                      </label>
                    </div>

                    {/* Datos fiscales y de ubicación */}
                    <div className="space-y-4">
                      <h3 className="text-sm font-bold text-cyan-600 uppercase tracking-widest border-b border-slate-200 pb-2">
                        Datos Fiscales
                      </h3>

                      <label className="block text-sm font-medium text-slate-700">
                        Tipo de documento
                        <select
                          className={`soft-input mt-2 w-full text-slate-950 font-bold ${isEditing && form.tieneHistorial ? "bg-slate-100 text-slate-500 cursor-not-allowed" : ""}`}
                          name="tipo_documento"
                          value={form.tipo_documento || ""}
                          onChange={handleChange}
                          disabled={isEditing && form.tieneHistorial}
                          title={
                            isEditing && form.tieneHistorial
                              ? "No puedes cambiar el documento de un cliente con historial contable."
                              : ""
                          }
                        >
                          <option value="" disabled className="font-normal text-slate-400">
                            Seleccionar tipo...
                          </option>
                          {DOC_TYPES.map((type) => (
                            <option key={type.value} value={type.value}>
                              {type.label}
                            </option>
                          ))}
                        </select>
                      </label>

                      <label className="block text-sm font-medium text-slate-700">
                        Número de identificación
                        <div className="mt-2 flex gap-2 w-full">
                          <input
                            className={`soft-input flex-1 w-full text-slate-950 font-bold ${isEditing && form.tieneHistorial ? "bg-slate-100 text-slate-500 cursor-not-allowed" : ""}`}
                            name="documento"
                            value={form.documento}
                            onChange={handleChange}
                            required
                            disabled={isEditing && form.tieneHistorial}
                            readOnly={isEditing && form.tieneHistorial}
                            title={
                              isEditing && form.tieneHistorial
                                ? "No puedes cambiar el documento de un cliente con historial contable."
                                : ""
                            }
                            placeholder={form.tipo_documento === "NIT" ? "Ej. 900123456" : "Ej. 1020304050"}
                          />
                          {form.tipo_documento === "NIT" && (
                            <div className="flex items-center gap-2 w-20">
                              <span className="text-slate-400 font-bold">-</span>
                              <input
                                className={`soft-input w-full text-center px-1 text-slate-950 font-bold ${isEditing && form.tieneHistorial ? "bg-slate-100 text-slate-500 cursor-not-allowed" : ""}`}
                                name="dv"
                                value={form.dv}
                                onChange={handleChange}
                                required
                                disabled={isEditing && form.tieneHistorial}
                                readOnly={isEditing && form.tieneHistorial}
                                placeholder="DV"
                                maxLength={1}
                              />
                            </div>
                          )}
                        </div>
                      </label>

                      <div className="block text-sm font-medium text-slate-700">
                        Ciudad / Municipio
                        <div
                          className="relative mt-2"
                          ref={() => {}}
                        >
                          <button
                            type="button"
                            ref={ciudadButtonRef}
                            onClick={() => {
                              setCiudadOpen((v) => !v);
                              setCiudadSearch("");
                            }}
                            className="soft-input w-full text-left flex items-center justify-between text-slate-950 font-bold"
                          >
                            <span className={form.ciudad ? "text-slate-900" : "text-slate-400 font-normal"}>
                              {form.ciudad || "Buscar ciudad o municipio..."}
                            </span>
                            <svg
                              className={`h-4 w-4 text-slate-400 flex-shrink-0 transition-transform ${ciudadOpen ? "rotate-180" : ""}`}
                              fill="none"
                              viewBox="0 0 24 24"
                              stroke="currentColor"
                            >
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                            </svg>
                          </button>
                          {ciudadOpen && (
                            <div
                              ref={ciudadDropdownRef}
                              className="absolute left-0 right-0 rounded-2xl bg-white border border-slate-200 shadow-2xl z-[200] overflow-hidden"
                              style={{
                                bottom:
                                  ciudadButtonRef.current?.getBoundingClientRect().bottom > window.innerHeight - 300
                                    ? "100%"
                                    : "auto",
                                top:
                                  ciudadButtonRef.current?.getBoundingClientRect().bottom > window.innerHeight - 300
                                    ? "auto"
                                    : "100%",
                                marginTop: "4px",
                                marginBottom: "4px",
                              }}
                            >
                              <div className="p-3 border-b border-slate-100 bg-slate-50">
                                <div className="relative">
                                  <svg
                                    className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400"
                                    fill="none"
                                    stroke="currentColor"
                                    viewBox="0 0 24 24"
                                  >
                                    <path
                                      strokeLinecap="round"
                                      strokeLinejoin="round"
                                      strokeWidth="2.5"
                                      d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                                    />
                                  </svg>
                                  <input
                                    type="text"
                                    className="w-full text-xs font-medium text-slate-900 border border-slate-200 rounded-lg focus:border-cyan-400 focus:ring-1 focus:ring-cyan-300 pl-8 pr-3 py-2 bg-white placeholder:text-slate-400"
                                    placeholder="Buscar municipio o departamento..."
                                    autoFocus
                                    value={ciudadSearch}
                                    onChange={(e) => setCiudadSearch(e.target.value)}
                                  />
                                </div>
                              </div>
                              <div className="overflow-y-auto" style={{ maxHeight: "220px" }}>
                                {COLOMBIA_DATA.map((dept) => {
                                  const filteredMunis = dept.municipios.filter(
                                    (m) =>
                                      normalize(m).includes(normalize(ciudadSearch)) ||
                                      normalize(dept.departamento).includes(normalize(ciudadSearch)),
                                  );
                                  if (!filteredMunis.length) return null;
                                  return (
                                    <div key={dept.departamento}>
                                      <div className="px-4 py-1.5 text-[10px] font-bold uppercase tracking-widest text-slate-400 bg-slate-50 sticky top-0">
                                        {dept.departamento}
                                      </div>
                                      {filteredMunis.map((muni) => (
                                        <button
                                          key={muni}
                                          type="button"
                                          className="w-full text-left px-5 py-2 text-sm text-slate-800 hover:bg-cyan-50 hover:text-cyan-700 transition-colors"
                                          onClick={() => {
                                            setForm((prev) => ({ ...prev, ciudad: `${muni}, ${dept.departamento}` }));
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
                  </div>

                  {formError ? (
                    <p className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                      {formError}
                    </p>
                  ) : null}

                  <div className="flex flex-wrap gap-3 pt-4 border-t border-slate-100">
                    <button className="cta-button" type="submit" disabled={isSubmitting}>
                      {isSubmitting ? "Guardando..." : isEditing ? "Actualizar cliente" : "Guardar cliente"}
                    </button>
                    <button className="ghost-button" type="button" onClick={handleCloseModal}>
                      Cancelar
                    </button>
                  </div>
                </form>
              </div>
            </div>
          </div>
        </div>
      ) : null}
      {saldoFavorModalOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 px-4 py-8 backdrop-blur-[2px]">
          <div className="glass-card w-full max-w-3xl overflow-hidden p-0">
            <div className="h-1.5 w-full bg-emerald-500" />
            <div className="p-8">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2 className="text-xl font-semibold text-slate-900">Saldo a favor del cliente</h2>
                  <p className="mt-1 text-sm text-slate-500">
                    {saldoFavorData?.cliente?.nombre || "Cliente"} · {saldoFavorData?.cliente?.numero_documento || "Sin documento"}
                  </p>
                </div>
                <button className="ghost-button" onClick={closeSaldoFavorModal}>Cerrar</button>
              </div>

              {saldoFavorLoading ? (
                <div className="py-14 text-center text-sm text-slate-500">Cargando saldo a favor...</div>
              ) : saldoFavorData ? (
                <>
                  <div className="mt-6 grid gap-3 md:grid-cols-3">
                    <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-5 py-4">
                      <div className="text-[10px] font-black uppercase tracking-[0.26em] text-emerald-600">Disponible</div>
                      <div className="mt-2 text-2xl font-black text-emerald-900">{money(saldoFavorData.cliente?.saldo_favor_disponible)}</div>
                    </div>
                    <div className="rounded-2xl border border-cyan-200 bg-cyan-50 px-5 py-4">
                      <div className="text-[10px] font-black uppercase tracking-[0.26em] text-cyan-600">Histórico</div>
                      <div className="mt-2 text-2xl font-black text-cyan-900">{money(saldoFavorData.cliente?.total_saldo_favor)}</div>
                    </div>
                    <div className="rounded-2xl border border-slate-200 bg-white px-5 py-4">
                      <div className="text-[10px] font-black uppercase tracking-[0.26em] text-slate-500">Registros activos</div>
                      <div className="mt-2 text-2xl font-black text-slate-900">{saldoFavorData.cliente?.saldos_favor_activos || 0}</div>
                    </div>
                  </div>

                  <div className="mt-6 overflow-hidden rounded-2xl border border-slate-200">
                    <div className="grid grid-cols-[130px_140px_150px_1fr_130px_120px] bg-slate-100 px-5 py-3 text-[11px] font-black uppercase tracking-[0.22em] text-slate-600">
                      <span>Registro</span>
                      <span>Factura</span>
                      <span>Nota crédito</span>
                      <span>Motivo</span>
                      <span className="text-right">Monto</span>
                      <span className="text-right">Disponible</span>
                    </div>
                    {saldoFavorData.movimientos?.length ? (
                      saldoFavorData.movimientos.map((item) => (
                        <div key={item.id} className="grid grid-cols-[130px_140px_150px_1fr_130px_120px] items-center border-t border-slate-200 bg-white px-5 py-3 text-sm text-slate-700">
                          <div>
                            <div className="font-semibold text-slate-900">SF-{item.id}</div>
                            <div className="text-xs text-slate-400">{item.estado || "ACTIVO"}</div>
                          </div>
                          <div>{item.factura_numero || "—"}</div>
                          <div>NC-{item.nota_credito_id || "—"}</div>
                          <div className="pr-3">{item.nota_motivo || "Nota crédito"}</div>
                          <div className="text-right font-semibold">{money(item.monto)}</div>
                          <div className="text-right font-black text-emerald-700">{money(item.saldo_disponible)}</div>
                        </div>
                      ))
                    ) : (
                      <div className="bg-white px-5 py-10 text-center text-sm text-slate-500">
                        Este cliente no registra saldos a favor.
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <div className="py-14 text-center text-sm text-slate-500">No se encontró información de saldo a favor.</div>
              )}
            </div>
          </div>
        </div>
      ) : null}

      {clientToDelete ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 px-4 py-8 backdrop-blur-[2px]">
          <div className="glass-card w-full max-w-sm p-0 animate-in fade-in zoom-in-95 duration-200 overflow-hidden">
            {/* Franja Superior de Eliminación */}
            <div className="h-1.5 w-full bg-rose-600 shrink-0"></div>
            <div className="p-8">
              <h2 className="text-xl font-semibold text-slate-900">¿Eliminar cliente?</h2>
              <p className="mt-2 text-sm text-slate-600">
                Estás a punto de eliminar a <strong>{clientToDelete.nombre}</strong>. Esta acción borrará sus datos de
                forma permanente.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                <button
                  className="w-full rounded-xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-red-700 disabled:opacity-50 disabled:cursor-wait"
                  onClick={confirmDelete}
                  disabled={isDeleting}
                >
                  {isDeleting ? "Eliminando..." : "Sí, eliminar."}
                </button>
                <button
                  className="w-full ghost-button"
                  onClick={() => !isDeleting && setClientToDelete(null)}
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
          className={`fixed bottom-6 right-6 z-50 rounded-xl px-5 py-3 shadow-[0_10px_40px_-10px_rgba(0,0,0,0.3)] transition-all animate-in slide-in-from-bottom-5 fade-in duration-300 flex items-center gap-3 ${toast.type === "success" ? "bg-cyan-600 text-white" : "bg-rose-600 text-white"}`}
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
