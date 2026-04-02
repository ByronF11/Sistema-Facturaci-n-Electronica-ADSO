/**
 * @file page.js
 * @description Listado analítico de Recaudos (Pagos). Consola en donde se administran
 * los anticipos y cubrimientos de la cartera (Facturas).
 */

"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { apiFetch } from "@/lib/api";

const PAYMENT_METHODS = [
  ["EFECTIVO", "Efectivo", "cash"],
  ["TARJETA_CREDITO", "Tarjeta Credito", "card"],
  ["TARJETA_DEBITO", "Tarjeta Debito", "card"],
  ["TRANSFERENCIA", "Transferencia", "bank"],
  ["NEQUI", "Nequi", "phone"],
  ["DAVIPLATA", "Daviplata", "phone"],
  ["CHEQUE", "Cheque", "check"],
  ["OTRO", "Otro", "dot"],
];

const money = (value) =>
  new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    minimumFractionDigits: 0,
  }).format(Number(value || 0));

const shortDate = (value) =>
  value ? new Intl.DateTimeFormat("es-CO", { dateStyle: "medium" }).format(new Date(value)) : "—";

const methodLabel = (method) => PAYMENT_METHODS.find(([value]) => value === method)?.[1] || method || "—";
const CARTERA_GRID = "grid-cols-[120px_minmax(260px,1fr)_130px_130px_130px_130px_140px_160px]";

function MethodIcon({ kind }) {
  if (kind === "cash") {
    return <span className="text-sm">$</span>;
  }
  if (kind === "card") {
    return (
      <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <rect x="2" y="5" width="20" height="14" rx="3" />
        <path d="M2 10h20" />
      </svg>
    );
  }
  if (kind === "bank") {
    return (
      <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M3 10 12 4l9 6" />
        <path d="M5 10v8M9 10v8M15 10v8M19 10v8M3 18h18" />
      </svg>
    );
  }
  if (kind === "phone") {
    return (
      <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <rect x="7" y="2" width="10" height="20" rx="2" />
        <path d="M11 18h2" />
      </svg>
    );
  }
  if (kind === "check") {
    return (
      <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
        <path d="M4 6h16v12H4z" />
        <path d="M8 12h8M8 16h5" />
      </svg>
    );
  }
  return <span className="text-xs">•</span>;
}

