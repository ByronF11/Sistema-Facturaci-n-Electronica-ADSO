/**
 * @file page.js
 * @description Módulo emisor de Facturas de Venta. Pantalla principal para 
 * visualizar el histórico y proceder con anulaciones o seguimiento de estados (POS).
 */

"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Image from "next/image";
import { apiFetch } from "@/lib/api";
import { decodeAccessToken } from "@/lib/auth";

const PAYMENT_METHODS = [
  ["EFECTIVO", "Efectivo"],
  ["TARJETA_CREDITO", "Tarjeta Crédito"],
  ["TARJETA_DEBITO", "Tarjeta Débito"],
  ["TRANSFERENCIA", "Transferencia"],
  ["CHEQUE", "Cheque"],
  ["OTRO", "Otro"],
];

const money = (v) =>
  new Intl.NumberFormat("es-CO", { style: "currency", currency: "COP", minimumFractionDigits: 0 }).format(
    Number(v || 0),
  );

const dateTime = (v) =>
  v ? new Intl.DateTimeFormat("es-CO", { dateStyle: "medium", timeStyle: "short" }).format(new Date(v)) : "—";

const facNumber = (f) => f?.numero || `FAC-${String(f?.id || 0).padStart(4, "0")}`;
const facStatus = (f) => (f?.estado === "ANULADA" ? "ANULADA" : f?.estado === "PAGADA" ? "PAGADA" : "PENDIENTE");

const badgeClass = (status) =>
  status === "PAGADA"
    ? "bg-emerald-100 text-emerald-700 border-emerald-200"
    : status === "ANULADA"
      ? "bg-rose-100 text-rose-700 border-rose-200"
      : "bg-amber-100 text-amber-700 border-amber-200";

const originBadgeClass = (isPos) =>
  isPos ? "bg-cyan-100 text-cyan-700 border-cyan-200" : "bg-slate-100 text-slate-700 border-slate-200";

const TABLE_GRID = "grid-cols-[190px_240px_minmax(500px,1.8fr)_minmax(240px,1.45fr)_190px_210px_210px_180px_460px]";

const phoneToWhatsApp = (value) => {
  const digits = String(value || "").replace(/[^\d]/g, "");
  if (!digits) return "";
  if (digits.startsWith("57")) return digits;
  if (digits.length === 10) return `57${digits}`;
  return digits;
};

function buildNotificationMessage(factura) {
  return [
    `Hola ${factura?.cliente_nombre || "cliente"},`,
    "",
    `Te compartimos la factura ${facNumber(factura)} por valor de ${money(factura?.total)}.`,
    `Estado actual: ${facStatus(factura)}.`,
    "",
    "Gracias por tu compra.",
  ].join("\n");
}

