/**
 * @file page.js
 * @description Monitor y Kardex general de Kardex/Inventario. Presenta las reservas
 * de stock y registra los cruces y mermas por bodegas.
 */

"use client";

import React, { useCallback, useEffect, useState, useMemo } from "react";
import { apiFetch } from "@/lib/api";
import { decodeAccessToken } from "@/lib/auth";

const INITIAL_TRANSFER = {
  producto_id: "",
  almacen_origen_id: "",
  almacen_destino_id: "",
  cantidad: "",
  referencia: "",
};

const INITIAL_ADJUSTMENT = {
  producto_id: "",
  almacen_id: "",
  cantidad: "",
  tipo: "AJUSTE",
  referencia: "",
};

export default function InventarioPage() {
  const [resumen, setResumen] = useState({ total_valor: 0, unidades_totales: 0, alertas_stock: 0 });
  const [stockItems, setStockItems] = useState([]);
  const [almacenes, setAlmacenes] = useState([]);
  const [productos, setProductos] = useState([]);
  const [movimientos, setMovimientos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterAlmacen, setFilterAlmacen] = useState("all");
  const [expandedRows, setExpandedRows] = useState(new Set());
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 20,
    totalPages: 1,
    totalCount: 0,
  });

  const [isTransferModalOpen, setIsTransferModalOpen] = useState(false);
  const [transferForm, setTransferForm] = useState(INITIAL_TRANSFER);
  const [isAdjustmentModalOpen, setIsAdjustmentModalOpen] = useState(false);
  const [adjustmentForm, setAdjustmentForm] = useState(INITIAL_ADJUSTMENT);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [transferError, setTransferError] = useState("");

  const [toast, setToast] = useState(null);
  const [userRole, setUserRole] = useState("");

  const showToast = (message, type = "success") => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  };

  const fetchData = useCallback(async (page = 1) => {
    setLoading(true);
    try {
      const isReadOnlyRole = ["AUDITOR", "CONTADOR", "VENDEDOR"].includes(userRole);
      const canViewMovements = ["SUPERUSUARIO", "ADMIN", "AUDITOR"].includes(userRole);
      const requests = [
        apiFetch("/inventario/resumen"),
        apiFetch("/almacenes"),
        apiFetch(`/inventario/stock?almacen_id=${filterAlmacen}&page=${page}&limit=${pagination.limit}`),
      ];

      if (!isReadOnlyRole) {
        requests.push(apiFetch("/productos?limit=200"));
      }

      if (canViewMovements) {
        requests.push(apiFetch("/inventario/movimientos?limit=8"));
      }

      const results = await Promise.all(requests);
      const [resRes, almRes, stkRes, prodRes, movRes] = results;

      setResumen(resRes?.data || { total_valor: 0, unidades_totales: 0, alertas_stock: 0 });
      setAlmacenes((almRes?.data?.items || almRes?.data || []).filter(a => a.activo));
      setStockItems(stkRes?.data?.items || stkRes?.data || []);
      setProductos(!isReadOnlyRole ? (prodRes?.data?.items || prodRes?.data || []).filter(p => p.activo) : []);
      setMovimientos(canViewMovements ? (movRes?.data?.items || movRes?.data || []) : []);
      setExpandedRows(new Set());

      const meta = stkRes?.data?.meta ?? {};
      setPagination(prev => ({
        ...prev,
        page: meta.page || page,
        totalPages: meta.totalPages || 1,
        totalCount: meta.totalCount || 0,
      }));
    } catch (err) {
      console.error("Error fetching inventory data:", err);
      showToast("Error al cargar datos de inventario", "error");
    } finally {
      setLoading(false);
    }
  }, [filterAlmacen, pagination.limit, userRole]);

  useEffect(() => {
    const payload = decodeAccessToken();
    const role = String(payload?.rol || payload?.role || "").trim().toUpperCase();
    setUserRole(role);
  }, []);

  useEffect(() => {
    if (!userRole) return;
    fetchData(1);
  }, [fetchData, userRole]);

  const isReadOnly = useMemo(() => ["AUDITOR", "CONTADOR", "VENDEDOR"].includes(userRole), [userRole]);

  const handleTransfer = async (e) => {
    e.preventDefault();
    setTransferError("");

    if (!transferForm.producto_id || !transferForm.almacen_origen_id || !transferForm.almacen_destino_id || !transferForm.cantidad) {
      setTransferError("Todos los campos son obligatorios.");
      return;
    }

    if (transferForm.almacen_origen_id === transferForm.almacen_destino_id) {
      setTransferError("El origen y destino no pueden ser iguales.");
      return;
    }

    setIsSubmitting(true);
    try {
      await apiFetch("/inventario/traslado", {
        method: "POST",
        body: {
          ...transferForm,
          cantidad: parseInt(transferForm.cantidad),
        },
      });
      showToast("Traslado realizado con éxito");
      setIsTransferModalOpen(false);
      setTransferForm(INITIAL_TRANSFER);
      fetchData(pagination.page);
    } catch (err) {
      setTransferError(err?.message || "Error al realizar el traslado.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAdjustment = async (e) => {
    e.preventDefault();
    setTransferError("");

    if (!adjustmentForm.producto_id || !adjustmentForm.almacen_id || !adjustmentForm.cantidad) {
      setTransferError("Debes seleccionar producto, almacén y cantidad.");
      return;
    }

    setIsSubmitting(true);
    try {
      await apiFetch("/inventario/ajuste", {
        method: "POST",
        body: {
          ...adjustmentForm,
          cantidad: parseInt(adjustmentForm.cantidad, 10),
        },
      });
      showToast("Ajuste de inventario aplicado correctamente.");
      setIsAdjustmentModalOpen(false);
      setAdjustmentForm(INITIAL_ADJUSTMENT);
      fetchData(pagination.page);
    } catch (err) {
      setTransferError(err?.message || "Error al registrar el ajuste.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const formatCurrency = (value) => {
    return new Intl.NumberFormat("es-CO", {
      style: "currency",
      currency: "COP",
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(value || 0);
  };

  const toggleRow = (id) => {
    const newExpanded = new Set(expandedRows);
    if (newExpanded.has(id)) {
      newExpanded.delete(id);
    } else {
      newExpanded.add(id);
    }
    setExpandedRows(newExpanded);
  };

  // El consolidado agrupa por producto para ofrecer una lectura operativa por referencia.
  const groupedStock = useMemo(() => {
    if (!stockItems || stockItems.length === 0) return [];

    const map = new Map();

    stockItems.forEach((item) => {
      const pid = item.producto_id;
      if (!map.has(pid)) {
        map.set(pid, {
          id: pid,
          nombre: item.producto_nombre,
          sku: item.producto_sku,
          imagen: item.producto_imagen,
          total_cantidad: 0,
          stock_minimo_global: item.producto_stock_minimo || 0,
          detalles: []
        });
      }
      const entry = map.get(pid);
      entry.total_cantidad += parseFloat(item.cantidad || 0);
      entry.detalles.push(item);
    });

    return Array.from(map.values());
  }, [stockItems]);

  return (
    <div className="glass-card relative flex h-full flex-col overflow-hidden bg-[radial-gradient(circle_at_top_left,_rgba(59,130,246,0.18),_transparent_30%),radial-gradient(circle_at_top_right,_rgba(16,185,129,0.14),_transparent_28%),linear-gradient(180deg,_rgba(255,255,255,0.98),_rgba(241,245,249,0.98))]">

      <header className="z-10 shrink-0 border-b border-slate-200/60 bg-[linear-gradient(135deg,rgba(255,255,255,0.88),rgba(239,246,255,0.74))] px-6 py-6 backdrop-blur-xl md:px-10 min-h-[140px] flex items-center">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-6 w-full">
          <div>
            <div className="flex items-center gap-3">
              <span className="pill border border-blue-200 bg-blue-100/90 text-blue-700 font-black shadow-sm shadow-blue-500/10">Inventario</span>
            </div>
            <h1 className="mt-4 text-2xl font-black text-slate-950 md:text-3xl tracking-tight">Matriz Logística</h1>
            <p className="mt-2 text-sm font-semibold text-slate-700">Control unificado de stock y movimientos entre sedes.</p>
          </div>
          {!isReadOnly && (
            <>
              <button
                onClick={() => setIsTransferModalOpen(true)}
                className="cta-button flex items-center justify-center gap-2 px-8 py-4 shadow-xl shadow-blue-500/10"
              >
                <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4" />
                </svg>
                Traslado Técnico
              </button>
              <button
                onClick={() => setIsAdjustmentModalOpen(true)}
                className="rounded-2xl border border-slate-200 bg-white/80 px-6 py-4 text-xs font-black uppercase tracking-[0.24em] text-slate-700 shadow-lg shadow-slate-900/5 transition-all hover:-translate-y-0.5 hover:border-slate-900"
              >
                Ajuste Manual
              </button>
            </>
          )}
        </div>
      </header>

      {/* 2. Content Area (Scrollable) */}
      <div className="flex-1 overflow-y-auto bg-[linear-gradient(180deg,rgba(248,250,252,0.15),rgba(226,232,240,0.35))] p-6 md:p-10 space-y-8">

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="rounded-[1.75rem] border border-blue-200 bg-[linear-gradient(135deg,rgba(219,234,254,0.95),rgba(239,246,255,0.98))] p-6 shadow-[0_18px_50px_-24px_rgba(37,99,235,0.45)] backdrop-blur-md transition-all hover:-translate-y-0.5 hover:shadow-[0_24px_60px_-24px_rgba(37,99,235,0.35)] min-h-[140px] flex flex-col justify-between">
            {loading ? (
              <div className="animate-pulse space-y-4">
                <div className="h-3 w-32 bg-slate-100 rounded" />
                <div className="h-8 w-48 bg-slate-200 rounded-lg" />
              </div>
            ) : (
              <>
                <div>
                  <p className="mb-1 text-[11px] font-black uppercase tracking-[0.22em] text-blue-900">Valor Total Inventario</p>
                  <h2 className="font-mono text-2xl font-black text-blue-950 drop-shadow-[0_1px_0_rgba(255,255,255,0.4)]">{formatCurrency(resumen.total_valor || 0)}</h2>
                </div>
                <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-blue-100/70">
                  <div className="h-full w-3/4 rounded-full bg-[linear-gradient(90deg,#2563eb,#38bdf8)] animate-pulse"></div>
                </div>
              </>
            )}
          </div>

          <div className="rounded-[1.75rem] border border-emerald-200 bg-[linear-gradient(135deg,rgba(209,250,229,0.9),rgba(236,253,245,0.98))] p-6 shadow-[0_18px_50px_-24px_rgba(5,150,105,0.35)] backdrop-blur-md transition-all hover:-translate-y-0.5 hover:shadow-[0_24px_60px_-24px_rgba(5,150,105,0.3)] min-h-[140px] flex flex-col justify-between">
            {loading ? (
              <div className="animate-pulse space-y-4">
                <div className="h-3 w-32 bg-slate-100 rounded" />
                <div className="h-8 w-40 bg-slate-200 rounded-lg" />
              </div>
            ) : (
              <>
                <div>
                  <p className="mb-1 text-[11px] font-black uppercase tracking-[0.22em] text-emerald-900">Unidades Globales</p>
                  <h2 className="font-mono text-2xl font-black text-emerald-950 drop-shadow-[0_1px_0_rgba(255,255,255,0.4)]">{resumen.unidades_totales || 0} <span className="text-xs font-sans font-bold tracking-normal text-emerald-800">UNI</span></h2>
                </div>
                <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-emerald-100/80">
                  <div className="h-full w-1/2 rounded-full bg-[linear-gradient(90deg,#10b981,#34d399)]"></div>
                </div>
              </>
            )}
          </div>

          <div className="rounded-[1.75rem] border border-rose-200 bg-[linear-gradient(135deg,rgba(255,228,230,0.9),rgba(255,241,242,0.98))] p-6 shadow-[0_18px_50px_-24px_rgba(225,29,72,0.3)] backdrop-blur-md transition-all hover:-translate-y-0.5 hover:shadow-[0_24px_60px_-24px_rgba(225,29,72,0.28)] min-h-[140px] flex flex-col justify-between">
            {loading ? (
              <div className="animate-pulse space-y-4">
                <div className="h-3 w-32 bg-rose-100/30 rounded" />
                <div className="h-8 w-32 bg-rose-100/50 rounded-lg" />
              </div>
            ) : (
              <>
                <div className="flex justify-between items-start">
                  <p className="mb-1 text-[11px] font-black uppercase tracking-[0.22em] text-rose-800">Alertas Stock Mínimo</p>
                  {resumen.alertas_stock > 0 && (
                    <span className="h-2 w-2 rounded-full bg-rose-500 animate-ping"></span>
                  )}
                </div>
                <h2 className="font-mono text-2xl font-black text-rose-800 drop-shadow-[0_1px_0_rgba(255,255,255,0.4)]">{resumen.alertas_stock || 0} <span className="text-xs font-sans font-bold uppercase tracking-normal text-rose-700">Bajo Stock</span></h2>
                <div className="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-rose-100">
                  <div className="h-full rounded-full bg-[linear-gradient(90deg,#f43f5e,#fb7185)]" style={{ width: `${Math.min(100, (resumen.alertas_stock / 10) * 100)}%` }}></div>
                </div>
              </>
            )}
          </div>
        </div>

        <section className="flex flex-col overflow-hidden rounded-[2rem] border border-slate-200/80 bg-[linear-gradient(180deg,rgba(255,255,255,0.94),rgba(248,250,252,0.9))] shadow-[0_24px_80px_-40px_rgba(15,23,42,0.28)]">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-200/70 bg-[linear-gradient(135deg,rgba(255,255,255,0.96),rgba(239,246,255,0.78))] p-8">
            <div className="flex items-center gap-4">
              <h3 className="text-xs font-black uppercase tracking-[0.3em] text-slate-900">Existencias Detalladas</h3>
              <div className="h-4 w-px bg-slate-300"></div>
              <div className="rounded-full border border-cyan-100 bg-cyan-50 px-3 py-1 text-[10px] font-black uppercase tracking-widest text-cyan-700 shadow-sm">
                {loading ? '---' : stockItems.length} registros
              </div>
            </div>
            <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white/90 px-4 py-2 shadow-sm shadow-slate-900/5">
              <span className="text-[10px] font-black text-slate-500 uppercase">Sede:</span>
              <select
                value={filterAlmacen}
                onChange={(e) => setFilterAlmacen(e.target.value)}
                className="bg-transparent border-none p-0 text-xs font-black text-black uppercase focus:ring-0 cursor-pointer"
              >
                <option value="all">TODOS LOS ALMACENES</option>
                {almacenes.map(a => (
                  <option key={a.id} value={a.id}>{a.nombre.toUpperCase()}</option>
                ))}
              </select>
            </div>
            <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white/80 p-1.5 shadow-sm backdrop-blur-md transition-all hover:shadow-md">
              <button
                disabled={pagination.page <= 1 || loading}
                onClick={() => fetchData(pagination.page - 1)}
                className="h-9 rounded-xl border border-slate-200 bg-white px-4 text-[10px] font-black uppercase tracking-widest text-slate-500 transition-all hover:border-slate-950 hover:text-slate-950 disabled:cursor-not-allowed disabled:opacity-20"
              >
                Anterior
              </button>

              <div className="flex items-center gap-1">
                {(() => {
                  const total = pagination.totalPages;
                  const current = pagination.page;
                  const pages = [];
                  let start = Math.max(1, current - 1);
                  let end = Math.min(total, start + 2);

                  if (end - start < 2) start = Math.max(1, end - 2);

                  for (let i = start; i <= end; i += 1) pages.push(i);

                  return pages.map((num) => (
                    <button
                      key={num}
                      onClick={() => fetchData(num)}
                      className={`h-9 w-9 rounded-xl border text-xs font-black transition-all ${current === num
                          ? "scale-105 border-slate-900 bg-slate-900 text-white shadow-md"
                          : "border-slate-200 bg-white text-slate-400 hover:border-slate-400 hover:text-slate-900"
                        }`}
                    >
                      {num}
                    </button>
                  ));
                })()}
              </div>

              <button
                disabled={pagination.page >= pagination.totalPages || loading}
                onClick={() => fetchData(pagination.page + 1)}
                className="h-9 rounded-xl border border-slate-200 bg-white px-4 text-[10px] font-black uppercase tracking-widest text-slate-500 transition-all hover:border-slate-950 hover:text-slate-950 disabled:cursor-not-allowed disabled:opacity-20"
              >
                Siguiente
              </button>
            </div>
            <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-100 px-4 py-2 shadow-inner">
              <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">Registros:</span>
              <span className="text-sm font-black text-blue-600">{pagination.totalCount}</span>
            </div>
          </div>

          <div className="overflow-x-auto overflow-y-auto scrollbar-thin scrollbar-thumb-slate-200">
            <table className="w-full border-separate border-spacing-y-3 px-8 pb-8">
              <thead className="sticky top-0 z-20 bg-[linear-gradient(180deg,rgba(255,255,255,0.92),rgba(248,250,252,0.84))] backdrop-blur-md">
                <tr className="text-[10px] font-black text-slate-400 uppercase tracking-widest text-left">
                  <th className="px-6 py-4 w-12 text-center"></th>
                  <th className="px-6 py-4">Producto / Catálogo</th>
                  <th className="px-4 py-4 text-center">Stock Total</th>
                  <th className="px-6 py-4 text-center">Ubicación / Salud</th>
                  <th className="px-6 py-4 text-right pr-10">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  Array.from({ length: 5 }).map((_, i) => (
                    <tr key={`skel-${i}`} className="animate-pulse">
                      <td className="px-6 py-6 bg-white/50 first:rounded-l-2xl border-y border-l border-slate-50">
                        <div className="flex items-center gap-4">
                          <div className="h-10 w-10 bg-slate-100 rounded-lg" />
                          <div className="space-y-2">
                            <div className="h-3 w-32 bg-slate-100 rounded" />
                            <div className="h-2 w-20 bg-slate-50 rounded" />
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-6 bg-white/50 border-y border-slate-50"><div className="h-4 w-24 bg-slate-50 rounded-full" /></td>
                      <td className="px-6 py-6 bg-white/50 border-y border-slate-50"><div className="h-6 w-12 bg-slate-100 rounded mx-auto" /></td>
                      <td className="px-6 py-6 bg-white/50 border-y border-slate-50"><div className="h-4 w-32 bg-slate-50 rounded-full mx-auto" /></td>
                      <td className="px-6 py-6 bg-white/50 border-y border-r border-slate-50 last:rounded-r-2xl"><div className="h-8 w-8 bg-slate-100 rounded-lg ml-auto" /></td>
                    </tr>
                  ))
                ) : groupedStock.length === 0 ? (
                  <tr>
                    <td colSpan="5" className="py-32 text-center bg-white/20 rounded-2xl">
                      <div className="flex flex-col items-center gap-4 animate-in fade-in zoom-in duration-700">
                        <div className="h-16 w-16 bg-slate-100 rounded-full flex items-center justify-center border border-dashed border-slate-300">
                          <svg className="h-8 w-8 text-slate-300" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
                          </svg>
                        </div>
                        <div className="flex flex-col items-center">
                          <span className="text-sm font-black text-slate-400 uppercase tracking-widest">No hay existencias registradas</span>
                          <p className="text-[10px] text-slate-300 font-bold uppercase mt-1 tracking-wider">Ajuste los filtros o registre un nuevo movimiento técnico</p>
                        </div>
                      </div>
                    </td>
                  </tr>
                ) : (
                  groupedStock.map((prod) => {
                    const isExpanded = expandedRows.has(prod.id);
                    const isCritical = prod.total_cantidad === 0;
                    const stockMin = parseFloat(prod.stock_minimo_global || 0);
                    const isLow = prod.total_cantidad <= stockMin && !isCritical;

                    return (
                      <React.Fragment key={prod.id}>
                        <tr
                          className={`group cursor-pointer transition-all duration-300 hover:scale-[1.005] ${isExpanded ? 'active-accordion-row' : ''}`}
                          onClick={() => toggleRow(prod.id)}
                        >
                          <td className="px-6 py-4 bg-[linear-gradient(135deg,rgba(255,255,255,0.98),rgba(248,250,252,0.94))] first:rounded-l-2xl border-y border-l border-slate-900/30 text-center shadow-[inset_0_1px_0_rgba(255,255,255,0.7)]">
                            <button className={`h-6 w-6 rounded-md flex items-center justify-center transition-all ${isExpanded ? 'bg-slate-900 rotate-180' : 'bg-slate-50'}`}>
                              <svg className={`h-3 w-3 ${isExpanded ? 'text-white' : 'text-slate-400'}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M19 9l-7 7-7-7" />
                              </svg>
                            </button>
                          </td>
                          <td className="px-6 py-4 bg-[linear-gradient(135deg,rgba(255,255,255,0.98),rgba(248,250,252,0.94))] border-y border-slate-900/30 shadow-[inset_0_1px_0_rgba(255,255,255,0.7)]">
                            <div className="flex items-center gap-4">
                              <div className="h-12 w-12 rounded-xl border border-cyan-200 bg-[linear-gradient(135deg,rgba(224,242,254,0.95),rgba(186,230,253,0.7))] flex items-center justify-center overflow-hidden shrink-0 shadow-sm shadow-cyan-500/10">
                                {prod.imagen ? (
                                  // eslint-disable-next-line @next/next/no-img-element
                                  <img src={prod.imagen} alt={prod.nombre} className="h-full w-full object-cover" />
                                ) : (
                                  <svg className="h-6 w-6 text-cyan-700" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
                                  </svg>
                                )}
                              </div>
                              <div className="flex flex-col">
                                <span className="text-[13px] font-black text-slate-900 leading-none mb-1 uppercase tracking-tight">{prod.nombre}</span>
                                <div className="flex items-center gap-2">
                                  <span className="text-[10px] text-slate-400 font-bold tracking-tight uppercase">{prod.sku || 'S/R'}</span>
                                  <span className="h-1 w-1 bg-slate-300 rounded-full"></span>
                                  <span className="text-[9px] text-slate-400 font-bold uppercase">{prod.detalles.length} almacenes</span>
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-4 bg-[linear-gradient(135deg,rgba(255,255,255,0.98),rgba(248,250,252,0.94))] border-y border-slate-900/30 text-center shadow-[inset_0_1px_0_rgba(255,255,255,0.7)]">
                            <div className="flex flex-col items-center gap-1">
                              <span className={`text-2xl font-black font-mono leading-none ${isCritical ? 'text-rose-600' : isLow ? 'text-orange-500' : 'text-slate-900'}`}>
                                {prod.total_cantidad}
                              </span>
                              <span className="text-[9px] text-slate-400 font-black uppercase tracking-widest">Global</span>
                            </div>
                          </td>
                          <td className="px-6 py-4 bg-[linear-gradient(135deg,rgba(255,255,255,0.98),rgba(248,250,252,0.94))] border-y border-slate-900/30 shadow-[inset_0_1px_0_rgba(255,255,255,0.7)]">
                            <div className="flex items-center justify-center gap-3">
                              {isCritical && <span className="px-2 py-0.5 rounded-md bg-rose-100 text-rose-600 text-[9px] font-black uppercase">SIN STOCK</span>}
                              {isLow && <span className="px-2 py-0.5 rounded-md bg-orange-100 text-orange-600 text-[9px] font-black uppercase">REABASTECER</span>}
                              {!isLow && !isCritical && <span className="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-600 text-[9px] font-black uppercase">ÓPTIMO</span>}
                            </div>
                          </td>
                          <td className="px-6 py-4 bg-[linear-gradient(135deg,rgba(255,255,255,0.98),rgba(248,250,252,0.94))] border-y border-r border-slate-900/30 last:rounded-r-2xl text-right pr-6 shadow-[inset_0_1px_0_rgba(255,255,255,0.7)]">
                            <div className="flex justify-end gap-2 group-hover:translate-x-[-4px] transition-transform">
                              <span className="text-[10px] font-black text-slate-300 group-hover:text-slate-500 uppercase transition-colors">Ver Detalle</span>
                            </div>
                          </td>
                        </tr>

                        {isExpanded && (
                          <tr className="animate-in fade-in slide-in-from-top-2 duration-300">
                            <td colSpan="5" className="px-8 pb-4 pt-0">
                              <div className="overflow-hidden rounded-[1.5rem] border border-slate-200 bg-[linear-gradient(135deg,rgba(248,250,252,0.95),rgba(239,246,255,0.75))] p-6 shadow-[inset_0_1px_0_rgba(255,255,255,0.85)] backdrop-blur-sm">
                                <div className="grid gap-2">
                                  <div className="flex items-center justify-between mb-4 border-b border-slate-200/60 pb-3">
                                    <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">Desglose por Ubicaciones</h4>
                                    <div className="h-1 w-20 bg-blue-500/20 rounded-full"></div>
                                  </div>

                                  {prod.detalles.map((det) => {
                                    const dCant = parseFloat(det.cantidad || 0);
                                    const dMin = parseFloat(det.producto_stock_minimo || 0);
                                    const dIsCrit = dCant === 0;

                                    return (
                                      <div key={`${prod.id}-${det.almacen_id}`} className="flex items-center justify-between rounded-xl border border-slate-200 bg-[linear-gradient(135deg,rgba(255,255,255,0.98),rgba(248,250,252,0.92))] p-4 shadow-sm transition-shadow hover:shadow-md">
                                        <div className="flex items-center gap-6">
                                          <div className="flex flex-col">
                                            <span className="text-[11px] font-black text-slate-900 uppercase tracking-tight">{det.almacen_nombre}</span>
                                            <span className="text-[9px] text-slate-400 font-bold uppercase">Sede Activa</span>
                                          </div>
                                          <div className="h-8 w-px bg-slate-900/30"></div>
                                          <div className="flex flex-col">
                                            <span className={`text-base font-black font-mono leading-none ${dIsCrit ? 'text-rose-600' : 'text-slate-900'}`}>
                                              {det.cantidad}
                                            </span>
                                            <span className="text-[8px] text-slate-400 font-black uppercase tracking-tighter">Cant. Sede</span>
                                          </div>
                                        </div>

                                        <div className="flex items-center gap-6">
                                          <div className="flex flex-col items-end">
                                            <span className="text-[9px] text-slate-400 font-black uppercase">Mínimo Sede</span>
                                            <span className="text-[11px] font-black text-slate-600">{det.producto_stock_minimo || 0}</span>
                                          </div>
                                          <button
                                            onClick={(e) => {
                                              e.stopPropagation();
                                              setTransferForm({ ...INITIAL_TRANSFER, producto_id: det.producto_id, almacen_origen_id: det.almacen_id });
                                              setIsTransferModalOpen(true);
                                            }}
                                            className="p-2.5 rounded-lg bg-blue-50 text-blue-600 hover:bg-blue-600 hover:text-white transition-all shadow-sm"
                                            title="Realizar Traslado desde esta sede"
                                          >
                                            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4" />
                                            </svg>
                                          </button>
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </section>

        <section className="grid gap-6 xl:grid-cols-[1.05fr_0.95fr]">
          <div className="rounded-[2rem] border border-slate-200/80 bg-white/85 p-6 shadow-[0_24px_80px_-40px_rgba(15,23,42,0.24)]">
            <div className="flex items-center justify-between gap-3 border-b border-slate-200/70 pb-4">
              <div>
                <p className="text-[10px] font-black uppercase tracking-[0.32em] text-blue-600">Movimientos</p>
                <h3 className="mt-2 text-xl font-black text-slate-900">Bitácora Operativa</h3>
              </div>
              <span className="rounded-full border border-blue-100 bg-blue-50 px-3 py-1 text-[10px] font-black uppercase tracking-widest text-blue-700">
                {movimientos.length} eventos
              </span>
            </div>

            <div className="mt-5 space-y-3">
              {movimientos.length ? movimientos.map((movimiento) => (
                <div key={movimiento.id} className="rounded-2xl border border-slate-200 bg-slate-50/80 px-4 py-3">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <p className="text-sm font-bold text-slate-900">{movimiento.producto_nombre || "Movimiento de inventario"}</p>
                      <p className="mt-1 text-xs text-slate-500">
                        {movimiento.tipo || "MOV"} · {movimiento.almacen_nombre || "Almacén"} · {movimiento.usuario_nombre || "Sistema"}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-black text-slate-900">{Number(movimiento.cantidad || 0)} uni</p>
                      <p className="mt-1 text-[11px] text-slate-400">{movimiento.created_at ? new Intl.DateTimeFormat("es-CO", { dateStyle: "medium", timeStyle: "short" }).format(new Date(movimiento.created_at)) : "—"}</p>
                    </div>
                  </div>
                  {movimiento.referencia ? (
                    <p className="mt-3 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs text-slate-600">{movimiento.referencia}</p>
                  ) : null}
                </div>
              )) : (
                <div className="rounded-2xl border border-dashed border-slate-300 px-4 py-10 text-center text-sm text-slate-500">
                  No hay movimientos recientes para este criterio.
                </div>
              )}
            </div>
          </div>
        </section>
      </div>

      {isTransferModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
          <div className="glass-card w-full max-w-lg bg-white p-0 animate-in zoom-in-95 duration-200 overflow-hidden">
            <div className="h-1.5 w-full bg-blue-600 shrink-0"></div>
            <div className="p-8">
              <div className="flex justify-between items-center mb-8">
                <div>
                  <h2 className="text-2xl font-black text-slate-950 uppercase tracking-tighter">Traslado Logístico</h2>
                  <p className="text-xs text-slate-500 font-bold uppercase mt-1">Intercambio de existencias entre almacenes</p>
                </div>
                <button onClick={() => setIsTransferModalOpen(false)} className="text-slate-400 hover:text-slate-900 transition-colors">
                  <svg className="h-6 w-6" fill="none" stroke="black" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>

              <form onSubmit={handleTransfer} className="grid gap-6">
                <div>
                  <label className="block text-[10px] font-black text-black uppercase tracking-widest mb-2">Producto a Mover</label>
                  <select
                    value={transferForm.producto_id || ""}
                    onChange={(e) => setTransferForm({ ...transferForm, producto_id: e.target.value })}
                    className="soft-input w-full font-black text-sm bg-slate-50 h-12 text-black border-slate-300"
                    required
                  >
                    <option value="" className="text-slate-400">Seleccionar Producto...</option>
                    {productos.map(p => (
                      <option key={p.id} value={p.id} className="text-black font-bold">{p.sku} - {p.nombre.toUpperCase()}</option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[10px] font-black text-black uppercase tracking-widest mb-2">Origen (Desde)</label>
                    <select
                      value={transferForm.almacen_origen_id || ""}
                      onChange={(e) => setTransferForm({ ...transferForm, almacen_origen_id: e.target.value })}
                      className="soft-input w-full font-black text-sm bg-slate-50 h-12 text-black border-slate-300"
                      required
                    >
                      <option value="" className="text-slate-400">Origen...</option>
                      {almacenes.map(a => (
                        <option key={a.id} value={a.id} className="text-black font-bold">{a.nombre.toUpperCase()}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] font-black text-black uppercase tracking-widest mb-2">Destino (Hacia)</label>
                    <select
                      value={transferForm.almacen_destino_id || ""}
                      onChange={(e) => setTransferForm({ ...transferForm, almacen_destino_id: e.target.value })}
                      className="soft-input w-full font-black text-sm bg-slate-50 h-12 text-black border-slate-300"
                      required
                    >
                      <option value="" className="text-slate-400">Destino...</option>
                      {almacenes.map(a => (
                        <option key={a.id} value={a.id} className="text-black font-bold">{a.nombre.toUpperCase()}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[10px] font-black text-black uppercase tracking-widest mb-2">Cantidad Unitaria</label>
                    <input
                      type="number"
                      value={transferForm.cantidad ?? ""}
                      onChange={(e) => setTransferForm({ ...transferForm, cantidad: e.target.value })}
                      className="soft-input w-full font-black text-lg text-blue-700 bg-slate-50 h-12 text-center border-slate-300"
                      placeholder="0"
                      min="1"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-black text-black uppercase tracking-widest mb-2">Referencia / Motivo</label>
                    <input
                      type="text"
                      value={transferForm.referencia || ""}
                      onChange={(e) => setTransferForm({ ...transferForm, referencia: e.target.value })}
                      className="soft-input w-full font-black text-sm bg-slate-50 h-12 text-black border-slate-300"
                      placeholder="Ej. Traslado preventivo"
                    />
                  </div>
                </div>

                {transferError && (
                  <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-xs font-black uppercase text-center animate-in fade-in">
                    {transferError}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="cta-button w-full py-4 uppercase font-black tracking-widest text-xs mt-4 shadow-2xl shadow-blue-500/20"
                >
                  {isSubmitting ? "Procesando Movimiento..." : "Confirmar Traslado"}
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {isAdjustmentModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4">
          <div className="glass-card w-full max-w-lg bg-white p-0 animate-in zoom-in-95 duration-200 overflow-hidden">
            <div className="h-1.5 w-full bg-slate-900 shrink-0"></div>
            <div className="p-8">
              <div className="mb-8 flex items-center justify-between">
                <div>
                  <h2 className="text-2xl font-black uppercase tracking-tighter text-slate-950">Ajuste Manual</h2>
                  <p className="mt-1 text-xs font-bold uppercase text-slate-500">Entradas, salidas o correcciones de stock</p>
                </div>
                <button onClick={() => setIsAdjustmentModalOpen(false)} className="text-slate-400 hover:text-slate-900 transition-colors">
                  <svg className="h-6 w-6" fill="none" stroke="black" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>

              <form onSubmit={handleAdjustment} className="grid gap-5">
                <select
                  value={adjustmentForm.producto_id}
                  onChange={(e) => setAdjustmentForm((prev) => ({ ...prev, producto_id: e.target.value }))}
                  className="soft-input w-full font-black text-sm bg-slate-50 h-12 text-black border-slate-300"
                  required
                >
                  <option value="">Seleccionar producto...</option>
                  {productos.map((producto) => (
                    <option key={producto.id} value={producto.id}>{producto.sku} - {producto.nombre}</option>
                  ))}
                </select>

                <div className="grid grid-cols-2 gap-4">
                  <select
                    value={adjustmentForm.almacen_id}
                    onChange={(e) => setAdjustmentForm((prev) => ({ ...prev, almacen_id: e.target.value }))}
                    className="soft-input w-full font-black text-sm bg-slate-50 h-12 text-black border-slate-300"
                    required
                  >
                    <option value="">Almacén...</option>
                    {almacenes.map((almacen) => (
                      <option key={almacen.id} value={almacen.id}>{almacen.nombre}</option>
                    ))}
                  </select>

                  <select
                    value={adjustmentForm.tipo}
                    onChange={(e) => setAdjustmentForm((prev) => ({ ...prev, tipo: e.target.value }))}
                    className="soft-input w-full font-black text-sm bg-slate-50 h-12 text-black border-slate-300"
                  >
                    <option value="AJUSTE">Ajuste</option>
                    <option value="ENTRADA">Entrada</option>
                    <option value="SALIDA">Salida</option>
                  </select>
                </div>

                <input
                  type="number"
                  min="1"
                  value={adjustmentForm.cantidad}
                  onChange={(e) => setAdjustmentForm((prev) => ({ ...prev, cantidad: e.target.value }))}
                  className="soft-input w-full font-black text-lg text-slate-900 bg-slate-50 h-12 text-center border-slate-300"
                  placeholder="Cantidad"
                  required
                />

                <input
                  type="text"
                  value={adjustmentForm.referencia}
                  onChange={(e) => setAdjustmentForm((prev) => ({ ...prev, referencia: e.target.value }))}
                  className="soft-input w-full font-black text-sm bg-slate-50 h-12 text-black border-slate-300"
                  placeholder="Motivo o referencia del ajuste"
                />

                {transferError && (
                  <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-center text-xs font-black uppercase text-rose-700">
                    {transferError}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full rounded-2xl bg-slate-900 px-5 py-4 text-xs font-black uppercase tracking-[0.28em] text-white shadow-xl shadow-slate-900/20"
                >
                  {isSubmitting ? "Aplicando..." : "Confirmar Ajuste"}
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div className={`fixed bottom-6 right-6 z-[200] rounded-xl px-6 py-4 shadow-2xl transition-all animate-in slide-in-from-bottom-5 fade-in duration-300 flex items-center gap-3 border ${toast.type === "success" ? "bg-emerald-600 text-white border-emerald-500" : "bg-rose-600 text-white border-rose-500"}`}>
          <span className="text-xs font-black uppercase tracking-widest">{toast.message}</span>
        </div>
      )}

    </div>
  );
}