export default function PagosPage() {
  const [items, setItems] = useState([]);
  const [payments, setPayments] = useState([]);
  const [summary, setSummary] = useState({ total_cartera: 0, recaudado_hoy: 0, vencidas: 0 });
  const [meta, setMeta] = useState({ page: 1, limit: 20, totalPages: 1, totalCount: 0 });
  const [filters, setFilters] = useState({ search: "", view: "CON_SALDO" });
  const [plazoDias, setPlazoDias] = useState(30);
  const [config, setConfig] = useState({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [toast, setToast] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedFactura, setSelectedFactura] = useState(null);
  const [selectedPago, setSelectedPago] = useState(null);
  const [paymentDetailOpen, setPaymentDetailOpen] = useState(false);
  const [historial, setHistorial] = useState([]);
  const [resumenFactura, setResumenFactura] = useState(null);
  const [paymentForm, setPaymentForm] = useState({ monto: "", metodo_pago: "EFECTIVO" });
  const [saving, setSaving] = useState(false);
  const [annullingPayment, setAnnullingPayment] = useState(false);
  const [receipt, setReceipt] = useState(null);

  const showToast = useCallback((message, type = "success") => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3500);
  }, []);

  const fetchDashboard = useCallback(
    async (page = 1, currentPlazo = plazoDias) => {
      setLoading(true);
      setError("");
      try {
        const params = new URLSearchParams({
          page: String(page),
          limit: String(meta.limit || 20),
          view: filters.view,
          plazo_dias: String(currentPlazo || 30),
        });
        if (filters.search.trim()) params.set("search", filters.search.trim());

        const response = await apiFetch(`/pagos/dashboard?${params}`);
        setItems(response?.data?.items ?? []);
        setSummary(response?.data?.summary ?? { total_cartera: 0, recaudado_hoy: 0, vencidas: 0 });
        setMeta((prev) => ({ ...prev, ...(response?.data?.meta ?? {}), page: response?.data?.meta?.page || page }));
      } catch (err) {
        setError(err?.message || "No se pudo cargar el dashboard de pagos.");
      } finally {
        setLoading(false);
      }
    },
    [filters, meta.limit, plazoDias],
  );

  const fetchConfig = useCallback(async () => {
    try {
      const response = await apiFetch("/configuracion");
      const data = response?.data ?? {};
      setConfig(data);
      setPlazoDias(Number.parseInt(data.PLAZO_PAGO_CXC, 10) || 30);
      return Number.parseInt(data.PLAZO_PAGO_CXC, 10) || 30;
    } catch {
      setConfig({});
      setPlazoDias(30);
      return 30;
    }
  }, []);

  const fetchPayments = useCallback(async () => {
    try {
      const response = await apiFetch("/pagos");
      setPayments(response?.data ?? []);
    } catch {
      setPayments([]);
    }
  }, []);

  const openPaymentModal = useCallback(
    async (factura) => {
      try {
        const response = await apiFetch(`/pagos/factura/${factura.id}`);
        setSelectedFactura(factura);
        setHistorial(response?.data?.pagos ?? []);
        setResumenFactura(response?.data?.resumen ?? null);
        setPaymentForm({
          monto: String(Math.max(0, Number(response?.data?.resumen?.saldo_pendiente || factura.saldo_pendiente || 0))),
          metodo_pago: "EFECTIVO",
        });
        setModalOpen(true);
      } catch (err) {
        showToast(err?.message || "No se pudo cargar el historial de pagos.", "error");
      }
    },
    [showToast],
  );

  const handleRegisterPayment = async () => {
    if (!selectedFactura) return;
    setSaving(true);
    try {
      const response = await apiFetch("/pagos", {
        method: "POST",
        body: {
          factura_id: selectedFactura.id,
          monto: Number(paymentForm.monto || 0),
          metodo_pago: paymentForm.metodo_pago,
        },
      });
      setReceipt(response?.data ?? null);
      setModalOpen(false);
      showToast("Pago registrado y conciliado correctamente.");
      await fetchDashboard(meta.page, plazoDias);
    } catch (err) {
      showToast(err?.message || "No se pudo registrar el pago.", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleReceipt = async (format) => {
    if (!receipt) return;
    try {
      const { generatePagoReceiptPdf } = await import("@/lib/pdf/pagoReceiptPdf");
      const opened = await generatePagoReceiptPdf({ pago: receipt, config, format });
      if (!opened) {
        showToast("El comprobante se generó, pero el navegador bloqueó la apertura.", "error");
      }
    } catch (err) {
      showToast(err?.message || "No se pudo generar el comprobante.", "error");
    }
  };

  const openPaymentDetail = useCallback(async (paymentId) => {
    try {
      const response = await apiFetch(`/pagos/${paymentId}`);
      setSelectedPago(response?.data ?? null);
      setPaymentDetailOpen(true);
    } catch (err) {
      showToast(err?.message || "No se pudo cargar el detalle del pago.", "error");
    }
  }, [showToast]);

  const handleAnularPago = useCallback(async () => {
    if (!selectedPago?.id) return;

    setAnnullingPayment(true);
    try {
      await apiFetch(`/pagos/${selectedPago.id}/anular`, {
        method: "PUT",
        body: { motivo: "Anulación administrativa desde módulo de pagos" },
      });
      setPaymentDetailOpen(false);
      setSelectedPago(null);
      showToast("Pago anulado correctamente.");
      await Promise.all([fetchPayments(), fetchDashboard(meta.page, plazoDias)]);
    } catch (err) {
      showToast(err?.message || "No se pudo anular el pago.", "error");
    } finally {
      setAnnullingPayment(false);
    }
  }, [fetchDashboard, fetchPayments, meta.page, plazoDias, selectedPago, showToast]);

  useEffect(() => {
    fetchConfig().then((plazo) => fetchDashboard(1, plazo));
    fetchPayments();
  }, [fetchConfig, fetchDashboard, fetchPayments]);

  useEffect(() => {
    const timer = setTimeout(() => fetchDashboard(1, plazoDias), 250);
    return () => clearTimeout(timer);
  }, [filters, plazoDias, fetchDashboard]);

  const rows = useMemo(
    () =>
      items.map((item) => {
        const saldo = Number(item.saldo_pendiente || 0);
        const vencida = filters.view === "CON_SALDO" && saldo > 0 && item.fecha_vencimiento && new Date(item.fecha_vencimiento) < new Date();
        return { ...item, vencida };
      }),
    [items, filters.view],
  );

  return (
    <div className="glass-card relative flex h-full flex-col overflow-hidden">
      <header className="z-10 shrink-0 border-b border-emerald-100 bg-white/50 px-6 py-6 backdrop-blur-xl md:px-10">
        <div className="flex flex-col gap-4 xl:grid xl:grid-cols-[minmax(320px,1fr)_auto_minmax(280px,auto)] xl:items-center xl:gap-6">
          <div>
            <div className="pill w-fit bg-emerald-100 font-black text-emerald-700">Flujo de Caja</div>
            <h1 className="mt-4 text-2xl font-semibold text-slate-900 md:text-3xl">Pagos y Cuentas por Cobrar</h1>
            <p className="mt-2 text-sm text-slate-600">Control de cartera, recaudo diario y conciliación contable sobre facturas.</p>
          </div>
          <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white/50 p-1.5 shadow-sm backdrop-blur-md xl:justify-self-center">
            <button
              disabled={meta.page <= 1 || loading}
              onClick={() => fetchDashboard(meta.page - 1, plazoDias)}
              className="h-9 rounded-xl border border-slate-200 bg-white px-4 text-[10px] font-black uppercase tracking-widest text-slate-500 disabled:opacity-20"
            >
              Anterior
            </button>
            <div className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-black text-slate-600">
              Página {meta.page} / {meta.totalPages}
            </div>
            <button
              disabled={meta.page >= meta.totalPages || loading}
              onClick={() => fetchDashboard(meta.page + 1, plazoDias)}
              className="h-9 rounded-xl border border-slate-200 bg-white px-4 text-[10px] font-black uppercase tracking-widest text-slate-500 disabled:opacity-20"
            >
              Siguiente
            </button>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center xl:justify-self-end">
            <div className="rounded-2xl border border-emerald-100 bg-emerald-50 px-4 py-3 shadow-sm">
              <div className="text-[10px] font-black uppercase tracking-widest text-emerald-500">Plazo cartera</div>
              <div className="text-2xl font-black text-emerald-700">{plazoDias} días</div>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white/80 px-4 py-3 shadow-sm">
              <div className="text-[10px] font-black uppercase tracking-widest text-slate-400">Registros</div>
              <div className="text-2xl font-black text-slate-900">{meta.totalCount}</div>
            </div>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-3">
          <div className="rounded-3xl border border-emerald-200 bg-gradient-to-br from-emerald-500 to-emerald-600 p-5 text-white shadow-lg shadow-emerald-200/60">
            <div className="text-[10px] font-black uppercase tracking-[0.3em] text-emerald-50/80">Total Cartera</div>
            <div className="mt-4 text-3xl font-black">{money(summary.total_cartera)}</div>
          </div>
          <div className="rounded-3xl border border-emerald-200 bg-white p-5 shadow-sm">
            <div className="text-[10px] font-black uppercase tracking-[0.3em] text-emerald-500">Recaudado Hoy</div>
            <div className="mt-4 text-3xl font-black text-emerald-700">{money(summary.recaudado_hoy)}</div>
          </div>
          <div className="rounded-3xl border border-amber-200 bg-amber-50 p-5 shadow-sm">
            <div className="text-[10px] font-black uppercase tracking-[0.3em] text-amber-500">Vencidas</div>
            <div className="mt-4 text-3xl font-black text-amber-700">{summary.vencidas || 0}</div>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-3 md:grid-cols-[1fr_220px_auto]">
          <input
            className="soft-input w-full font-medium text-slate-900"
            placeholder="Buscar factura, cliente o documento..."
            value={filters.search}
            onChange={(e) => setFilters((prev) => ({ ...prev, search: e.target.value }))}
          />
          <select
            className="soft-input w-full font-medium text-slate-900"
            value={filters.view}
            onChange={(e) => setFilters((prev) => ({ ...prev, view: e.target.value }))}
          >
            <option value="CON_SALDO">Facturas con saldo</option>
            <option value="PAGADAS">Historial pagos completados</option>
          </select>
          <button className="ghost-button whitespace-nowrap" onClick={() => setFilters({ search: "", view: "CON_SALDO" })}>
            Limpiar
          </button>
        </div>

      </header>

      <div className="flex-1 overflow-x-auto">
        <div className="min-w-[1150px] px-6 py-6 md:px-10">
          <div className={`sticky top-0 z-20 grid ${CARTERA_GRID} items-center rounded-2xl border-2 border-slate-900 bg-emerald-100 px-4 py-4 shadow-md divide-x divide-black/40`}>
            {["Factura #", "Cliente", "Fecha Emisión", "Vencimiento", "Total", "Abonado", "Saldo Pendiente", "Acción"].map((title) => (
              <span
                key={title}
                className={`flex items-center justify-center px-3 text-center text-xs font-black uppercase tracking-widest text-slate-700 ${title === "Cliente" ? "justify-start text-left" : ""
                  }`}
              >
                {title}
              </span>
            ))}
          </div>

          <div className="relative mt-4 min-h-[420px] overflow-hidden rounded-2xl border border-slate-200 bg-white pb-8 shadow-sm divide-y divide-slate-100">
            {loading && rows.length > 0 ? (
              <div className="absolute inset-x-0 top-0 z-10 flex items-center justify-center border-b border-emerald-100 bg-white/92 py-2 backdrop-blur-sm">
                <span className="text-[10px] font-black uppercase tracking-[0.22em] text-emerald-600">Actualizando cartera...</span>
              </div>
            ) : null}

            {loading && rows.length === 0 ? (
              <div className="py-16 text-center text-slate-500">Cargando cartera...</div>
            ) : error ? (
              <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div>
            ) : rows.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 py-16 text-center text-sm text-slate-500">No hay registros con esos filtros.</div>
            ) : (
              rows.map((row, index) => (
                <div
                  key={`${row.id || "factura"}-${row.numero || "sin-numero"}-${row.cliente_nombre || "sin-cliente"}-${index}`}
                  className={`grid min-h-[82px] ${CARTERA_GRID} items-center divide-x divide-slate-100 px-4 py-4 transition-colors ${row.vencida ? "bg-amber-50/70" : "bg-white"
                    }`}
                >
                  <div className="flex items-center justify-center px-3 text-center text-sm font-black text-slate-900">{row.numero}</div>
                  <div className="px-3 text-left">
                    <div className="font-semibold text-slate-900">{row.cliente_nombre}</div>
                    <div className="text-xs text-slate-400">{row.cliente_documento || "Sin documento"}</div>
                  </div>
                  <div className="flex items-center justify-center px-3 text-center text-sm text-slate-600">{shortDate(row.fecha_emision)}</div>
                  <div className={`flex items-center justify-center px-3 text-center text-sm font-semibold ${row.vencida ? "text-amber-700" : "text-slate-600"}`}>{shortDate(row.fecha_vencimiento)}</div>
                  <div className="flex items-center justify-center px-3 text-center text-sm font-bold text-slate-900">{money(row.total)}</div>
                  <div className="flex items-center justify-center px-3 text-center text-sm font-bold text-emerald-600">{money(row.total_pagado)}</div>
                  <div className={`flex items-center justify-center px-3 text-center text-sm font-black ${row.saldo_pendiente > 0 ? "text-rose-600" : "text-emerald-700"}`}>{money(row.saldo_pendiente)}</div>
                  <div className="flex items-center justify-center px-3">
                    <button onClick={() => openPaymentModal(row)} className="rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-slate-700">
                      {Number(row.saldo_pendiente) > 0 ? "Registrar Pago" : "Ver Historial"}
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          <div className="mt-8 grid gap-6 xl:grid-cols-[1.2fr_0.8fr]">
            <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex items-center justify-between gap-3 border-b border-slate-200 pb-4">
                <div>
                  <div className="text-[10px] font-black uppercase tracking-[0.3em] text-emerald-500">Ledger</div>
                  <h2 className="mt-2 text-xl font-black text-slate-900">Pagos Registrados</h2>
                </div>
                <span className="rounded-full border border-emerald-100 bg-emerald-50 px-3 py-1 text-[10px] font-black uppercase tracking-widest text-emerald-700">
                  {payments.length} pagos
                </span>
              </div>

              <div className="mt-5 space-y-3">
                {payments.length ? payments.slice(0, 10).map((payment, index) => (
                  <button
                    key={`${payment.id || "pago"}-${payment.factura_numero || "sin-factura"}-${payment.created_at || "sin-fecha"}-${index}`}
                    onClick={() => openPaymentDetail(payment.id)}
                    className="flex w-full items-center justify-between rounded-2xl border border-slate-200 bg-slate-50 px-4 py-4 text-left transition-all hover:-translate-y-0.5 hover:border-slate-900"
                  >
                    <div>
                      <div className="text-sm font-bold text-slate-900">{payment.factura_numero || `Pago #${payment.id}`}</div>
                      <div className="mt-1 text-xs text-slate-400">{methodLabel(payment.metodo_pago)} · {shortDate(payment.created_at)}</div>
                    </div>
                    <div className="text-right">
                      <div className="text-sm font-black text-emerald-700">{money(payment.monto)}</div>
                      <div className="mt-1 text-[10px] font-black uppercase tracking-wider text-slate-400">{payment.estado || "ACTIVO"}</div>
                    </div>
                  </button>
                )) : (
                  <div className="rounded-2xl border border-dashed border-slate-300 px-4 py-10 text-center text-sm text-slate-500">
                    No hay pagos registrados todavía.
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 px-4 py-8 backdrop-blur-[2px]">
          <div className="glass-card flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden p-0">
            <div className="h-1.5 w-full bg-emerald-600" />
            <div className="flex items-start justify-between px-8 pt-7 pb-4">
              <div>
                <h2 className="text-xl font-semibold text-slate-900">Recibo de Caja</h2>
                <p className="mt-1 text-sm text-slate-500">{selectedFactura?.numero} · {selectedFactura?.cliente_nombre}</p>
              </div>
              <button className="ghost-button" onClick={() => setModalOpen(false)}>Cerrar</button>
            </div>

            <div className="grid grid-cols-1 gap-6 overflow-y-auto px-8 pb-8 md:grid-cols-[1.2fr_0.8fr]">
              <div className="rounded-2xl border border-slate-200 bg-white p-5">
                <h3 className="text-xs font-black uppercase tracking-widest text-slate-500">Historial de Abonos</h3>
                <div className="mt-4 space-y-3">
                  {historial.length ? historial.map((pago, index) => (
                    <div key={`${pago.id || "historial"}-${pago.created_at || "sin-fecha"}-${pago.monto || 0}-${index}`} className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50 px-4 py-3">
                      <div>
                        <div className="text-sm font-semibold text-slate-900">{methodLabel(pago.metodo_pago)}</div>
                        <div className="text-xs text-slate-400">{shortDate(pago.created_at)} · {pago.usuario_nombre}</div>
                      </div>
                      <div className="font-black text-emerald-700">{money(pago.monto)}</div>
                    </div>
                  )) : (
                    <div className="rounded-xl border border-dashed border-slate-300 px-4 py-5 text-sm text-slate-500">Esta factura todavía no registra abonos.</div>
                  )}
                </div>
              </div>

              <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-5">
                <h3 className="text-xs font-black uppercase tracking-widest text-emerald-600">Registrar Pago</h3>
                <div className="mt-4 space-y-4">
                  <div className="rounded-2xl border border-emerald-200 bg-white p-4 text-sm">
                    <div className="flex justify-between"><span>Total factura</span><strong>{money(resumenFactura?.total_factura)}</strong></div>
                    <div className="mt-2 flex justify-between"><span>Abonado</span><strong>{money(resumenFactura?.total_pagado)}</strong></div>
                    <div className="mt-2 flex justify-between border-t border-emerald-100 pt-2 text-rose-600"><span>Saldo</span><strong>{money(resumenFactura?.saldo_pendiente)}</strong></div>
                  </div>

                  <label className="block text-sm font-semibold text-slate-700">
                    Monto a Pagar
                    <input
                      value={paymentForm.monto}
                      onChange={(e) => setPaymentForm((prev) => ({ ...prev, monto: e.target.value }))}
                      className="soft-input mt-2 w-full font-bold text-slate-900"
                      placeholder="Ej. 50000"
                    />
                  </label>

                  <button
                    onClick={() => setPaymentForm((prev) => ({ ...prev, monto: String(Math.max(0, Number(resumenFactura?.saldo_pendiente || 0))) }))}
                    className="rounded-xl border border-emerald-200 bg-white px-4 py-2 text-xs font-black uppercase tracking-widest text-emerald-700"
                  >
                    Pagar Total
                  </button>

                  <div>
                    <div className="text-sm font-semibold text-slate-700">Método de Pago</div>
                    <div className="mt-2 grid grid-cols-2 gap-2">
                      {PAYMENT_METHODS.map(([value, label, icon]) => (
                        <button
                          key={value}
                          onClick={() => setPaymentForm((prev) => ({ ...prev, metodo_pago: value }))}
                          className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-sm font-semibold transition-all ${paymentForm.metodo_pago === value
                              ? "border-emerald-600 bg-emerald-600 text-white"
                              : "border-emerald-100 bg-white text-slate-700"
                            }`}
                        >
                          <MethodIcon kind={icon} />
                          <span>{label}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center gap-3 pt-2">
                    <button className="ghost-button flex-1" onClick={() => setModalOpen(false)} disabled={saving}>Cancelar</button>
                    <button
                      onClick={handleRegisterPayment}
                      disabled={saving || !Number(paymentForm.monto)}
                      className="flex-1 rounded-2xl bg-emerald-600 px-5 py-3 text-sm font-black uppercase tracking-widest text-white shadow-lg shadow-emerald-200 transition-all hover:bg-emerald-700 disabled:opacity-40"
                    >
                      {saving ? "Procesando..." : "Confirmar Pago"}
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {receipt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 px-4 backdrop-blur-[2px]">
          <div className="glass-card w-full max-w-md overflow-hidden p-0">
            <div className="h-1.5 w-full bg-emerald-600" />
            <div className="p-8">
              <h2 className="text-xl font-semibold text-slate-900">Pago Registrado</h2>
              <p className="mt-2 text-sm text-slate-500">{receipt.factura_numero} · {receipt.cliente_nombre}</p>
              <div className="mt-6 space-y-3 rounded-2xl border border-emerald-100 bg-emerald-50 p-4 text-sm">
                <div className="flex justify-between"><span>Monto</span><strong>{money(receipt.monto)}</strong></div>
                <div className="flex justify-between"><span>Método</span><strong>{methodLabel(receipt.metodo_pago)}</strong></div>
                <div className="flex justify-between"><span>Saldo</span><strong>{money(receipt.saldo_pendiente)}</strong></div>
              </div>
              <div className="mt-6 grid grid-cols-2 gap-3">
                <button onClick={() => handleReceipt("thermal")} className="rounded-2xl bg-slate-900 px-5 py-3 text-sm font-black uppercase tracking-widest text-white">Térmico</button>
                <button onClick={() => handleReceipt("letter")} className="rounded-2xl bg-emerald-600 px-5 py-3 text-sm font-black uppercase tracking-widest text-white">PDF Carta</button>
              </div>
              <button className="ghost-button mt-4 w-full" onClick={() => setReceipt(null)}>Cerrar</button>
            </div>
          </div>
        </div>
      )}

      {paymentDetailOpen && selectedPago && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 px-4 py-8 backdrop-blur-[2px]">
          <div className="glass-card w-full max-w-lg overflow-hidden p-0">
            <div className="h-1.5 w-full bg-emerald-600" />
            <div className="p-8">
              <div className="flex items-start justify-between">
                <div>
                  <h2 className="text-xl font-semibold text-slate-900">Detalle del Pago</h2>
                  <p className="mt-1 text-sm text-slate-500">{selectedPago.factura_numero || `Pago #${selectedPago.id}`}</p>
                </div>
                <button className="ghost-button" onClick={() => setPaymentDetailOpen(false)}>Cerrar</button>
              </div>

              <div className="mt-6 space-y-3 rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm">
                <div className="flex justify-between"><span>Monto</span><strong>{money(selectedPago.monto)}</strong></div>
                <div className="flex justify-between"><span>Método</span><strong>{methodLabel(selectedPago.metodo_pago)}</strong></div>
                <div className="flex justify-between"><span>Fecha</span><strong>{shortDate(selectedPago.created_at)}</strong></div>
                <div className="flex justify-between"><span>Estado</span><strong>{selectedPago.estado || "ACTIVO"}</strong></div>
                <div className="flex justify-between"><span>Usuario</span><strong>{selectedPago.usuario_nombre || "—"}</strong></div>
              </div>

              <div className="mt-6 flex gap-3">
                <button className="ghost-button flex-1" onClick={() => setPaymentDetailOpen(false)}>Volver</button>
                <button
                  className="flex-1 rounded-2xl bg-rose-600 px-5 py-3 text-sm font-black uppercase tracking-widest text-white shadow-lg shadow-rose-200 transition-all hover:bg-rose-700 disabled:opacity-40"
                  onClick={handleAnularPago}
                  disabled={annullingPayment || selectedPago.estado === "ANULADO"}
                >
                  {annullingPayment ? "Procesando..." : "Anular Pago"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div className={`fixed right-4 bottom-4 z-[70] rounded-2xl px-4 py-3 text-sm font-semibold text-white shadow-lg ${toast.type === "error" ? "bg-rose-600" : "bg-emerald-600"}`}>
          {toast.message}
        </div>
      )}
    </div>
  );
}
