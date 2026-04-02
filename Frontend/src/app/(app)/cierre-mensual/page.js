/**
 * @file page.js
 * @description Módulo de Asentamiento Contable (Cierre Mensual). Gobierna la clausura
 * de periodos impidiendo modificaciones futuras a facturas históricas del mes sellado.
 */

"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { apiFetch } from "@/lib/api";
import { generateCierreMensualCertificatePdf } from "@/lib/pdf/cierreMensualCertificatePdf";

const money = (value) =>
  new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    minimumFractionDigits: 0,
  }).format(Number(value || 0));

const monthLabel = (year, month) =>
  new Intl.DateTimeFormat("es-CO", { month: "long", year: "numeric" }).format(new Date(Number(year), Number(month) - 1, 1));

const monthName = (month) =>
  new Intl.DateTimeFormat("es-CO", { month: "long" }).format(new Date(2026, Number(month) - 1, 1));

function cx(...classes) {
  return classes.filter(Boolean).join(" ");
}

function Card({ className = "", children }) {
  return (
    <div className={cx("rounded-[28px] border border-amber-200/80 bg-white/70 p-6 shadow-[0_24px_60px_-28px_rgba(245,158,11,0.35)] backdrop-blur-xl", className)}>
      {children}
    </div>
  );
}

function Kpi({ label, value, helper, accent = "amber" }) {
  const accents = {
    amber: "from-amber-100 via-amber-50 to-white border-amber-200/90",
    orange: "from-orange-100 via-orange-50 to-white border-orange-200/90",
    slate: "from-slate-100 via-slate-50 to-white border-slate-200/90",
  };

  return (
    <div className={cx("rounded-[24px] border bg-gradient-to-br px-4 py-3.5", accents[accent] || accents.amber)}>
      <div className="text-[10px] font-black uppercase tracking-[0.3em] text-slate-500">{label}</div>
      <div className="mt-3 text-2xl font-black tracking-tight text-slate-950">{value}</div>
      <div className="mt-2 text-sm text-slate-600">{helper}</div>
    </div>
  );
}

function normalizeCertificatePayload(periodData, preview, fallbackPeriod) {
  const historial = periodData?.historial || preview?.historial_existente || null;
  const cierre = periodData?.cierre || preview?.cierre_existente || null;
  const resumen = preview || {};

  return {
    anio: Number(cierre?.anio || preview?.anio || fallbackPeriod.anio),
    mes: Number(cierre?.mes || preview?.mes || fallbackPeriod.mes),
    rango: resumen.rango || {
      desde: `${fallbackPeriod.anio}-${String(fallbackPeriod.mes).padStart(2, "0")}-01`,
      hasta: "",
    },
    ingresos_reales: Number(historial?.ingresos_reales ?? resumen.ingresos_reales ?? 0),
    total_ventas: Number(historial?.ventas_totales ?? resumen.total_ventas ?? 0),
    total_facturado: Number(historial?.total_facturado ?? resumen.total_facturado ?? 0),
    total_notas_credito: Number(historial?.total_notas_credito ?? resumen.total_notas_credito ?? 0),
    total_impuestos: Number(historial?.impuestos_recaudados ?? resumen.total_impuestos ?? 0),
    utilidad_bruta: Number(cierre?.utilidad_bruta ?? resumen.utilidad_bruta ?? 0),
    total_facturas: Number(historial?.total_facturas ?? resumen.total_facturas ?? 0),
    cerrado_por_nombre: periodData?.historial?.cerrado_por_nombre || periodData?.cierre?.cerrado_por_nombre || "Sistema",
    impuestos_por_categoria: historial?.impuestos_detalle || resumen.impuestos_por_categoria || [],
  };
}

