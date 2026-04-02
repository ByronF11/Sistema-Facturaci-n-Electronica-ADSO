/**
 * @file AnalyticsDashboard.js
 * @description Panel analítico del dashboard.
 * Agrupa visualizaciones ejecutivas y resúmenes de inventario para el periodo activo.
 */

"use client";

import React, { useEffect, useState, useRef } from 'react';
import {
  ComposedChart, Line, Scatter, XAxis, YAxis, CartesianGrid,
  PieChart, Pie, Cell, Tooltip
} from 'recharts';
import { apiFetch } from "@/lib/api";
import { decodeAccessToken } from "@/lib/auth";
import { formatCurrency, formatEmptyState } from "@/utils/uiFormatters";

const PRODUCT_COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899'];
const ANALYTICS_CACHE_KEY = 'dashboard:analytics-cache:v1';

const NoDataPlaceholder = ({ dark = false }) => (
  <div className={`flex flex-col items-center justify-center gap-4 w-full h-full rounded-2xl border-2 border-dashed ${dark ? 'border-slate-800' : 'border-slate-100'} p-10 animate-in fade-in duration-700`}>
    <svg className={`w-12 h-12 ${dark ? 'text-slate-700' : 'text-slate-200'}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
    </svg>
    <span className={`text-[10px] font-black uppercase tracking-[0.3em] ${dark ? 'text-slate-600' : 'text-slate-400'}`}>{formatEmptyState("No se encontraron datos suficientes para representar la vista analítica.")}</span>
  </div>
);

function useMeasuredSize() {
  const ref = useRef(null);
  const [size, setSize] = useState({ width: 0, height: 0 });

  useEffect(() => {
    const element = ref.current;
    if (!element || typeof ResizeObserver === "undefined") return undefined;

    const update = () => {
      const width = Math.max(0, Math.floor(element.clientWidth || 0));
      const height = Math.max(0, Math.floor(element.clientHeight || 0));
      setSize((prev) => (prev.width === width && prev.height === height ? prev : { width, height }));
    };

    update();
    const observer = new ResizeObserver(update);
    observer.observe(element);
    window.addEventListener("resize", update);

    return () => {
      observer.disconnect();
      window.removeEventListener("resize", update);
    };
  }, []);

  return [ref, size];
}

function MeasuredChart({ height, children }) {
  const [ref, size] = useMeasuredSize();
  const canRender = size.width > 0 && height > 0;

  return (
    <div ref={ref} className="w-full min-w-0" style={{ height }}>
      {canRender ? children({ width: size.width, height }) : <div className="h-full w-full animate-pulse rounded-2xl bg-white/5" />}
    </div>
  );
}

function InventoryLegend({ items }) {
  return (
    <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
      {items.map((item) => (
        <div
          key={item.name}
          className="flex min-h-[52px] items-center gap-3 rounded-2xl border border-slate-200 bg-white/70 px-4 py-3"
        >
          <span className="h-3 w-3 shrink-0 rounded-full" style={{ backgroundColor: item.color }} />
          <div className="min-w-0">
            <p className="truncate text-[10px] font-black uppercase tracking-[0.18em] text-slate-500">{item.name}</p>
            <p className="mt-1 text-sm font-black text-slate-900">{item.value} productos</p>
          </div>
        </div>
      ))}
    </div>
  );
}

export default function AnalyticsDashboard() {
  const [data, setData] = useState(() => {
    if (typeof window === 'undefined') return { topRentables: [], inventario: [], resumen: null };
    try {
      const raw = window.sessionStorage.getItem(ANALYTICS_CACHE_KEY);
      return raw ? JSON.parse(raw) : { topRentables: [], inventario: [], resumen: null };
    } catch {
      return { topRentables: [], inventario: [], resumen: null };
    }
  });
  const hasCachedData = data.topRentables.length > 0 || data.inventario.length > 0 || Boolean(data.resumen);
  const [loading, setLoading] = useState(() => !hasCachedData);
  const [refreshing, setRefreshing] = useState(() => hasCachedData);
  const [isMounted, setIsMounted] = useState(false);
  const [userRole, setUserRole] = useState("");

  useEffect(() => {
    setIsMounted(true);
    const payload = decodeAccessToken();
    setUserRole(String(payload?.rol || payload?.role || "").trim().toUpperCase());
  }, []);

  useEffect(() => {
    if (!userRole) return;
    async function fetchAnaliticas() {
      setLoading((prev) => (hasCachedData ? false : prev));
      setRefreshing(true);
      try {
        const canSeeInventorySummary = ["SUPERUSUARIO", "ADMIN", "AUDITOR", "CONTADOR", "VENDEDOR"].includes(userRole);
        const requests = [apiFetch('/productos/analiticas')];
        if (canSeeInventorySummary) {
          requests.push(apiFetch('/inventario/resumen'));
        }

        const results = await Promise.all(requests);
        const analRes = results[0];
        const resumenRes = canSeeInventorySummary ? results[1] : null;

        let topRentables = [];
        let formattedInventory = [];

        if (analRes?.data) {
          const { topRentables: top, inventario } = analRes.data;

          formattedInventory = [
            { name: 'Óptimo', value: inventario?.optimo || 0, color: '#10b981' },
            { name: 'Bajo', value: inventario?.bajo || 0, color: '#f59e0b' },
            { name: 'Agotado', value: inventario?.critico || 0, color: '#f43f5e' }
          ].filter(i => i.value > 0);

          topRentables = (top || []).map((p, i) => ({
            ...p,
            unidades: parseFloat(p.unidades_vendidas || 0),
            utilidadValor: parseFloat(p.utilidad || 0),
            color: PRODUCT_COLORS[i % PRODUCT_COLORS.length]
          })).sort((a, b) => a.unidades - b.unidades);
        }

        const resumen = resumenRes?.data || null;

        const nextData = { topRentables, inventario: formattedInventory, resumen };
        setData(nextData);
        if (typeof window !== 'undefined') {
          try {
            window.sessionStorage.setItem(ANALYTICS_CACHE_KEY, JSON.stringify(nextData));
          } catch { }
        }
      } catch (err) {
        console.error('Error cargando analíticas:', err);
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    }
    fetchAnaliticas();
  }, [hasCachedData, userRole]);

  const formatNumber = (value) => {
    return new Intl.NumberFormat("es-CO").format(value || 0);
  };

  if (!isMounted || loading) {
    return (
      <div className="flex flex-col gap-8 mt-8 animate-pulse pb-10">
        {/* Estado de carga para tarjetas resumen */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="h-32 rounded-2xl bg-slate-100 border border-slate-200" />
          <div className="h-32 rounded-2xl bg-slate-900 border border-slate-800" />
        </div>
        {/* Estado de carga para el gráfico principal */}
        <div className="h-[450px] rounded-2xl bg-slate-900 border border-slate-800" />
        {/* Estado de carga para la distribución de inventario */}
        <div className="h-[380px] rounded-2xl bg-slate-100/50 border border-slate-200" />
      </div>
    );
  }

  // Mantiene una salida estable cuando el backend no devuelve suficiente información para graficar.
  if (data.topRentables.length === 0 && data.inventario.length === 0) {
    return (
      <div className="flex h-64 items-center justify-center rounded-3xl border border-dashed border-slate-200 bg-white/30">
        <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{formatEmptyState("No se encontraron datos suficientes para construir esta visualización.")}</span>
      </div>
    );
  }

  return (
    <div className={`relative mt-8 flex flex-col gap-8 pb-10 transition-all duration-300 ${refreshing ? 'opacity-90' : 'opacity-100'}`}>
      <div className={`pointer-events-none absolute right-0 top-0 z-20 rounded-full border border-slate-200 bg-white/85 px-3 py-1.5 text-[10px] font-black uppercase tracking-[0.24em] text-slate-700 shadow-sm backdrop-blur transition-all duration-300 ${refreshing ? 'translate-y-0 opacity-100' : '-translate-y-2 opacity-0'}`}>
        Actualizando...
      </div>
      {/* Resumen ejecutivo del inventario */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="rounded-2xl p-6 bg-white/60 border border-slate-200 shadow-lg backdrop-blur-xl flex flex-col gap-1 transition-all hover:scale-[1.02] duration-300">
          <span className="text-[10px] font-black text-slate-400 uppercase tracking-[0.2em]">Valor Total Inventario</span>
          <div className="flex items-baseline gap-2">
            <h2 className="text-3xl font-black text-slate-900 tracking-tighter">
              {formatCurrency(data.resumen?.total_valor)}
            </h2>
            <div className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse"></div>
          </div>
          <p className="text-[9px] text-slate-500 font-bold uppercase mt-1 opacity-60">Basado en stocks físicos globales x precio compra</p>
        </div>

        <div className="rounded-2xl p-6 bg-slate-950 border border-slate-800 shadow-lg flex flex-col gap-1 transition-all hover:scale-[1.02] duration-300">
          <span className="text-[10px] font-black text-slate-500 uppercase tracking-[0.2em]">Unidades Globales</span>
          <div className="flex items-baseline gap-2">
            <h2 className="text-3xl font-black text-white tracking-tighter">
              {formatNumber(data.resumen?.unidades_totales)}
            </h2>
            <span className="text-[10px] font-black text-blue-500 uppercase">UNI</span>
          </div>
          <p className="text-[9px] text-slate-600 font-bold uppercase mt-1">Suma total de existencias en almacenes</p>
        </div>
      </div>

      {/* Relación entre unidades vendidas y utilidad generada */}
      <div className="rounded-2xl border border-slate-800 bg-slate-950 p-6 shadow-lg">

        <div className="flex flex-col mb-8">
          <div className="flex items-center gap-2">
            <div className="h-2 w-2 rounded-full bg-blue-500 animate-pulse"></div>
            <h3 className="text-sm font-black text-white uppercase tracking-[0.2em]">Rendimiento de Ventas vs Utilidad</h3>
          </div>
          <p className="text-[10px] text-slate-500 font-bold uppercase tracking-wider mt-1">Comparativa de volumen de venta por margen neto unitario</p>
        </div>

        <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_340px] xl:items-stretch">
          <div className="min-w-0">
            {data.topRentables.length > 0 ? (
              <MeasuredChart height={380}>
                {({ width, height }) => (
                  <ComposedChart width={width} height={height} data={data.topRentables} margin={{ top: 20, right: 20, left: 24, bottom: 24 }}>
                    <CartesianGrid
                      strokeDasharray="0"
                      stroke="#ffffff"
                      strokeOpacity={0.1}
                      vertical={true}
                      horizontal={true}
                      fill="#ffffff05"
                    />
                    <XAxis
                      dataKey="unidades"
                      type="number"
                      axisLine={{ stroke: '#334155', strokeWidth: 2 }}
                      tickLine={false}
                      tick={{ fontSize: 10, fill: '#64748b', fontWeight: 800 }}
                      label={{ value: 'UNIDADES VENDIDAS', position: 'bottom', fill: '#475569', fontSize: 10, fontWeight: 900, dy: 16 }}
                      domain={[0, 'auto']}
                    />
                    <YAxis
                      dataKey="utilidadValor"
                      axisLine={{ stroke: '#334155', strokeWidth: 2 }}
                      tickLine={false}
                      tick={{ fontSize: 10, fill: '#64748b', fontWeight: 700 }}
                      tickFormatter={(val) => `$${(val / 1000)}k`}
                      width={68}
                      label={{ value: 'UTILIDAD UNITARIA', angle: -90, position: 'insideLeft', fill: '#475569', fontSize: 10, fontWeight: 900, dx: -4 }}
                    />
                    {/* Tooltip desacoplado del cursor para evitar saltos visuales sobre el gráfico. */}
                    <Tooltip
                      shared={false}
                      cursor={false}
                      content={({ active, payload }) => {
                        if (active && payload && payload.length) {
                          const row = payload[0].payload;
                          return (
                            <div className="bg-slate-900/95 backdrop-blur-xl border border-slate-700 p-4 rounded-xl shadow-2xl pointer-events-none z-50 animate-in fade-in zoom-in-95 duration-200">
                              <p className="font-black text-white text-[11px] mb-2 uppercase tracking-widest border-b border-white/10 pb-2">{row.nombre}</p>
                              <div className="space-y-2">
                                <div className="flex justify-between gap-4">
                                  <span className="text-[9px] text-slate-400 font-bold uppercase">Utilidad Neta:</span>
                                  <span className="text-emerald-400 font-extrabold font-mono text-sm">{formatCurrency(row.utilidadValor)}</span>
                                </div>
                                <div className="flex justify-between gap-4">
                                  <span className="text-[9px] text-slate-400 font-bold uppercase">Ventas:</span>
                                  <span className="text-blue-400 font-extrabold font-mono text-sm">{row.unidades} UNI</span>
                                </div>
                                <div className="h-px bg-white/5" />
                                <p className="text-[9px] text-slate-500 font-bold uppercase text-center">Margen: {Number(row.margen).toFixed(1)}%</p>
                              </div>
                            </div>
                          );
                        }
                        return null;
                      }}
                    />

                    {/* Línea de referencia para conectar los puntos sin añadir interacción extra. */}
                    <Line
                      dataKey="utilidadValor"
                      stroke="#3b82f6"
                      strokeWidth={2}
                      strokeOpacity={0.2}
                      dot={false}
                      activeDot={false}
                      isAnimationActive={false}
                      connectNulls={true}
                      tooltipType="none"
                    />

                    {/* Capa interactiva que concentra el hover en cada producto rentable. */}
                    <Scatter
                      dataKey="utilidadValor"
                      isAnimationActive={false}
                      shape={(props) => {
                        const { cx, cy, payload } = props;
                        return (
                          <g className="filter drop-shadow-md">
                            <circle
                              cx={cx}
                              cy={cy}
                              r={8}
                              fill={payload.color}
                              stroke="#ffffff"
                              strokeWidth={2}
                              strokeOpacity={0.9}
                              className="cursor-crosshair"
                            />
                          </g>
                        );
                      }}
                    />
                  </ComposedChart>
                )}
              </MeasuredChart>
            ) : (
              <NoDataPlaceholder dark={true} />
            )}
          </div>

          <div className="flex min-h-[380px] flex-col rounded-2xl border border-slate-800 bg-slate-900/60 p-6 shadow-inner">
            <p className="text-[10px] font-black text-slate-500 uppercase tracking-widest border-b border-slate-800 pb-2">Ranking de Impacto</p>
            <div className="mt-3 flex flex-1 flex-col gap-2">
              {data.topRentables.map((item, idx) => (
                <div key={idx} className="grid min-h-[58px] grid-cols-[14px_minmax(0,1fr)] items-center gap-3 rounded-xl px-2 py-2">
                  <div className="flex justify-center">
                    <div className="h-3 w-3 shrink-0 rounded-full" style={{ backgroundColor: item.color }} />
                  </div>
                  <div className="min-w-0">
                    <span className="block truncate text-[11px] font-black uppercase text-slate-200">{item.nombre}</span>
                    <div className="mt-1 flex items-center gap-2">
                      <span className="text-[9px] font-bold text-blue-500">{item.unidades} vtas</span>
                      <span className="text-[10px] text-slate-600">|</span>
                      <span className="text-[10px] font-black text-emerald-500">{formatCurrency(item.utilidadValor)}</span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Distribución operativa del inventario */}
      <div className="glass-card rounded-2xl border border-slate-200 bg-white/60 p-6 shadow-lg backdrop-blur-xl">
        <div className="flex flex-col mb-4">
          <h3 className="text-sm font-black text-slate-800 uppercase tracking-widest">Salud de Inventario</h3>
          <p className="text-[10px] text-slate-400 font-extrabold uppercase tracking-wider">Distribución Estratégica</p>
        </div>
        {/* El contenedor fija la altura del gráfico y conserva una salida estable cuando no hay datos. */}
        <div className="mt-4 flex min-w-0 w-full items-center justify-center overflow-hidden">
          {data.inventario.length > 0 ? (
            <div className="w-full min-w-0">
              <MeasuredChart height={320}>
                {({ width, height }) => (
                  <PieChart width={width} height={height}>
                    <Tooltip
                      content={({ active, payload }) => {
                        if (active && payload && payload.length) {
                          const row = payload[0].payload;
                          return (
                            <div className="bg-white border border-slate-200 p-4 rounded-2xl shadow-xl animate-in fade-in duration-200">
                              <p className="font-black text-slate-900 text-[10px] mb-1 uppercase tracking-widest">{row.name}</p>
                              <p className="text-slate-500 font-black text-base">{row.value} <span className="text-xs">Productos</span></p>
                            </div>
                          );
                        }
                        return null;
                      }}
                    />
                    <Pie
                      data={data.inventario}
                      cx="50%"
                      cy="45%"
                      innerRadius={90}
                      outerRadius={120}
                      paddingAngle={8}
                      dataKey="value"
                      stroke="none"
                    >
                      {data.inventario.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={entry.color} />
                      ))}
                    </Pie>
                  </PieChart>
                )}
              </MeasuredChart>
              <InventoryLegend items={data.inventario} />
            </div>
          ) : (
            <NoDataPlaceholder />
          )}
        </div>
      </div>
    </div>
  );
}