export default function FacturasPage() {
  const [rows, setRows] = useState([]);
  const [clientes, setClientes] = useState([]);
  const [productos, setProductos] = useState([]);
  const [almacenes, setAlmacenes] = useState([]);
  const [config, setConfig] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [role, setRole] = useState(null);
  const [filters, setFilters] = useState({
    numero: "",
    cliente_id: "TODOS",
    estado: "TODOS",
    origen: "TODOS",
    fecha_desde: "",
    fecha_hasta: "",
  });
  const [pagination, setPagination] = useState({ page: 1, limit: 20, totalPages: 1, totalCount: 0 });
  const [detail, setDetail] = useState(null);
  const [pagos, setPagos] = useState([]);
  const [detailOpen, setDetailOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [abonoOpen, setAbonoOpen] = useState(false);
  const [abonoForm, setAbonoForm] = useState({ monto: "", metodo_pago: "EFECTIVO" });
  const [savingAbono, setSavingAbono] = useState(false);
  const [anularOpen, setAnularOpen] = useState(false);
  const [anularMotivo, setAnularMotivo] = useState("");
  const [savingAnular, setSavingAnular] = useState(false);
  const [manualOpen, setManualOpen] = useState(false);
  const [draftFactura, setDraftFactura] = useState(null);
  const [draftForm, setDraftForm] = useState({ cliente_id: "", motivo: "" });
  const [draftDetailForm, setDraftDetailForm] = useState({ producto_id: "", almacen_id: "", cantidad: "1" });
  const [creatingDraft, setCreatingDraft] = useState(false);
  const [addingDraftDetail, setAddingDraftDetail] = useState(false);
  const [confirmingDraft, setConfirmingDraft] = useState(false);
  const [toast, setToast] = useState(null);

  const showToast = useCallback((message, type = "success") => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3500);
  }, []);

  const fetchClientes = useCallback(async () => {
    try {
      const res = await apiFetch("/clientes?limit=200");
      setClientes(res?.data?.items ?? res?.data ?? []);
    } catch {
      setClientes([]);
    }
  }, []);

  const fetchAuxiliaryDraftData = useCallback(async () => {
    try {
      const [productosRes, almacenesRes] = await Promise.all([
        apiFetch("/productos?limit=200"),
        apiFetch("/almacenes"),
      ]);
      setProductos((productosRes?.data?.items ?? productosRes?.data ?? []).filter((item) => item.activo));
      setAlmacenes((almacenesRes?.data?.items ?? almacenesRes?.data ?? []).filter((item) => item.activo));
    } catch {
      setProductos([]);
      setAlmacenes([]);
    }
  }, []);

  const fetchRows = useCallback(
    async (page = 1) => {
      setLoading(true);
      setError("");
      try {
        const p = new URLSearchParams({
          page: String(page),
          limit: String(pagination.limit),
          sort: "created_at",
          order: "DESC",
        });
        if (filters.numero.trim()) p.set("numero", filters.numero.trim());
        if (filters.cliente_id !== "TODOS") p.set("cliente_id", filters.cliente_id);
        if (filters.estado !== "TODOS") p.set("estado", filters.estado);
        if (filters.origen !== "TODOS") p.set("origen", filters.origen);
        if (filters.fecha_desde) p.set("fecha_desde", filters.fecha_desde);
        if (filters.fecha_hasta) p.set("fecha_hasta", filters.fecha_hasta);
        const res = await apiFetch(`/facturas?${p}`);
        setRows(res?.data?.items ?? []);
        setPagination((prev) => ({ ...prev, ...(res?.data?.meta ?? {}), page: res?.data?.meta?.page || page }));
      } catch (err) {
        setError(err?.message || "No se pudo cargar el historial de facturas.");
      } finally {
        setLoading(false);
      }
    },
    [filters, pagination.limit],
  );

  const loadDetail = useCallback(
    async (id, open = true) => {
      setDetailLoading(true);
      try {
        const [facturaRes, pagosRes] = await Promise.all([
          apiFetch(`/facturas/${id}`),
          apiFetch(`/pagos/factura/${id}`),
        ]);
        setDetail(facturaRes?.data ?? null);
        setPagos(pagosRes?.data?.pagos ?? []);
        if (open) setDetailOpen(true);
      } catch (err) {
        showToast(err?.message || "No se pudo cargar el detalle.", "error");
      } finally {
        setDetailLoading(false);
      }
    },
    [showToast],
  );

  const handlePrint = useCallback(
    async (id, format) => {
      try {
        const { generateFacturaPdf } = await import("@/lib/pdf/facturaPdf");
        const [facturaRes, pagosRes, configRes] = await Promise.all([
          apiFetch(`/facturas/${id}`),
          apiFetch(`/pagos/factura/${id}`),
          apiFetch("/configuracion").catch(() => ({ data: {} })),
        ]);

        const opened = await generateFacturaPdf({
          factura: facturaRes?.data,
          pagos: pagosRes?.data?.pagos ?? [],
          config: configRes?.data ?? {},
          format,
        });

        if (!opened) {
          showToast("El PDF se generó, pero el navegador bloqueó la apertura automática.", "error");
        }
      } catch (err) {
        showToast(err?.message || "No se pudo generar el PDF de la factura.", "error");
      }
    },
    [showToast],
  );

  const loadFacturaBundle = useCallback(async (id) => {
    const [facturaRes, pagosRes, configRes] = await Promise.all([
      apiFetch(`/facturas/${id}`),
      apiFetch(`/pagos/factura/${id}`),
      apiFetch("/configuracion").catch(() => ({ data: {} })),
    ]);

    return {
      factura: facturaRes?.data,
      pagos: pagosRes?.data?.pagos ?? [],
      config: configRes?.data ?? {},
    };
  }, []);

  const downloadFacturaForDelivery = useCallback(async (bundle) => {
    const { createFacturaPdfFile } = await import("@/lib/pdf/facturaPdf");
    const file = await createFacturaPdfFile({
      factura: bundle.factura,
      pagos: bundle.pagos,
      config: bundle.config,
      format: "letter",
    });

    const fileUrl = URL.createObjectURL(file);
    const link = document.createElement("a");
    link.href = fileUrl;
    link.download = file.name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(fileUrl), 1500);

    return file;
  }, []);

  const handleEmailFactura = useCallback(
    async (id) => {
      try {
        const bundle = await loadFacturaBundle(id);
        if (!bundle.factura?.cliente_email) {
          showToast("Esta factura no tiene email de cliente registrado.", "error");
          return;
        }

        await downloadFacturaForDelivery(bundle);

        const subject = encodeURIComponent(
          `Factura ${facNumber(bundle.factura)} - ${bundle.config?.NOMBRE_EMPRESA || bundle.config?.RAZON_SOCIAL || "Sistema de Facturación"}`,
        );
        const body = encodeURIComponent(buildNotificationMessage(bundle.factura));

        window.location.href = `mailto:${bundle.factura.cliente_email}?subject=${subject}&body=${body}`;
      } catch (err) {
        showToast(err?.message || "No se pudo preparar el correo de la factura.", "error");
      }
    },
    [downloadFacturaForDelivery, loadFacturaBundle, showToast],
  );

  const handleWhatsAppFactura = useCallback(
    async (id) => {
      try {
        const bundle = await loadFacturaBundle(id);
        const phone = phoneToWhatsApp(bundle.factura?.cliente_telefono);

        if (!phone) {
          showToast("Esta factura no tiene teléfono de cliente registrado.", "error");
          return;
        }

        const { createFacturaPdfFile } = await import("@/lib/pdf/facturaPdf");
        const pdfFile = await createFacturaPdfFile({
          factura: bundle.factura,
          pagos: bundle.pagos,
          config: bundle.config,
          format: "letter",
        });

        if (navigator.canShare && navigator.share && navigator.canShare({ files: [pdfFile] })) {
          await navigator.share({
            files: [pdfFile],
            title: `Factura ${facNumber(bundle.factura)}`,
            text: buildNotificationMessage(bundle.factura),
          });
          return;
        }

        await downloadFacturaForDelivery(bundle);
        const text = encodeURIComponent(buildNotificationMessage(bundle.factura));
        window.open(`https://wa.me/${phone}?text=${text}`, "_blank", "noopener,noreferrer");
      } catch (err) {
        if (err?.name === "AbortError") return;
        showToast(err?.message || "No se pudo preparar el mensaje de WhatsApp.", "error");
      }
    },
    [downloadFacturaForDelivery, loadFacturaBundle, showToast],
  );

  useEffect(() => {
    const payload = decodeAccessToken();
    if (payload?.rol) setRole(String(payload.rol).toUpperCase());
    fetchClientes();
    fetchAuxiliaryDraftData();

    apiFetch("/configuracion")
      .then((response) => setConfig(response?.data || {}))
      .catch(() => setConfig({}));
  }, [fetchAuxiliaryDraftData, fetchClientes]);

  useEffect(() => {
    const t = setTimeout(() => fetchRows(1), 250);
    return () => clearTimeout(t);
  }, [fetchRows]);

  const saveAbono = async () => {
    if (!detail) return;
    setSavingAbono(true);
    try {
      await apiFetch("/pagos", {
        method: "POST",
        body: { factura_id: detail.id, monto: Number(abonoForm.monto || 0), metodo_pago: abonoForm.metodo_pago },
      });
      setAbonoOpen(false);
      showToast("Abono registrado correctamente.");
      await loadDetail(detail.id, false);
      await fetchRows(pagination.page);
    } catch (err) {
      showToast(err?.message || "No se pudo registrar el abono.", "error");
    } finally {
      setSavingAbono(false);
    }
  };

  const saveAnular = async () => {
    if (!detail) return;
    setSavingAnular(true);
    try {
      await apiFetch(`/facturas/${detail.id}/anular`, {
        method: "PUT",
        body: { motivo: anularMotivo || "Anulación desde historial" },
      });
      setAnularOpen(false);
      setDetailOpen(false);
      showToast("Factura anulada y stock restituido correctamente.");
      await fetchRows(pagination.page);
    } catch (err) {
      showToast(err?.message || "No se pudo anular la factura.", "error");
    } finally {
      setSavingAnular(false);
    }
  };

  const openManualDraft = () => {
    setDraftFactura(null);
    setDraftForm({ cliente_id: "", motivo: "" });
    setDraftDetailForm({ producto_id: "", almacen_id: "", cantidad: "1" });
    setManualOpen(true);
  };

  const createDraftFactura = async () => {
    setCreatingDraft(true);
    try {
      const response = await apiFetch("/facturas", {
        method: "POST",
        body: {
          cliente_id: Number(draftForm.cliente_id),
          motivo: draftForm.motivo || "Factura manual administrativa",
        },
      });
      setDraftFactura(response?.data ?? null);
      showToast("Borrador de factura creado correctamente.");
    } catch (err) {
      showToast(err?.message || "No se pudo crear el borrador de factura.", "error");
    } finally {
      setCreatingDraft(false);
    }
  };

  const refreshDraftFactura = useCallback(async (id) => {
    const response = await apiFetch(`/facturas/${id}`);
    setDraftFactura(response?.data ?? null);
  }, []);

  const addDraftDetail = async () => {
    if (!draftFactura?.id) return;
    setAddingDraftDetail(true);
    try {
      await apiFetch(`/facturas/${draftFactura.id}/detalles`, {
        method: "POST",
        body: {
          producto_id: Number(draftDetailForm.producto_id),
          almacen_id: Number(draftDetailForm.almacen_id),
          cantidad: Number(draftDetailForm.cantidad),
        },
      });
      await refreshDraftFactura(draftFactura.id);
      setDraftDetailForm({ producto_id: "", almacen_id: "", cantidad: "1" });
      showToast("Detalle agregado al borrador.");
    } catch (err) {
      showToast(err?.message || "No se pudo agregar el detalle.", "error");
    } finally {
      setAddingDraftDetail(false);
    }
  };

  const deleteDraftDetail = async (detalleId) => {
    if (!draftFactura?.id) return;
    try {
      await apiFetch(`/facturas/${draftFactura.id}/detalles/${detalleId}`, {
        method: "DELETE",
      });
      await refreshDraftFactura(draftFactura.id);
      showToast("Detalle eliminado del borrador.");
    } catch (err) {
      showToast(err?.message || "No se pudo eliminar el detalle.", "error");
    }
  };

  const confirmDraftFactura = async () => {
    if (!draftFactura?.id) return;
    setConfirmingDraft(true);
    try {
      await apiFetch(`/facturas/${draftFactura.id}/confirmar`, {
        method: "PUT",
      });
      setManualOpen(false);
      setDraftFactura(null);
      await fetchRows(1);
      showToast("Factura manual confirmada correctamente.");
    } catch (err) {
      showToast(err?.message || "No se pudo confirmar la factura.", "error");
    } finally {
      setConfirmingDraft(false);
    }
  };

  const selectedStatus = useMemo(() => (detail ? facStatus(detail) : null), [detail]);

  return (
    <div className="glass-card relative flex h-full flex-col overflow-hidden">
      <header className="z-10 shrink-0 border-b border-slate-200/60 bg-white/40 px-6 py-6 backdrop-blur-xl md:px-10">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="pill w-fit bg-cyan-100 text-cyan-700 font-black">Facturas</div>
            <h1 className="mt-4 text-2xl font-semibold text-slate-900 md:text-3xl">Gestión de Facturas</h1>
            <p className="mt-2 text-sm text-slate-600">Historial unificado de facturas POS y administrativas.</p>
            <div className="mt-4 flex items-center gap-3 rounded-2xl border border-slate-200 bg-white/70 px-4 py-3 shadow-sm w-fit">
              {config.LOGO_URL ? (
                <Image
                  src={config.LOGO_URL}
                  alt="Logo negocio"
                  width={40}
                  height={40}
                  unoptimized
                  className="h-10 w-10 rounded-xl object-cover"
                />
              ) : (
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-sm font-black text-slate-500">
                  {String(config.NOMBRE_EMPRESA || "E").slice(0, 1)}
                </div>
              )}
              <div>
                <div className="text-[10px] font-black uppercase tracking-[0.24em] text-slate-400">Razón social</div>
                <div className="text-sm font-black text-slate-900">
                  {config.NOMBRE_EMPRESA || "Sistema de Facturación"}
                </div>
              </div>
            </div>
          </div>
          <div className="flex flex-col items-start gap-3 sm:items-end">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              {["ADMIN", "SUPERUSUARIO", "VENDEDOR"].includes(role) ? (
                <button
                  type="button"
                  onClick={openManualDraft}
                  className="rounded-2xl bg-slate-900 px-5 py-3 text-xs font-black uppercase tracking-[0.24em] text-white shadow-lg transition hover:bg-slate-800"
                >
                  Factura Manual
                </button>
              ) : null}
              <div className="rounded-2xl border border-slate-200 bg-white/80 px-4 py-3 shadow-sm">
                <div className="text-[10px] font-black uppercase tracking-widest text-slate-400">Registros</div>
                <div className="text-2xl font-black text-cyan-700">{pagination.totalCount}</div>
              </div>
            </div>

            <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white/50 p-1.5 shadow-sm backdrop-blur-md transition-all hover:shadow-md">
              <button
                disabled={pagination.page <= 1 || loading}
                onClick={() => fetchRows(pagination.page - 1)}
                className="h-9 rounded-xl border border-slate-200 bg-white px-4 text-[10px] font-black uppercase tracking-widest text-slate-500 transition-all hover:border-slate-950 hover:text-slate-950 disabled:cursor-not-allowed disabled:opacity-20"
              >
                Anterior
              </button>

              <div className="flex items-center gap-1">
                {(() => {
                  const total = pagination.totalPages;
                  const current = pagination.page;
                  let pages = [];
                  let start = Math.max(1, current - 1);
                  let end = Math.min(total, start + 2);
                  if (end - start < 2) start = Math.max(1, end - 2);

                  for (let i = start; i <= end; i += 1) pages.push(i);

                  return pages.map((num) => (
                    <button
                      key={num}
                      onClick={() => fetchRows(num)}
                      className={`h-9 w-9 rounded-xl border text-xs font-black transition-all ${current === num
                          ? "scale-105 border-slate-900 bg-slate-900 text-white shadow-md"
                          : "border-slate-200 bg-white text-slate-500 hover:border-slate-300 hover:text-slate-700"
                        }`}
                    >
                      {num}
                    </button>
                  ));
                })()}
              </div>

              <button
                disabled={pagination.page >= pagination.totalPages || loading}
                onClick={() => fetchRows(pagination.page + 1)}
                className="h-9 rounded-xl border border-slate-200 bg-white px-4 text-[10px] font-black uppercase tracking-widest text-slate-500 transition-all hover:border-slate-950 hover:text-slate-950 disabled:cursor-not-allowed disabled:opacity-20"
              >
                Siguiente
              </button>
            </div>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-3 md:grid-cols-[1fr_220px_180px_170px_160px_160px_300px]">
          <input
            className="soft-input w-full font-medium text-slate-900"
            placeholder="Número factura FAC-000X"
            value={filters.numero}
            onChange={(e) => setFilters((p) => ({ ...p, numero: e.target.value }))}
          />
          <select
            className="soft-input w-full font-medium text-slate-900"
            value={filters.cliente_id}
            onChange={(e) => setFilters((p) => ({ ...p, cliente_id: e.target.value }))}
          >
            <option value="TODOS">Todos los clientes</option>
            {clientes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nombre}
              </option>
            ))}
          </select>
          <select
            className="soft-input w-full font-medium text-slate-900"
            value={filters.estado}
            onChange={(e) => setFilters((p) => ({ ...p, estado: e.target.value }))}
          >
            <option value="TODOS">Todos los estados</option>
            <option value="PAGADA">Pagada</option>
            <option value="PENDIENTE">Pendiente</option>
            <option value="ANULADA">Anulada</option>
          </select>
          <select
            className="soft-input w-full font-medium text-slate-900"
            value={filters.origen}
            onChange={(e) => setFilters((p) => ({ ...p, origen: e.target.value }))}
          >
            <option value="TODOS">Todos los orígenes</option>
            <option value="POS">POS</option>
            <option value="ADMINISTRATIVA">Administrativas</option>
          </select>
          <input
            type="date"
            className="soft-input w-full font-medium text-slate-900"
            value={filters.fecha_desde}
            onChange={(e) => setFilters((p) => ({ ...p, fecha_desde: e.target.value }))}
          />
          <input
            type="date"
            className="soft-input w-full font-medium text-slate-900"
            value={filters.fecha_hasta}
            onChange={(e) => setFilters((p) => ({ ...p, fecha_hasta: e.target.value }))}
          />
          <button
            className="ghost-button whitespace-nowrap"
            onClick={() =>
              setFilters({
                numero: "",
                cliente_id: "TODOS",
                estado: "TODOS",
                origen: "TODOS",
                fecha_desde: "",
                fecha_hasta: "",
              })
            }
          >
            Limpiar
          </button>
        </div>
      </header>

      <div className="flex-1 overflow-x-auto pb-4">
        <div className="min-w-[2450px] px-6 py-6 md:px-10">
          <div
            className={`sticky top-0 z-30 grid w-full min-w-[2430px] ${TABLE_GRID} items-center rounded-2xl border-2 border-slate-900 bg-cyan-100 px-6 py-4 shadow-md divide-x divide-black/50`}
          >
            {["ID", "Fecha", "Cliente", "Vendedor", "Origen", "Total Neto", "Impuesto Total", "Estado", "Acciones"].map(
              (h, index) => (
                <span
                  key={h}
                  className={`flex w-full items-center justify-center px-4 text-center text-xs font-bold uppercase tracking-wider text-slate-700 ${index === 8
                      ? "sticky right-0 z-20 bg-cyan-100 shadow-[-10px_0_15px_-3px_rgba(0,0,0,0.05)]"
                      : ""
                    }`}
                >
                  {h}
                </span>
              ),
            )}
          </div>

          <div className="mt-4 flex flex-col gap-2 pb-8">
            {loading ? (
              <div className="py-16 text-center text-slate-500">Cargando facturas...</div>
            ) : error ? (
              <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                {error}
              </div>
            ) : rows.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 py-16 text-center text-sm text-slate-500">
                No hay facturas con esos filtros.
              </div>
            ) : (
              rows.map((f) => {
                const status = facStatus(f);
                const canPay = status === "PENDIENTE";
                const canAnular =
                  ["ADMIN", "SUPERUSUARIO"].includes(role) && status !== "PAGADA" && status !== "ANULADA";
                return (
                  <div
                    key={f.id}
                    className={`grid w-full min-w-[2430px] ${TABLE_GRID} min-h-[82px] items-center rounded-2xl border border-slate-200 bg-white px-6 py-4 shadow-sm divide-x divide-black/50 transition-all duration-300 hover:-translate-y-1 hover:border-cyan-300/70 ${status === "ANULADA" ? "opacity-70" : ""}`}
                  >
                    <div className="text-center text-sm font-black text-slate-900">{facNumber(f)}</div>
                    <div className="text-center text-sm text-slate-600">{dateTime(f.creado_en)}</div>
                    <div className="px-4 text-center text-sm text-slate-700">{f.cliente_nombre || "—"}</div>
                    <div className="px-4 text-center text-sm text-slate-600">{f.usuario_nombre || "—"}</div>
                    <div className="flex items-center justify-center">
                      <span
                        className={`inline-flex rounded-full border px-3 py-1 text-[10px] font-black uppercase tracking-wider ${originBadgeClass(Boolean(f.es_pos))}`}
                      >
                        {f.es_pos ? "POS" : "ADMIN"}
                      </span>
                    </div>
                    <div className="text-center text-sm font-bold text-slate-900">{money(f.subtotal)}</div>
                    <div className="text-center text-sm font-bold text-cyan-700">{money(f.impuesto_total)}</div>
                    <div className="flex items-center justify-center">
                      <span
                        className={`inline-flex rounded-full border px-3 py-1 text-[10px] font-black uppercase tracking-wider ${badgeClass(status)}`}
                      >
                        {status}
                      </span>
                    </div>
                    <div className="sticky right-0 z-20 flex h-full w-full min-w-0 items-center justify-center bg-white px-2 shadow-[-10px_0_15px_-3px_rgba(0,0,0,0.05)]">
                      <div className="flex w-full max-w-full flex-row flex-wrap items-center justify-center gap-2">
                        <button
                          onClick={() => loadDetail(f.id, true)}
                          className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-slate-700"
                        >
                          Ver
                        </button>
                        <button
                          onClick={() => handlePrint(f.id, "thermal")}
                          className="rounded-lg bg-cyan-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-cyan-700"
                        >
                          80mm
                        </button>
                        <button
                          onClick={() => handlePrint(f.id, "letter")}
                          className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-blue-700"
                        >
                          Carta
                        </button>
                        {canPay && (
                          <button
                            onClick={async () => {
                              await loadDetail(f.id, false);
                              setAbonoForm({ monto: "", metodo_pago: "EFECTIVO" });
                              setAbonoOpen(true);
                            }}
                            className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-700"
                          >
                            Abono
                          </button>
                        )}
                        {canAnular && (
                          <button
                            onClick={async () => {
                              await loadDetail(f.id, false);
                              setAnularMotivo("");
                              setAnularOpen(true);
                            }}
                            className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-rose-700"
                          >
                            Anular
                          </button>
                        )}
                        <button
                          onClick={() => handleEmailFactura(f.id)}
                          className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:border-slate-900 hover:text-slate-900"
                          title="Preparar correo"
                        >
                          Email
                        </button>
                        <button
                          onClick={() => handleWhatsAppFactura(f.id)}
                          className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 transition-colors hover:border-emerald-600 hover:text-emerald-800"
                          title="Enviar por WhatsApp"
                        >
                          WhatsApp
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      {detailOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 px-4 py-6 backdrop-blur-[3px]">
          <div className="glass-card flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden p-0">
            <div className="h-1.5 w-full bg-cyan-600" />
            <div className="flex items-start justify-between px-8 pt-7 pb-4">
              <div>
                <h2 className="text-xl font-semibold text-slate-900">Detalle {facNumber(detail)}</h2>
                <p className="mt-1 text-sm text-slate-500">Productos vendidos, pagos y resumen de la factura.</p>
              </div>
              <button className="ghost-button" onClick={() => setDetailOpen(false)}>
                Cerrar
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-8 pb-8">
              {detailLoading || !detail ? (
                <div className="py-20 text-center text-slate-500">Cargando detalle...</div>
              ) : (
                <div className="space-y-6">
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
                    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                      <div className="text-[10px] font-black uppercase tracking-widest text-slate-400">Cliente</div>
                      <div className="mt-2 font-semibold text-slate-900">{detail.cliente_nombre}</div>
                    </div>
                    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                      <div className="text-[10px] font-black uppercase tracking-widest text-slate-400">Vendedor</div>
                      <div className="mt-2 font-semibold text-slate-900">{detail.usuario_nombre}</div>
                    </div>
                    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                      <div className="text-[10px] font-black uppercase tracking-widest text-slate-400">Estado</div>
                      <div
                        className={`mt-2 inline-flex rounded-full border px-3 py-1 text-[10px] font-black uppercase tracking-wider ${badgeClass(selectedStatus)}`}
                      >
                        {selectedStatus}
                      </div>
                    </div>
                    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                      <div className="text-[10px] font-black uppercase tracking-widest text-slate-400">Saldo</div>
                      <div className="mt-2 font-semibold text-slate-900">{money(detail.saldo_pendiente)}</div>
                    </div>
                  </div>
                  <div className="overflow-hidden rounded-2xl border border-slate-200">
                    <div className="grid grid-cols-[1.8fr_110px_150px_160px_150px] bg-cyan-50 px-5 py-3 text-xs font-black uppercase tracking-widest text-slate-600">
                      <span>Producto</span>
                      <span className="text-center">Cant.</span>
                      <span className="text-right">Valor</span>
                      <span className="text-right">Impuesto</span>
                      <span className="text-right">Total</span>
                    </div>
                    {(detail.detalles || []).map((d) => (
                      <div
                        key={d.id}
                        className="grid grid-cols-[1.8fr_110px_150px_160px_150px] border-t border-slate-200 bg-white px-5 py-3 text-sm text-slate-700"
                      >
                        <div>
                          <div className="font-semibold text-slate-900">{d.producto_nombre}</div>
                          <div className="text-xs text-slate-400">
                            {d.producto_sku || "SKU no definido"} · {d.almacen_nombre}
                          </div>
                        </div>
                        <span className="text-center">{Number(d.cantidad || 0)}</span>
                        <span className="text-right">{money(d.precio_unitario)}</span>
                        <span className="text-right">{Number(d.impuesto_porcentaje || 0)}%</span>
                        <span className="text-right font-semibold text-slate-900">{money(d.total_linea)}</span>
                      </div>
                    ))}
                  </div>
                  <div className="grid grid-cols-1 gap-6 md:grid-cols-[1.3fr_0.7fr]">
                    <div className="rounded-2xl border border-slate-200 bg-white p-5">
                      <h3 className="text-xs font-black uppercase tracking-widest text-slate-500">Pagos / Abonos</h3>
                      <div className="mt-4 space-y-3">
                        {pagos.length ? (
                          pagos.map((p) => (
                            <div
                              key={p.id}
                              className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-4 py-3"
                            >
                              <div>
                                <div className="text-sm font-semibold text-slate-900">{p.metodo_pago}</div>
                                <div className="text-xs text-slate-400">
                                  {dateTime(p.created_at)} · {p.usuario_nombre}
                                </div>
                              </div>
                              <div className="font-black text-emerald-700">{money(p.monto)}</div>
                            </div>
                          ))
                        ) : (
                          <div className="rounded-xl border border-dashed border-slate-300 px-4 py-5 text-sm text-slate-500">
                            Esta factura todavía no registra pagos.
                          </div>
                        )}
                      </div>
                    </div>
                    <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5">
                      <h3 className="text-xs font-black uppercase tracking-widest text-slate-500">Resumen</h3>
                      <div className="mt-4 space-y-3 text-sm">
                        <div className="flex justify-between">
                          <span>Subtotal</span>
                          <strong>{money(detail.subtotal)}</strong>
                        </div>
                        <div className="flex justify-between">
                          <span>Impuestos</span>
                          <strong>{money(detail.impuesto_total)}</strong>
                        </div>
                        <div className="flex justify-between">
                          <span>Total</span>
                          <strong>{money(detail.total)}</strong>
                        </div>
                        <div className="flex justify-between">
                          <span>Total pagado</span>
                          <strong>{money(detail.total_pagado)}</strong>
                        </div>
                        <div className="flex justify-between border-t border-slate-200 pt-3">
                          <span>Saldo</span>
                          <strong>{money(detail.saldo_pendiente)}</strong>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {abonoOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 px-4 backdrop-blur-[2px]">
          <div className="glass-card w-full max-w-md overflow-hidden p-0">
            <div className="h-1.5 w-full bg-emerald-600" />
            <div className="p-8">
              <h2 className="text-xl font-semibold text-slate-900">Registrar Abono</h2>
              <p className="mt-2 text-sm text-slate-500">
                {detail ? `${facNumber(detail)} · saldo ${money(detail.saldo_pendiente)}` : "Factura pendiente"}
              </p>
              <div className="mt-6 space-y-4">
                <label className="block text-sm font-medium text-slate-700">
                  Monto
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={abonoForm.monto}
                    onChange={(e) => setAbonoForm((p) => ({ ...p, monto: e.target.value }))}
                    className="soft-input mt-2 w-full font-bold text-slate-900"
                  />
                </label>
                <label className="block text-sm font-medium text-slate-700">
                  Método
                  <select
                    value={abonoForm.metodo_pago}
                    onChange={(e) => setAbonoForm((p) => ({ ...p, metodo_pago: e.target.value }))}
                    className="soft-input mt-2 w-full font-bold text-slate-900"
                  >
                    {PAYMENT_METHODS.map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <div className="mt-6 flex gap-3">
                <button className="ghost-button flex-1" onClick={() => setAbonoOpen(false)} disabled={savingAbono}>
                  Cancelar
                </button>
                <button
                  className="cta-button flex-1 disabled:opacity-50"
                  onClick={saveAbono}
                  disabled={savingAbono || !Number(abonoForm.monto)}
                >
                  {savingAbono ? "Guardando..." : "Guardar abono"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {anularOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 px-4 backdrop-blur-[2px]">
          <div className="glass-card w-full max-w-md overflow-hidden p-0">
            <div className="h-1.5 w-full bg-rose-600" />
            <div className="p-8">
              <h2 className="text-xl font-semibold text-slate-900">Anular Factura</h2>
              <p className="mt-2 text-sm text-slate-500">
                La factura quedará en estado ANULADA y el stock volverá al almacén original automáticamente.
              </p>
              <label className="mt-5 block text-sm font-medium text-slate-700">
                Motivo
                <textarea
                  className="soft-input mt-2 min-h-[120px] w-full font-medium text-slate-900"
                  value={anularMotivo}
                  onChange={(e) => setAnularMotivo(e.target.value)}
                  placeholder="Describe el motivo..."
                />
              </label>
              <div className="mt-6 flex gap-3">
                <button className="ghost-button flex-1" onClick={() => setAnularOpen(false)} disabled={savingAnular}>
                  Cancelar
                </button>
                <button
                  className="flex-1 rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-50"
                  onClick={saveAnular}
                  disabled={savingAnular}
                >
                  {savingAnular ? "Anulando..." : "Confirmar"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div
          className={`fixed bottom-6 right-6 z-50 flex items-center gap-3 rounded-xl px-5 py-3 text-white shadow-[0_10px_40px_-10px_rgba(0,0,0,0.3)] ${toast.type === "success" ? "bg-cyan-600" : "bg-rose-600"}`}
        >
          <span className="text-sm font-semibold">{toast.message}</span>
        </div>
      )}

      {manualOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 px-4 py-6 backdrop-blur-[3px]">
          <div className="glass-card flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden p-0">
            <div className="h-1.5 w-full bg-slate-900" />
            <div className="flex items-start justify-between px-8 pt-7 pb-4">
              <div>
                <h2 className="text-xl font-semibold text-slate-900">Factura Manual Administrativa</h2>
                <p className="mt-1 text-sm text-slate-500">
                  Flujo real de borrador, detalle y confirmación usando los endpoints nativos de facturación.
                </p>
              </div>
              <button className="ghost-button" onClick={() => setManualOpen(false)}>
                Cerrar
              </button>
            </div>

            <div className="grid flex-1 gap-6 overflow-y-auto px-8 pb-8 md:grid-cols-[0.95fr_1.05fr]">
              <div className="rounded-2xl border border-slate-200 bg-white p-5">
                <div className="text-[10px] font-black uppercase tracking-[0.3em] text-slate-500">Paso 1</div>
                <h3 className="mt-2 text-lg font-black text-slate-900">Crear borrador</h3>
                <div className="mt-5 space-y-4">
                  <label className="block text-sm font-medium text-slate-700">
                    Cliente
                    <select
                      className="soft-input mt-2 w-full font-bold text-slate-900"
                      value={draftForm.cliente_id}
                      onChange={(e) => setDraftForm((prev) => ({ ...prev, cliente_id: e.target.value }))}
                    >
                      <option value="">Seleccionar cliente...</option>
                      {clientes.map((cliente) => (
                        <option key={cliente.id} value={cliente.id}>
                          {cliente.nombre}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block text-sm font-medium text-slate-700">
                    Motivo / referencia
                    <textarea
                      className="soft-input mt-2 min-h-[120px] w-full font-medium text-slate-900"
                      value={draftForm.motivo}
                      onChange={(e) => setDraftForm((prev) => ({ ...prev, motivo: e.target.value }))}
                      placeholder="Factura manual administrativa"
                    />
                  </label>
                  <button
                    className="cta-button w-full disabled:opacity-50"
                    onClick={createDraftFactura}
                    disabled={creatingDraft || !draftForm.cliente_id || Boolean(draftFactura?.id)}
                  >
                    {creatingDraft ? "Creando..." : draftFactura?.id ? "Borrador creado" : "Crear borrador"}
                  </button>
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-5">
                <div className="text-[10px] font-black uppercase tracking-[0.3em] text-cyan-600">Paso 2</div>
                <h3 className="mt-2 text-lg font-black text-slate-900">Agregar detalles y confirmar</h3>

                {!draftFactura ? (
                  <div className="mt-6 rounded-2xl border border-dashed border-slate-300 px-4 py-12 text-center text-sm text-slate-500">
                    Primero crea el borrador para habilitar el detalle.
                  </div>
                ) : (
                  <div className="mt-5 space-y-5">
                    <div className="rounded-2xl border border-cyan-100 bg-white p-4 text-sm">
                      <div className="flex justify-between">
                        <span>Número</span>
                        <strong>{facNumber(draftFactura)}</strong>
                      </div>
                      <div className="mt-2 flex justify-between">
                        <span>Cliente</span>
                        <strong>{draftFactura.cliente_nombre || "Cliente asignado"}</strong>
                      </div>
                      <div className="mt-2 flex justify-between">
                        <span>Estado</span>
                        <strong>{draftFactura.estado || "BORRADOR"}</strong>
                      </div>
                    </div>

                    <div className="grid gap-3 md:grid-cols-[1.2fr_0.9fr_120px_auto]">
                      <select
                        className="soft-input w-full font-bold text-slate-900"
                        value={draftDetailForm.producto_id}
                        onChange={(e) => setDraftDetailForm((prev) => ({ ...prev, producto_id: e.target.value }))}
                      >
                        <option value="">Producto...</option>
                        {productos.map((producto) => (
                          <option key={producto.id} value={producto.id}>
                            {producto.sku} - {producto.nombre}
                          </option>
                        ))}
                      </select>
                      <select
                        className="soft-input w-full font-bold text-slate-900"
                        value={draftDetailForm.almacen_id}
                        onChange={(e) => setDraftDetailForm((prev) => ({ ...prev, almacen_id: e.target.value }))}
                      >
                        <option value="">Almacén...</option>
                        {almacenes.map((almacen) => (
                          <option key={almacen.id} value={almacen.id}>
                            {almacen.nombre}
                          </option>
                        ))}
                      </select>
                      <input
                        type="number"
                        min="1"
                        className="soft-input w-full text-center font-bold text-slate-900"
                        value={draftDetailForm.cantidad}
                        onChange={(e) => setDraftDetailForm((prev) => ({ ...prev, cantidad: e.target.value }))}
                      />
                      <button
                        className="rounded-xl bg-cyan-600 px-4 py-2 text-xs font-black uppercase tracking-[0.2em] text-white transition hover:bg-cyan-700 disabled:opacity-40"
                        onClick={addDraftDetail}
                        disabled={
                          addingDraftDetail ||
                          !draftDetailForm.producto_id ||
                          !draftDetailForm.almacen_id ||
                          !Number(draftDetailForm.cantidad)
                        }
                      >
                        {addingDraftDetail ? "Agregando..." : "Agregar"}
                      </button>
                    </div>

                    <div className="space-y-3">
                      {(draftFactura.detalles || []).length ? (
                        draftFactura.detalles.map((detalle) => (
                          <div
                            key={detalle.id}
                            className="flex items-center justify-between rounded-2xl border border-slate-200 bg-white px-4 py-3"
                          >
                            <div>
                              <div className="text-sm font-bold text-slate-900">{detalle.producto_nombre}</div>
                              <div className="mt-1 text-xs text-slate-400">
                                {detalle.almacen_nombre} · {Number(detalle.cantidad || 0)} uni
                              </div>
                            </div>
                            <div className="flex items-center gap-3">
                              <div className="text-sm font-black text-slate-900">{money(detalle.total_linea)}</div>
                              <button
                                className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700"
                                onClick={() => deleteDraftDetail(detalle.id)}
                              >
                                Quitar
                              </button>
                            </div>
                          </div>
                        ))
                      ) : (
                        <div className="rounded-2xl border border-dashed border-slate-300 px-4 py-10 text-center text-sm text-slate-500">
                          El borrador aún no tiene líneas de detalle.
                        </div>
                      )}
                    </div>

                    <button
                      className="w-full rounded-2xl bg-slate-900 px-5 py-3 text-sm font-black uppercase tracking-[0.24em] text-white transition hover:bg-slate-800 disabled:opacity-40"
                      onClick={confirmDraftFactura}
                      disabled={confirmingDraft || !(draftFactura.detalles || []).length}
                    >
                      {confirmingDraft ? "Confirmando..." : "Confirmar factura"}
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