export default function CierreMensualPage() {
  const now = useMemo(() => new Date(), []);
  const [form, setForm] = useState({
    anio: String(now.getFullYear()),
    mes: String(now.getMonth() + 1),
  });
  const [preview, setPreview] = useState(null);
  const [cierres, setCierres] = useState([]);
  const [config, setConfig] = useState({});
  const [loadingPreview, setLoadingPreview] = useState(true);
  const [loadingList, setLoadingList] = useState(true);
  const [saving, setSaving] = useState(false);
  const [reopening, setReopening] = useState("");
  const [downloading, setDownloading] = useState("");
  const [toast, setToast] = useState(null);
  const [error, setError] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);

  const showToast = useCallback((message, type = "success") => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3500);
  }, []);

  const loadPreview = useCallback(async () => {
    setLoadingPreview(true);
    setError("");
    try {
      const response = await apiFetch(`/cierre-mensual/resumen/${form.anio}/${form.mes}`);
      setPreview(response?.data || null);
    } catch (err) {
      setError(err?.message || "No se pudo calcular el resumen del periodo.");
      setPreview(null);
    } finally {
      setLoadingPreview(false);
    }
  }, [form.anio, form.mes]);

  const loadCierres = useCallback(async () => {
    setLoadingList(true);
    try {
      const response = await apiFetch("/cierre-mensual?limit=24");
      setCierres(response?.data || []);
    } catch {
      setCierres([]);
    } finally {
      setLoadingList(false);
    }
  }, []);

  const loadConfig = useCallback(async () => {
    try {
      const response = await apiFetch("/configuracion");
      setConfig(response?.data || {});
    } catch {
      setConfig({});
    }
  }, []);

  useEffect(() => {
    loadPreview();
  }, [loadPreview]);

  useEffect(() => {
    loadCierres();
    loadConfig();
  }, [loadCierres, loadConfig]);

  const canClose =
    Boolean(preview) &&
    !preview?.cierre_existente &&
    Number(preview?.pendientes?.total_bloqueantes || 0) === 0;

  const selectedPeriodHistory = useMemo(
    () =>
      cierres.filter(
        (item) => Number(item.anio) === Number(form.anio) && Number(item.mes) === Number(form.mes)
      ),
    [cierres, form.anio, form.mes]
  );

  const handleConfirmClose = async () => {
    setSaving(true);
    try {
      await apiFetch("/cierre-mensual", {
        method: "POST",
        body: {
          anio: Number(form.anio),
          mes: Number(form.mes),
        },
      });
      setConfirmOpen(false);
      showToast("Cierre definitivo ejecutado correctamente.");
      await Promise.all([loadPreview(), loadCierres()]);
    } catch (err) {
      showToast(err?.message || "No se pudo ejecutar el cierre mensual.", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleDownloadCertificate = useCallback(
    async (anio, mes) => {
      const key = `${anio}-${mes}`;
      setDownloading(key);
      try {
        const response = await apiFetch(`/cierre-mensual/${anio}/${mes}`);
        const pdfPayload = normalizeCertificatePayload(response?.data, preview, { anio, mes });
        await generateCierreMensualCertificatePdf({
          cierre: pdfPayload,
          config,
        });
      } catch (err) {
        showToast(err?.message || "No se pudo generar el certificado de cierre.", "error");
      } finally {
        setDownloading("");
      }
    },
    [config, preview, showToast]
  );

  const handleAnularCierre = useCallback(async (anio, mes) => {
    const key = `${anio}-${mes}`;
    setReopening(key);
    try {
      await apiFetch(`/cierre-mensual/${anio}/${mes}/anular`, {
        method: "PUT",
        body: { motivo: "Reapertura administrativa del periodo" },
      });
      showToast("Cierre mensual anulado correctamente.");
      await Promise.all([loadPreview(), loadCierres()]);
    } catch (err) {
      showToast(err?.message || "No se pudo anular el cierre mensual.", "error");
    } finally {
      setReopening("");
    }
  }, [loadCierres, loadPreview, showToast]);

  return (
    <div className="glass-card relative flex h-full flex-col overflow-y-auto bg-[linear-gradient(180deg,#fffaf0_0%,#fff7ed_22%,#ffffff_100%)]">
      <header className="shrink-0 border-b border-amber-100/90 bg-white/70 px-6 py-6 backdrop-blur-xl md:px-10">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <div className="inline-flex rounded-full border border-amber-200 bg-amber-100/90 px-4 py-1.5 text-[11px] font-black uppercase tracking-[0.32em] text-amber-700">
              Control Contable
            </div>
            <h1 className="mt-4 text-3xl font-black tracking-tight text-slate-950">Cierre Mensual</h1>
            <p className="mt-2 max-w-3xl text-sm text-slate-600">
              Consolida ventas, recaudo, impuestos y evidencia histórica del periodo en un panel claro y accionable.
            </p>
          </div>

          <div className="rounded-[24px] border border-amber-200 bg-white px-4 py-3 text-sm text-slate-700 shadow-sm">
            <div className="text-[10px] font-black uppercase tracking-[0.3em] text-amber-600">Periodo Seleccionado</div>
            <div className="mt-2 text-lg font-black text-slate-950">{monthLabel(form.anio, form.mes)}</div>
          </div>
        </div>
      </header>

      <div className="px-6 py-6 md:px-10">
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-[400px_1fr] xl:items-start">
          <Card className="border-amber-200 bg-white xl:sticky xl:top-6 xl:self-start">
            <div className="text-[10px] font-black uppercase tracking-[0.32em] text-amber-600">Selector de Periodo</div>
            <h2 className="mt-2 text-2xl font-black tracking-tight text-slate-950">Preparar cierre</h2>

            <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-1">
              <label className="text-sm font-semibold text-slate-700">
                Mes
                <select
                  value={form.mes}
                  onChange={(e) => setForm((prev) => ({ ...prev, mes: e.target.value }))}
                  className="soft-input mt-2 w-full font-bold text-slate-900"
                >
                  {Array.from({ length: 12 }, (_, index) => (
                    <option key={index + 1} value={index + 1}>
                      {monthName(index + 1)}
                    </option>
                  ))}
                </select>
              </label>

              <label className="text-sm font-semibold text-slate-700">
                Año
                <input
                  type="number"
                  value={form.anio}
                  onChange={(e) => setForm((prev) => ({ ...prev, anio: e.target.value }))}
                  className="soft-input mt-2 w-full font-bold text-slate-900"
                  min="2000"
                  max="2100"
                />
              </label>
            </div>

            <div className="mt-6 grid gap-3">
              <div className="rounded-[24px] border border-slate-200 bg-slate-50 px-5 py-4">
                <div className="text-[10px] font-black uppercase tracking-[0.3em] text-slate-500">Estado del Periodo</div>
                <div className="mt-3 text-lg font-black text-slate-950">
                  {loadingPreview
                    ? "Calculando resumen..."
                    : preview?.cierre_existente
                      ? "Periodo cerrado"
                      : canClose
                        ? "Listo para cierre"
                        : "Pendiente de validación"}
                </div>
                <div className="mt-2 text-sm text-slate-600">
                  {preview?.cierre_existente
                    ? `El periodo ${monthLabel(form.anio, form.mes)} ya tiene un registro definitivo.`
                    : "Revisa pendientes, impuestos y recaudo antes de ejecutar el cierre."}
                </div>
              </div>

              <div className="rounded-[24px] border border-amber-200 bg-gradient-to-br from-amber-50 to-orange-50 p-5">
                <div className="text-[10px] font-black uppercase tracking-[0.3em] text-amber-600">Acción Final</div>
                <p className="mt-3 text-sm text-slate-700">
                  El cierre definitivo registra el historial del mes y bloquea ediciones contables sobre ese periodo.
                </p>
                <button
                  type="button"
                  onClick={() => setConfirmOpen(true)}
                  disabled={!canClose || loadingPreview || saving}
                  className="mt-5 w-full rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 px-5 py-3.5 text-sm font-black uppercase tracking-[0.24em] text-white shadow-lg shadow-amber-300/40 transition hover:scale-[1.01] disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {saving ? "Ejecutando..." : "Ejecutar Cierre Definitivo"}
                </button>
              </div>

              {preview?.cierre_existente ? (
                <div className="rounded-[24px] border border-amber-300 bg-amber-50 px-5 py-4 text-amber-900">
                  <div className="text-[10px] font-black uppercase tracking-[0.28em] text-amber-700">Periodo cerrado</div>
                  <div className="mt-3 text-base font-black">Estado: {preview.cierre_existente.estado}</div>
                  <div className="mt-2 text-sm">
                    Registrado el {new Date(preview.cierre_existente.creado_en).toLocaleDateString("es-CO")}
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDownloadCertificate(Number(form.anio), Number(form.mes))}
                    className="mt-4 rounded-full border border-amber-300 bg-white px-4 py-2 text-sm font-black text-amber-700 transition hover:bg-amber-100"
                  >
                    Descargar Certificado
                  </button>
                </div>
              ) : null}
            </div>
          </Card>

          <Card className="border-slate-900/10 bg-[linear-gradient(180deg,#0f172a_0%,#111827_100%)] text-white">
            <div className="text-[10px] font-black uppercase tracking-[0.32em] text-amber-400">Panel de Previsualización</div>
            <h2 className="mt-2 text-2xl font-black tracking-tight text-white">{monthLabel(form.anio, form.mes)}</h2>

            {loadingPreview ? (
              <div className="mt-6 rounded-2xl border border-slate-700 bg-slate-900/70 px-4 py-6 text-sm text-slate-300">
                Consolidando resultados del periodo...
              </div>
            ) : error ? (
              <div className="mt-6 rounded-2xl border border-rose-700 bg-rose-950/60 px-4 py-3 text-sm text-rose-200">{error}</div>
            ) : preview ? (
              <div className="mt-6 grid gap-6">
                <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                  <Kpi
                    label="Venta Neta"
                    value={money(preview.total_ventas)}
                    helper={`Facturado ${money(preview.total_facturado)} menos notas ${money(preview.total_notas_credito)}.`}
                    accent="amber"
                  />
                  <Kpi
                    label="Recaudo Real"
                    value={money(preview.ingresos_reales)}
                    helper={`${preview.total_pagos || 0} pagos registrados en el mes.`}
                    accent="orange"
                  />
                  <Kpi
                    label="Impuestos"
                    value={money(preview.total_impuestos)}
                    helper={`${preview.impuestos_por_categoria?.length || 0} categorías con IVA.`}
                    accent="slate"
                  />
                </div>

                <div
                  className={cx(
                    "rounded-[24px] border px-5 py-4",
                    Number(preview.pendientes?.total_bloqueantes || 0) > 0
                      ? "border-rose-700 bg-rose-950/60 text-rose-100"
                      : "border-emerald-700 bg-emerald-950/60 text-emerald-100"
                  )}
                >
                  <div className="text-[10px] font-black uppercase tracking-[0.28em] opacity-80">Validación de pendientes</div>
                  <div className="mt-3 text-lg font-black">
                    {Number(preview.pendientes?.total_bloqueantes || 0) > 0
                      ? `${preview.pendientes.total_bloqueantes} facturas bloquean el cierre`
                      : "El periodo está listo para cierre"}
                  </div>
                  <div className="mt-2 text-sm opacity-90">
                    Borradores: {preview.pendientes?.total_borradores || 0} · Pendientes: {preview.pendientes?.total_pendientes || 0} · Saldo con cartera: {money(preview.pendientes?.saldo_pendiente_total)}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
                  <section className="flex flex-col rounded-[24px] border border-slate-800 bg-slate-900/70 p-5">
                    <div className="text-[10px] font-black uppercase tracking-[0.28em] text-slate-400">Impuestos recaudados por categoría</div>
                    <div className="mt-4 max-h-[320px] space-y-3 overflow-y-auto pr-2">
                      {(preview.impuestos_por_categoria || []).length ? (
                        preview.impuestos_por_categoria.map((item, index) => (
                          <div key={`${item.categoria || "categoria"}-${item.tarifa || 0}-${index}`} className="flex items-center justify-between gap-4 rounded-2xl border border-slate-800 bg-slate-950/40 px-4 py-3">
                            <div>
                              <div className="font-bold text-white">{item.categoria}</div>
                              <div className="mt-1 text-xs text-slate-400">Base {money(item.base_gravable)}</div>
                            </div>
                            <div className="text-right font-black text-amber-300">{money(item.iva_generado)}</div>
                          </div>
                        ))
                      ) : (
                        <div className="rounded-2xl border border-dashed border-slate-700 bg-slate-800/20 px-4 py-5 text-sm text-slate-400">
                          No hay IVA acumulado por categoría en este periodo.
                        </div>
                      )}
                    </div>
                  </section>

                  <section className="flex flex-col rounded-[24px] border border-slate-800 bg-slate-900/70 p-5">
                    <div className="text-[10px] font-black uppercase tracking-[0.28em] text-slate-400">Historial de cierres</div>
                    <div className="mt-4 max-h-[320px] overflow-y-auto rounded-2xl border border-dashed border-slate-700 p-5">
                      {loadingList ? (
                        <div className="flex min-h-[180px] items-center justify-center text-sm text-slate-400">
                          Cargando cierres...
                        </div>
                      ) : selectedPeriodHistory.length > 0 ? (
                        <div className="space-y-3">
                          {selectedPeriodHistory.map((item, index) => {
                            const key = `${item.anio}-${item.mes}-${item.estado || "estado"}-${item.id ?? "sin-id"}-${index}`;
                            return (
                              <div key={key} className="rounded-2xl border border-slate-800 bg-slate-950/50 px-4 py-4">
                                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                                  <div>
                                    <div className="text-sm font-black text-white">{monthLabel(item.anio, item.mes)}</div>
                                    <div className="mt-1 text-xs text-slate-400">
                                      Ventas {money(item.total_ventas)} · Recaudo {money(item.ingresos_reales)} · IVA {money(item.total_impuestos)}
                                    </div>
                                  </div>
                                  <span
                                    className={cx(
                                      "inline-flex w-fit rounded-full px-3 py-1 text-xs font-black uppercase tracking-widest",
                                      item.estado === "CERRADO" ? "bg-amber-100 text-amber-700" : "bg-rose-100 text-rose-700"
                                    )}
                                  >
                                    {item.estado}
                                  </span>
                                </div>
                                <div className="mt-4 flex flex-wrap gap-2">
                                  <button
                                    type="button"
                                    onClick={() => handleDownloadCertificate(item.anio, item.mes)}
                                    disabled={downloading === key || item.estado !== "CERRADO"}
                                    className="rounded-full border border-slate-700 px-4 py-2 text-xs font-black uppercase tracking-[0.18em] text-slate-200 transition hover:border-amber-300 hover:text-amber-200 disabled:cursor-not-allowed disabled:opacity-40"
                                  >
                                    {downloading === key ? "Generando..." : "Descargar PDF"}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleAnularCierre(item.anio, item.mes)}
                                    disabled={reopening === key || item.estado !== "CERRADO"}
                                    className="rounded-full border border-rose-400/40 bg-rose-500/10 px-4 py-2 text-xs font-black uppercase tracking-[0.18em] text-rose-200 transition hover:bg-rose-500/20 disabled:cursor-not-allowed disabled:opacity-40"
                                  >
                                    {reopening === key ? "Procesando..." : "Anular cierre"}
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      ) : (
                        <div className="flex min-h-[180px] flex-col items-center justify-center rounded-2xl border border-slate-700 bg-slate-800/30 px-4 text-center">
                          <svg className="h-10 w-10 text-slate-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 2" />
                            <path strokeLinecap="round" strokeLinejoin="round" d="M21 12a9 9 0 1 1-3.14-6.86" />
                            <path strokeLinecap="round" strokeLinejoin="round" d="M21 3v6h-6" />
                          </svg>
                          <p className="mt-4 text-sm font-medium text-slate-400">No hay cierres definitivos registrados para este periodo.</p>
                        </div>
                      )}
                    </div>
                  </section>
                </div>
              </div>
            ) : (
              <div className="mt-6 rounded-2xl border border-dashed border-slate-700 bg-slate-900/60 px-5 py-8 text-sm text-slate-400">
                No hay información consolidada disponible para este periodo.
              </div>
            )}
          </Card>
        </div>

      </div>

      {confirmOpen ? (
        <div className="fixed inset-0 z-[90] flex items-center justify-center bg-slate-950/55 px-4 backdrop-blur-sm">
          <div className="glass-card w-full max-w-lg overflow-hidden rounded-[30px] border border-amber-200 bg-white p-0">
            <div className="bg-gradient-to-r from-amber-500 to-orange-500 px-6 py-5 text-white">
              <div className="text-[10px] font-black uppercase tracking-[0.32em] opacity-90">Confirmación definitiva</div>
              <h3 className="mt-2 text-2xl font-black">¿Estás seguro?</h3>
            </div>
            <div className="px-6 py-6">
              <p className="text-sm leading-6 text-slate-700">
                No podrás editar transacciones de este periodo una vez el cierre quede registrado. Se bloquearán operaciones de facturación, pagos y notas de crédito para {monthLabel(form.anio, form.mes)}.
              </p>
              <div className="mt-6 flex flex-col gap-3 sm:flex-row">
                <button
                  type="button"
                  onClick={handleConfirmClose}
                  disabled={saving}
                  className="flex-1 rounded-2xl bg-slate-950 px-5 py-3 text-sm font-black uppercase tracking-[0.22em] text-white transition hover:bg-slate-800 disabled:opacity-50"
                >
                  {saving ? "Procesando..." : "Sí, ejecutar cierre"}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmOpen(false)}
                  className="flex-1 rounded-2xl border border-slate-200 px-5 py-3 text-sm font-black uppercase tracking-[0.22em] text-slate-700 transition hover:bg-slate-50"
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
          className={cx(
            "fixed bottom-5 right-5 z-[95] rounded-2xl px-4 py-3 text-sm font-semibold text-white shadow-lg",
            toast.type === "error" ? "bg-rose-600" : "bg-amber-600"
          )}
        >
          {toast.message}
        </div>
      ) : null}
    </div>
  );
}
