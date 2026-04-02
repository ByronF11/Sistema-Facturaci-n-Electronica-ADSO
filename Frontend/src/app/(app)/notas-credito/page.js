/**
 * @file page.js
 * @description Bandeja de Gestión de Notas Crédito. Emisión de reversiones contables
 * afectando directamente las facturas en estado Válido.
 */

"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { apiFetch } from "@/lib/api";

const REASONS = [
  ["DEVOLUCION", "Devolución de mercancía"],
  ["ANULACION_ERROR", "Anulación por error"],
  ["DESCUENTO_CONCEDIDO", "Descuento concedido"],
];

const money = (value) =>
  new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    minimumFractionDigits: 0,
  }).format(Number(value || 0));

const shortDate = (value) =>
  value ? new Intl.DateTimeFormat("es-CO", { dateStyle: "medium" }).format(new Date(value)) : "—";

const reasonLabel = (value) => REASONS.find(([key]) => key === value)?.[1] || value || "—";

const stableDetailKey = (detail, index) =>
  [
    detail.id,
    detail.producto_id,
    detail.almacen_id,
    detail.producto_nombre,
    detail.almacen_nombre,
    index,
  ]
    .filter((value) => value !== undefined && value !== null && value !== "")
    .join("-");

export default function NotasCreditoPage() {
  const [search, setSearch] = useState("");
  const [factura, setFactura] = useState(null);
  const [history, setHistory] = useState([]);
  const [relatedNotes, setRelatedNotes] = useState([]);
  const [config, setConfig] = useState({});
  const [loadingSearch, setLoadingSearch] = useState(false);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [error, setError] = useState("");
  const [toast, setToast] = useState(null);
  const [reason, setReason] = useState("DEVOLUCION");
  const [qtyMap, setQtyMap] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [receipt, setReceipt] = useState(null);
  const [selectedNote, setSelectedNote] = useState(null);
  const [detailOpen, setDetailOpen] = useState(false);
  const [annulling, setAnnulling] = useState(false);

  const showToast = useCallback((message, type = "success") => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3500);
  }, []);

  const fetchHistory = useCallback(async () => {
    setLoadingHistory(true);
    try {
      const response = await apiFetch("/notas-credito");
      setHistory(response?.data ?? []);
    } catch (err) {
      setHistory([]);
      setError(err?.message || "No se pudo cargar el historial de notas.");
    } finally {
      setLoadingHistory(false);
    }
  }, []);

  const fetchConfig = useCallback(async () => {
    try {
      const response = await apiFetch("/configuracion");
      setConfig(response?.data ?? {});
    } catch {
      setConfig({});
    }
  }, []);

  useEffect(() => {
    fetchHistory();
    fetchConfig();
  }, [fetchHistory, fetchConfig]);

  const returnedMap = useMemo(() => {
    const map = new Map();
    (factura?.devoluciones || []).forEach((item) => {
      map.set(`${item.producto_id}-${item.almacen_id}`, Number(item.cantidad_devuelta || 0));
    });
    return map;
  }, [factura]);

  const detailRows = useMemo(
    () =>
      (factura?.detalles || []).map((detail) => {
        const key = `${detail.producto_id}-${detail.almacen_id}`;
        const alreadyReturned = Number(returnedMap.get(key) || 0);
        const maxReturn = Math.max(0, Number(detail.cantidad || 0) - alreadyReturned);
        const selectedQty = Number(qtyMap[key] || 0);
        const lineSubtotal = selectedQty * Number(detail.precio_unitario || 0);
        const lineTax = lineSubtotal * (Number(detail.impuesto_porcentaje || 0) / 100);
        const lineTotal = lineSubtotal + lineTax;
        return { ...detail, key, alreadyReturned, maxReturn, selectedQty, lineTax, lineTotal };
      }),
    [factura, qtyMap, returnedMap],
  );

  const totals = useMemo(
    () =>
      detailRows.reduce(
        (acc, row) => {
          acc.subtotal += row.selectedQty * Number(row.precio_unitario || 0);
          acc.tax += row.lineTax;
          acc.total += row.lineTotal;
          return acc;
        },
        { subtotal: 0, tax: 0, total: 0 },
      ),
    [detailRows],
  );

  const handleSearch = async () => {
    if (!search.trim()) return;
    setLoadingSearch(true);
    setError("");
    try {
      const response = await apiFetch(`/notas-credito/buscar-factura?numero=${encodeURIComponent(search.trim())}`);
      const facturaData = response?.data ?? null;
      setFactura(facturaData);
      setQtyMap({});
      setReason("DEVOLUCION");
      if (facturaData?.id) {
        const notasResponse = await apiFetch(`/notas-credito/factura/${facturaData.id}`);
        setRelatedNotes(notasResponse?.data ?? []);
      } else {
        setRelatedNotes([]);
      }
    } catch (err) {
      setFactura(null);
      setRelatedNotes([]);
      setError(err?.message || "No se encontró la factura.");
    } finally {
      setLoadingSearch(false);
    }
  };

  const handleSubmit = async () => {
    const detalles = detailRows
      .filter((row) => row.selectedQty > 0)
      .map((row) => ({
        producto_id: row.producto_id,
        almacen_id: row.almacen_id,
        cantidad: row.selectedQty,
      }));

    if (!factura || !detalles.length) {
      showToast("Selecciona al menos un producto para devolver.", "error");
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await apiFetch("/notas-credito", {
        method: "POST",
        body: {
          factura_id: factura.id,
          motivo: reason,
          detalles,
        },
      });
      setReceipt(response?.data ?? null);
      showToast("Nota de crédito generada correctamente.");
      setSearch(factura.numero || "");
      await handleSearch();
      await fetchHistory();
    } catch (err) {
      showToast(err?.message || "No se pudo generar la nota de crédito.", "error");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePrint = async (format) => {
    if (!receipt) return;
    try {
      const { generateNotaCreditoPdf } = await import("@/lib/pdf/notaCreditoPdf");
      const opened = await generateNotaCreditoPdf({ nota: receipt, config, format });
      if (!opened) showToast("La impresión se generó, pero el navegador bloqueó la apertura.", "error");
    } catch (err) {
      showToast(err?.message || "No se pudo generar el comprobante.", "error");
    }
  };

  const openNoteDetail = useCallback(async (noteId) => {
    try {
      const response = await apiFetch(`/notas-credito/${noteId}`);
      setSelectedNote(response?.data ?? null);
      setDetailOpen(true);
    } catch (err) {
      showToast(err?.message || "No se pudo cargar la nota de crédito.", "error");
    }
  }, [showToast]);

  const handleAnularNota = useCallback(async () => {
    if (!selectedNote?.id) return;

    setAnnulling(true);
    try {
      await apiFetch(`/notas-credito/${selectedNote.id}/anular`, {
        method: "PUT",
        body: { motivo: "Anulación administrativa desde módulo de notas crédito" },
      });
      setDetailOpen(false);
      setSelectedNote(null);
      showToast("Nota de crédito anulada correctamente.");
      await fetchHistory();
      if (factura?.id) {
        const notasResponse = await apiFetch(`/notas-credito/factura/${factura.id}`);
        setRelatedNotes(notasResponse?.data ?? []);
      }
    } catch (err) {
      showToast(err?.message || "No se pudo anular la nota de crédito.", "error");
    } finally {
      setAnnulling(false);
    }
  }, [factura?.id, fetchHistory, selectedNote, showToast]);

  return (
    <div className="glass-card relative flex h-full flex-col overflow-hidden">
      <header className="z-10 shrink-0 border-b border-rose-100 bg-white/50 px-6 py-6 backdrop-blur-xl md:px-10">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="pill w-fit bg-rose-100 font-black text-rose-700">Corrección Comercial</div>
            <h1 className="mt-4 text-2xl font-semibold text-slate-900 md:text-3xl">Notas de Crédito</h1>
            <p className="mt-2 text-sm text-slate-600">Devoluciones, descuentos y ajustes con reversa de inventario y saldo.</p>
          </div>
          <div className="rounded-2xl border border-rose-100 bg-rose-50 px-4 py-3 shadow-sm">
            <div className="text-[10px] font-black uppercase tracking-widest text-rose-500">Emitidas</div>
            <div className="text-2xl font-black text-rose-700">{history.length}</div>
          </div>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-3 md:grid-cols-[1fr_auto]">
          <input
            className="soft-input w-full font-medium text-slate-900"
            placeholder="Buscar factura FAC-000X"
            value={search}
            onChange={(e) => setSearch(e.target.value.toUpperCase())}
          />
          <button onClick={handleSearch} className="rounded-2xl bg-rose-600 px-5 py-3 text-sm font-black uppercase tracking-widest text-white shadow-lg shadow-rose-200 transition-all hover:bg-rose-700">
            {loadingSearch ? "Buscando..." : "Buscar Factura"}
          </button>
        </div>
      </header>

      <div className="flex-1 overflow-x-auto">
        <div className="grid min-w-[1320px] grid-cols-1 gap-6 px-6 py-6 md:grid-cols-[1.25fr_0.75fr] md:px-10">
          <div className="space-y-6">
            {error ? <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div> : null}

            <div className="rounded-3xl border border-rose-200 bg-white p-6 shadow-sm">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <div className="text-[10px] font-black uppercase tracking-[0.3em] text-rose-500">Factura origen</div>
                  <h2 className="mt-3 text-xl font-semibold text-slate-900">{factura?.numero || "Sin selección"}</h2>
                  <p className="mt-1 text-sm text-slate-500">{factura ? `${factura.cliente_nombre} · ${factura.cliente_documento}` : "Busca una factura para cargar los productos vendidos."}</p>
                </div>
                {factura?.tiene_nota_credito ? (
                  <span className="rounded-full border border-rose-200 bg-rose-100 px-3 py-1 text-[10px] font-black uppercase tracking-wider text-rose-700">Con notas previas</span>
                ) : null}
              </div>

              <div className="mt-6 overflow-hidden rounded-2xl border border-slate-200">
                <div className="grid grid-cols-[1.6fr_120px_120px_120px_140px] bg-rose-50 px-5 py-3 text-xs font-black uppercase tracking-widest text-slate-600">
                  <span>Producto</span>
                  <span className="text-center">Vendida</span>
                  <span className="text-center">Devuelta</span>
                  <span className="text-center">Retorno</span>
                  <span className="text-right">Total reverso</span>
                </div>
                {factura ? detailRows.map((row) => (
                  <div key={row.key} className="grid grid-cols-[1.6fr_120px_120px_120px_140px] items-center border-t border-slate-200 bg-white px-5 py-3 text-sm text-slate-700">
                    <div>
                      <div className="font-semibold text-slate-900">{row.producto_nombre}</div>
                      <div className="text-xs text-slate-400">{row.producto_sku || "SKU"} · {row.almacen_nombre}</div>
                    </div>
                    <span className="text-center">{Number(row.cantidad || 0)}</span>
                    <span className="text-center text-rose-600">{row.alreadyReturned}</span>
                    <div className="flex justify-center">
                      <input
                        type="number"
                        min="0"
                        max={row.maxReturn}
                        value={qtyMap[row.key] || ""}
                        onChange={(e) =>
                          setQtyMap((prev) => ({
                            ...prev,
                            [row.key]: Math.min(row.maxReturn, Math.max(0, Number(e.target.value || 0))),
                          }))
                        }
                        className="w-20 rounded-xl border border-slate-200 px-3 py-2 text-center font-bold text-slate-900"
                      />
                    </div>
                    <span className="text-right font-bold text-rose-700">{money(row.lineTotal)}</span>
                  </div>
                )) : (
                  <div className="bg-white px-5 py-16 text-center text-sm text-slate-500">Aquí aparecerán los productos vendidos de la factura.</div>
                )}
              </div>
            </div>

            <div className="rounded-3xl border border-rose-200 bg-rose-50 p-6 shadow-sm">
              <div className="grid grid-cols-1 gap-5 md:grid-cols-[1fr_220px]">
                <div>
                  <div className="text-[10px] font-black uppercase tracking-[0.3em] text-rose-500">Motivo de la nota</div>
                  <select value={reason} onChange={(e) => setReason(e.target.value)} className="soft-input mt-3 w-full font-bold text-slate-900">
                    {REASONS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                  </select>
                </div>
                <div className="rounded-2xl border border-rose-200 bg-white p-4 text-sm">
                  <div className="flex justify-between"><span>Subtotal</span><strong>{money(totals.subtotal)}</strong></div>
                  <div className="mt-2 flex justify-between"><span>IVA reverso</span><strong>{money(totals.tax)}</strong></div>
                  <div className="mt-2 flex justify-between border-t border-rose-100 pt-2 text-rose-700"><span>Total nota</span><strong>{money(totals.total)}</strong></div>
                </div>
              </div>

              <div className="mt-5 flex items-center justify-end gap-3">
                <button onClick={() => { setQtyMap({}); setReason("DEVOLUCION"); }} className="ghost-button">Limpiar</button>
                <button onClick={handleSubmit} disabled={isSubmitting || !factura} className="rounded-2xl bg-rose-600 px-5 py-3 text-sm font-black uppercase tracking-widest text-white shadow-lg shadow-rose-200 transition-all hover:bg-rose-700 disabled:opacity-40">
                  {isSubmitting ? "Procesando..." : "Emitir Nota de Crédito"}
                </button>
              </div>
            </div>
          </div>

          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between">
              <div>
                <div className="text-[10px] font-black uppercase tracking-[0.3em] text-rose-500">Historial</div>
                <h2 className="mt-3 text-xl font-semibold text-slate-900">Notas Emitidas</h2>
              </div>
            </div>

            <div className="mt-6 space-y-3">
              {loadingHistory ? (
                <div className="py-10 text-center text-sm text-slate-500">Cargando historial...</div>
              ) : history.length ? (
                history.map((nota, index) => (
                  <button
                    key={`${nota.id || "nota"}-${nota.fecha || "sin-fecha"}-${nota.total || nota.monto || 0}-${index}`}
                    onClick={() => openNoteDetail(nota.id)}
                    className="w-full rounded-2xl border border-slate-200 bg-slate-50 p-4 text-left transition-all hover:-translate-y-0.5 hover:border-rose-300"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <div className="font-semibold text-slate-900">{nota.factura_numero || `NC-${nota.id}`}</div>
                        <div className="text-xs text-slate-400">{nota.cliente_nombre || "Cliente"} · {shortDate(nota.fecha)}</div>
                        <div className="mt-2 text-xs font-bold uppercase tracking-wider text-rose-600">{nota.motivo}</div>
                      </div>
                      <div className="text-right">
                        <div className="font-black text-rose-700">{money(nota.total || nota.monto)}</div>
                        <div className={`mt-2 inline-flex rounded-full border px-2.5 py-1 text-[10px] font-black uppercase tracking-wider ${nota.estado === "ANULADA" ? "border-slate-200 bg-slate-100 text-slate-500" : "border-rose-200 bg-rose-100 text-rose-700"}`}>{nota.estado || "ACTIVA"}</div>
                      </div>
                    </div>
                  </button>
                ))
              ) : (
                <div className="rounded-2xl border border-dashed border-slate-300 px-4 py-10 text-center text-sm text-slate-500">Todavía no hay notas de crédito emitidas.</div>
              )}
            </div>

            {factura ? (
              <div className="mt-6 rounded-2xl border border-rose-200 bg-rose-50 p-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="text-[10px] font-black uppercase tracking-[0.3em] text-rose-500">Trazabilidad</div>
                    <h3 className="mt-2 text-lg font-black text-slate-900">Notas asociadas a la factura</h3>
                  </div>
                  <span className="rounded-full border border-rose-200 bg-white px-3 py-1 text-[10px] font-black uppercase tracking-widest text-rose-700">
                    {relatedNotes.length} asociadas
                  </span>
                </div>
                <div className="mt-4 space-y-3">
                  {relatedNotes.length ? relatedNotes.map((nota, index) => (
                    <button
                      key={`${nota.id || "relacionada"}-${nota.fecha || "sin-fecha"}-${nota.total || nota.monto || 0}-${index}`}
                      onClick={() => openNoteDetail(nota.id)}
                      className="flex w-full items-center justify-between rounded-2xl border border-rose-100 bg-white px-4 py-3 text-left transition-all hover:-translate-y-0.5 hover:border-rose-400"
                    >
                      <div>
                        <div className="text-sm font-bold text-slate-900">{nota.numero || nota.factura_numero || `NC-${nota.id}`}</div>
                        <div className="mt-1 text-xs text-slate-400">{reasonLabel(nota.motivo)} · {shortDate(nota.fecha)}</div>
                      </div>
                      <div className="text-right">
                        <div className="text-sm font-black text-rose-700">{money(nota.total || nota.monto)}</div>
                        <div className="mt-1 text-[10px] font-black uppercase tracking-wider text-slate-400">{nota.estado || "ACTIVA"}</div>
                      </div>
                    </button>
                  )) : (
                    <div className="rounded-xl border border-dashed border-rose-200 bg-white px-4 py-6 text-center text-sm text-slate-500">
                      Esta factura todavía no registra notas de crédito previas.
                    </div>
                  )}
                </div>
              </div>
            ) : null}
          </div>
        </div>
      </div>

      {receipt && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 px-4 backdrop-blur-[2px]">
          <div className="glass-card w-full max-w-md overflow-hidden p-0">
            <div className="h-1.5 w-full bg-rose-600" />
            <div className="p-8">
              <h2 className="text-xl font-semibold text-slate-900">Nota Emitida</h2>
              <p className="mt-2 text-sm text-slate-500">{receipt.factura_numero} · {receipt.cliente_nombre}</p>
              <div className="mt-6 space-y-3 rounded-2xl border border-rose-100 bg-rose-50 p-4 text-sm">
                <div className="flex justify-between"><span>Total</span><strong>{money(receipt.total)}</strong></div>
                <div className="flex justify-between"><span>IVA reverso</span><strong>{money(receipt.impuesto_total)}</strong></div>
                <div className="flex justify-between"><span>Saldo a favor</span><strong>{money(receipt.saldo_a_favor)}</strong></div>
              </div>
              <div className="mt-6 grid grid-cols-2 gap-3">
                <button onClick={() => handlePrint("thermal")} className="rounded-2xl bg-slate-900 px-5 py-3 text-sm font-black uppercase tracking-widest text-white">Térmico</button>
                <button onClick={() => handlePrint("letter")} className="rounded-2xl bg-rose-600 px-5 py-3 text-sm font-black uppercase tracking-widest text-white">PDF Carta</button>
              </div>
              <button className="ghost-button mt-4 w-full" onClick={() => setReceipt(null)}>Cerrar</button>
            </div>
          </div>
        </div>
      )}

      {detailOpen && selectedNote && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 px-4 backdrop-blur-[2px]">
          <div className="glass-card w-full max-w-4xl overflow-hidden p-0">
            <div className="h-1.5 w-full bg-rose-600" />
            <div className="p-8">
              <div className="flex items-start justify-between">
                <div>
                  <h2 className="text-xl font-semibold text-slate-900">Detalle Nota Crédito</h2>
                  <p className="mt-1 text-sm text-slate-500">{selectedNote.numero || `NC-${selectedNote.id}`}</p>
                </div>
                <button className="ghost-button" onClick={() => setDetailOpen(false)}>Cerrar</button>
              </div>

              <div className="mt-6 space-y-3 rounded-2xl border border-rose-100 bg-rose-50 p-4 text-sm">
                <div className="flex justify-between"><span>Factura origen</span><strong>{selectedNote.factura_numero || "—"}</strong></div>
                <div className="flex justify-between"><span>Motivo</span><strong>{reasonLabel(selectedNote.motivo)}</strong></div>
                <div className="flex justify-between"><span>Fecha</span><strong>{shortDate(selectedNote.fecha)}</strong></div>
                <div className="flex justify-between"><span>Total</span><strong>{money(selectedNote.total || selectedNote.monto)}</strong></div>
                <div className="flex justify-between"><span>Estado</span><strong>{selectedNote.estado || "ACTIVA"}</strong></div>
              </div>

              {selectedNote.saldo_favor ? (
                <div className="mt-5 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
                  <div className="text-[10px] font-black uppercase tracking-[0.28em] text-emerald-600">Saldo a favor generado</div>
                  <div className="mt-3 grid gap-3 md:grid-cols-3">
                    <div className="rounded-xl border border-emerald-200 bg-white px-4 py-3">
                      <div className="text-xs font-bold uppercase tracking-wider text-emerald-600">Monto original</div>
                      <div className="mt-2 text-lg font-black">{money(selectedNote.saldo_favor.monto)}</div>
                    </div>
                    <div className="rounded-xl border border-emerald-200 bg-white px-4 py-3">
                      <div className="text-xs font-bold uppercase tracking-wider text-emerald-600">Disponible</div>
                      <div className="mt-2 text-lg font-black">{money(selectedNote.saldo_favor.saldo_disponible)}</div>
                    </div>
                    <div className="rounded-xl border border-emerald-200 bg-white px-4 py-3">
                      <div className="text-xs font-bold uppercase tracking-wider text-emerald-600">Estado</div>
                      <div className="mt-2 text-lg font-black">{selectedNote.saldo_favor.estado || "ACTIVO"}</div>
                    </div>
                  </div>
                </div>
              ) : null}

              <div className="mt-5 overflow-hidden rounded-2xl border border-slate-200">
                <div className="grid grid-cols-[1.8fr_110px_130px_140px_140px] bg-slate-100 px-5 py-3 text-[11px] font-black uppercase tracking-[0.22em] text-slate-600">
                  <span>Producto</span>
                  <span className="text-center">Cantidad</span>
                  <span className="text-right">Precio</span>
                  <span className="text-right">Impuesto</span>
                  <span className="text-right">Total</span>
                </div>
                {selectedNote.detalles?.length ? (
                  selectedNote.detalles.map((detail, index) => (
                    <div
                      key={stableDetailKey(detail, index)}
                      className="grid grid-cols-[1.8fr_110px_130px_140px_140px] items-center border-t border-slate-200 bg-white px-5 py-3 text-sm text-slate-700"
                    >
                      <div>
                        <div className="font-semibold text-slate-900">{detail.producto_nombre || "Producto"}</div>
                        <div className="text-xs text-slate-400">
                          {detail.producto_sku || "SKU"} · {detail.almacen_nombre || "Sin almacén"}
                        </div>
                      </div>
                      <span className="text-center font-bold">{Number(detail.cantidad || 0)}</span>
                      <span className="text-right">{money(detail.precio_unitario)}</span>
                      <span className="text-right">{Number(detail.impuesto_porcentaje || 0)}%</span>
                      <span className="text-right font-bold text-rose-700">{money(detail.total_linea)}</span>
                    </div>
                  ))
                ) : (
                  <div className="bg-white px-5 py-8 text-center text-sm text-slate-500">
                    Esta nota no tiene detalles visibles asociados.
                  </div>
                )}
              </div>

              <div className="mt-6 flex gap-3">
                <button className="ghost-button flex-1" onClick={() => setDetailOpen(false)}>Volver</button>
                <button
                  className="flex-1 rounded-2xl bg-slate-900 px-5 py-3 text-sm font-black uppercase tracking-widest text-white shadow-lg transition-all hover:bg-slate-800 disabled:opacity-40"
                  onClick={handleAnularNota}
                  disabled={annulling || selectedNote.estado === "ANULADA"}
                >
                  {annulling ? "Procesando..." : "Anular Nota"}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div className={`fixed right-4 bottom-4 z-[70] rounded-2xl px-4 py-3 text-sm font-semibold text-white shadow-lg ${toast.type === "error" ? "bg-slate-900" : "bg-rose-600"}`}>
          {toast.message}
        </div>
      )}
    </div>
  );
}
