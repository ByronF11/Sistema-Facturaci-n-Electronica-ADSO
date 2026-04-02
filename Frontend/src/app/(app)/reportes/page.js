/**
 * @file page.js
 * @description Panel ejecutivo de reportes.
 * Consolida indicadores, series analíticas y exportación de información para gestión y auditoría.
 */

"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  LineChart,
  Line,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  Legend,
  BarChart,
  Bar,
} from "recharts";
import { apiFetch } from "@/lib/api";
import { formatCurrency, formatDate, formatEmptyState, formatLabel, isCurrencyField, isDateField } from "@/utils/uiFormatters";

const REPORT_CACHE_KEY = "reportes:dashboard-cache:v1";
const ADVANCED_REPORT_CACHE_KEY = "reportes:advanced-cache:v1";
const FILTER_CACHE_KEY = "reportes:filters:v1";

const PRESET_OPTIONS = [
  { value: "HOY", label: "Hoy" },
  { value: "ULTIMOS_7_DIAS", label: "Últimos 7 días" },
  { value: "ESTE_MES", label: "Este mes" },
  { value: "RANGO", label: "Rango personalizado" },
];

const CHART_COLORS = ["#06b6d4", "#0ea5e9", "#2563eb", "#38bdf8", "#67e8f9", "#0891b2"];

const money = (value) => formatCurrency(value);

const formatPercent = (value) => `${Number(value || 0).toFixed(1)}%`;

const formatCompactMoney = (value) =>
  new Intl.NumberFormat("es-CO", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(Number(value || 0));

const formatShortDate = (value) =>
  value
    ? new Intl.DateTimeFormat("es-CO", { day: "2-digit", month: "short" }).format(new Date(`${value}T00:00:00`))
    : "—";

const todayString = () => new Date().toISOString().slice(0, 10);

const subDaysString = (days) => {
  const date = new Date();
  date.setDate(date.getDate() - days);
  return date.toISOString().slice(0, 10);
};

function cx(...classes) {
  return classes.filter(Boolean).join(" ");
}

function CardShell({ className = "", children }) {
  return (
    <div
      className={cx(
        "min-w-0 rounded-[28px] border border-cyan-100/70 bg-white/60 p-6 shadow-[0_24px_60px_-30px_rgba(8,145,178,0.35)] backdrop-blur-xl",
        className
      )}
    >
      {children}
    </div>
  );
}

function SkeletonBlock({ className = "" }) {
  return <div className={cx("animate-pulse rounded-2xl bg-slate-200/80", className)} />;
}

function useElementSize() {
  const ref = useRef(null);
  const [size, setSize] = useState({ width: 0, height: 0 });

  useEffect(() => {
    const element = ref.current;
    if (!element || typeof ResizeObserver === "undefined") return undefined;

    const updateSize = () => {
      const nextWidth = Math.max(0, Math.floor(element.clientWidth || 0));
      const nextHeight = Math.max(0, Math.floor(element.clientHeight || 0));
      setSize((prev) => (prev.width === nextWidth && prev.height === nextHeight ? prev : { width: nextWidth, height: nextHeight }));
    };

    updateSize();
    const observer = new ResizeObserver(() => updateSize());
    observer.observe(element);
    window.addEventListener("resize", updateSize);

    return () => {
      observer.disconnect();
      window.removeEventListener("resize", updateSize);
    };
  }, []);

  return [ref, size];
}

function MeasuredChart({ height, className = "", children }) {
  const [ref, size] = useElementSize();
  const chartHeight = Math.max(height, size.height || 0);
  const canRender = size.width > 0 && chartHeight > 0;

  return (
    <div ref={ref} className={cx("mt-8 min-w-0", className)} style={{ height }}>
      {canRender ? children({ width: size.width, height: chartHeight }) : <SkeletonBlock className="h-full w-full rounded-[24px]" />}
    </div>
  );
}

function ReportSkeleton() {
  return (
    <div className="grid gap-6">
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        {Array.from({ length: 3 }).map((_, index) => (
          <CardShell key={index} className="min-h-[150px]">
            <SkeletonBlock className="h-3 w-28" />
            <SkeletonBlock className="mt-6 h-11 w-44" />
            <SkeletonBlock className="mt-5 h-5 w-32" />
          </CardShell>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <CardShell className="min-h-[420px]">
          <SkeletonBlock className="h-4 w-40" />
          <SkeletonBlock className="mt-3 h-8 w-72" />
          <SkeletonBlock className="mt-8 h-[280px] w-full rounded-[24px]" />
        </CardShell>
        <CardShell className="min-h-[420px]">
          <SkeletonBlock className="h-4 w-44" />
          <SkeletonBlock className="mt-3 h-8 w-64" />
          <SkeletonBlock className="mt-8 h-[280px] w-full rounded-[24px]" />
        </CardShell>
      </div>
    </div>
  );
}

function MetricCard({ title, value, helper, trend, tone = "cyan" }) {
  const tones = {
    cyan: "from-cyan-500/18 via-cyan-400/10 to-white border-cyan-200/70",
    blue: "from-sky-500/18 via-sky-400/10 to-white border-sky-200/70",
    emerald: "from-emerald-500/18 via-emerald-400/10 to-white border-emerald-200/70",
  };
  const trendPositive = Number(trend || 0) >= 0;

  return (
    <div className={cx("rounded-[28px] border bg-gradient-to-br p-6 backdrop-blur-xl", tones[tone] || tones.cyan)}>
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-[11px] font-black uppercase tracking-[0.32em] text-slate-500">{title}</p>
          <p className="mt-4 text-3xl font-black tracking-tight text-slate-950">{value}</p>
        </div>
        {trend !== undefined ? (
          <div
            className={cx(
              "inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-black",
              trendPositive ? "bg-emerald-100 text-emerald-700" : "bg-rose-100 text-rose-700"
            )}
          >
            <span>{trendPositive ? "▲" : "▼"}</span>
            <span>{formatPercent(Math.abs(trend))}</span>
          </div>
        ) : null}
      </div>
      <p className="mt-5 text-sm text-slate-600">{helper}</p>
    </div>
  );
}

function SectionHeading({ eyebrow, title, description }) {
  return (
    <div>
      <div className="text-[10px] font-black uppercase tracking-[0.34em] text-cyan-600">{eyebrow}</div>
      <h2 className="mt-2 text-2xl font-black tracking-tight text-slate-950">{title}</h2>
      {description ? <p className="mt-2 text-sm text-slate-600">{description}</p> : null}
    </div>
  );
}

function CustomTooltip({ active, payload, label, formatter = money, labelFormatter = formatShortDate }) {
  if (!active || !payload?.length) return null;

  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-950/95 px-4 py-3 text-white shadow-2xl">
      <div className="text-[10px] font-black uppercase tracking-[0.28em] text-slate-400">{labelFormatter(label)}</div>
      <div className="mt-3 space-y-1.5">
        {payload.map((entry) => (
          <div key={entry.dataKey} className="flex items-center justify-between gap-4 text-sm">
            <span style={{ color: entry.color }}>{entry.name}</span>
            <span className="font-bold text-white">{formatter(entry.value)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

function DataTableCard({ title, description, columns, rows, emptyText = formatEmptyState() }) {
  return (
    <CardShell>
      <SectionHeading eyebrow="Reporte Especializado" title={formatLabel(title)} description={description} />
      <div className="mt-6 overflow-hidden rounded-[24px] border border-cyan-100 bg-white/70">
        <div
          className="grid border-b border-cyan-100 bg-cyan-50/70 px-5 py-4 text-[11px] font-black uppercase tracking-[0.24em] text-slate-600"
          style={{ gridTemplateColumns: `repeat(${columns.length}, minmax(0, 1fr))` }}
        >
          {columns.map((column) => (
            <span key={column.key}>{formatLabel(column.label || column.key)}</span>
          ))}
        </div>
        <div className="divide-y divide-cyan-50">
          {rows?.length ? (
            rows.slice(0, 6).map((row, index) => {
              const stableKey = [
                row.id,
                row.fecha,
                row.producto_id,
                row.cliente_id,
                row.factura_id,
                row.almacen_id,
                row.tarifa,
                row.cliente_nombre,
                row.producto_nombre,
                row.almacen_nombre,
                index,
              ]
                .filter((value) => value !== undefined && value !== null && value !== "")
                .join("-");

              return (
                <div
                  key={stableKey || `row-${index}`}
                  className="grid px-5 py-4 text-sm text-slate-700"
                  style={{ gridTemplateColumns: `repeat(${columns.length}, minmax(0, 1fr))` }}
                >
                  {columns.map((column) => (
                    <div key={column.key} className="pr-3">
                      {column.render
                        ? column.render(row[column.key], row)
                        : isCurrencyField(column.key)
                          ? formatCurrency(row[column.key])
                          : isDateField(column.key)
                            ? formatDate(row[column.key])
                            : String(row[column.key] ?? "—")}
                    </div>
                  ))}
                </div>
              );
            })
          ) : (
            <div className="px-5 py-10 text-sm text-slate-500">{emptyText}</div>
          )}
        </div>
      </div>
    </CardShell>
  );
}

function resolveFilterRange(filters) {
  if (filters.periodo === "RANGO") {
    return { desde: filters.desde, hasta: filters.hasta };
  }

  if (filters.periodo === "ESTE_MES") {
    const now = new Date();
    const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
    return { desde: firstDay.toISOString().slice(0, 10), hasta: todayString() };
  }

  if (filters.periodo === "ULTIMOS_7_DIAS") {
    return { desde: subDaysString(6), hasta: todayString() };
  }

  return { desde: todayString(), hasta: todayString() };
}

function exportCurrentView(report) {
  if (!report) return;

  const lines = [
    ["Resumen", ""],
    ["Periodo", report.periodo?.etiqueta || ""],
    ["Desde", report.periodo?.desde || ""],
    ["Hasta", report.periodo?.hasta || ""],
    ["Ventas netas", Number(report.resumen?.ventas_netas || 0)],
    ["Recaudacion real", Number(report.resumen?.recaudacion_real || 0)],
    ["Cuentas por cobrar", Number(report.resumen?.cuentas_por_cobrar || 0)],
    ["Impuestos recaudados", Number(report.resumen?.impuestos_recaudados || 0)],
    [""],
    ["Top productos", ""],
    ["Producto", "Cantidad vendida", "Total vendido"],
    ...(report.top_productos || []).map((item) => [
      item.producto_nombre,
      Number(item.cantidad_vendida || 0),
      Number(item.total_vendido || 0),
    ]),
    [""],
    ["Metodos de pago", ""],
    ["Metodo", "Transacciones", "Monto"],
    ...(report.metodos_pago || []).map((item) => [
      item.metodo_pago,
      Number(item.total_transacciones || 0),
      Number(item.monto || 0),
    ]),
  ];

  const content = lines
    .map((row) =>
      row
        .map((cell) => `"${String(cell ?? "").replaceAll('"', '""')}"`)
        .join(";")
    )
    .join("\n");

  const blob = new Blob(["\ufeff" + content], {
    type: "application/vnd.ms-excel;charset=utf-8;",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `reporte-dashboard-${report.periodo?.desde || todayString()}-${report.periodo?.hasta || todayString()}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

function readSessionJson(key, fallback) {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.sessionStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeSessionJson(key, value) {
  if (typeof window === "undefined") return;
  try {
    window.sessionStorage.setItem(key, JSON.stringify(value));
  } catch {
    // El almacenamiento en sesión es opcional; la pantalla debe seguir operando aunque falle la persistencia local.
  }
}

function RefreshBadge({ visible }) {
  return (
    <div
      className={cx(
        "pointer-events-none absolute right-0 top-0 z-20 rounded-full border border-cyan-200 bg-white/85 px-3 py-1.5 text-[10px] font-black uppercase tracking-[0.24em] text-cyan-700 shadow-sm backdrop-blur transition-all duration-300",
        visible ? "translate-y-0 opacity-100" : "-translate-y-2 opacity-0"
      )}
    >
      Actualizando...
    </div>
  );
}

export default function ReportesPage() {
  const [filters, setFilters] = useState(() =>
    readSessionJson(FILTER_CACHE_KEY, {
      periodo: "ULTIMOS_7_DIAS",
      desde: subDaysString(6),
      hasta: todayString(),
    })
  );
  const [state, setState] = useState(() => {
    const cached = readSessionJson(REPORT_CACHE_KEY, null);
    return {
      loading: !cached,
      refreshing: Boolean(cached),
      error: "",
      data: cached,
    };
  });
  const [advancedReports, setAdvancedReports] = useState(() => {
    const cached = readSessionJson(ADVANCED_REPORT_CACHE_KEY, null);
    return {
      loading: !cached,
      refreshing: Boolean(cached),
      data: cached || {},
    };
  });

  useEffect(() => {
    writeSessionJson(FILTER_CACHE_KEY, filters);
  }, [filters]);

  useEffect(() => {
    if (state.data) {
      writeSessionJson(REPORT_CACHE_KEY, state.data);
    }
  }, [state.data]);

  useEffect(() => {
    if (advancedReports.data && Object.keys(advancedReports.data).length > 0) {
      writeSessionJson(ADVANCED_REPORT_CACHE_KEY, advancedReports.data);
    }
  }, [advancedReports.data]);

  useEffect(() => {
    let cancelled = false;

    async function loadDashboard() {
      setState((prev) => ({ ...prev, loading: !prev.data, refreshing: Boolean(prev.data), error: "" }));
      try {
        const params = new URLSearchParams({ periodo: filters.periodo });
        if (filters.periodo === "RANGO") {
          params.set("desde", filters.desde);
          params.set("hasta", filters.hasta);
        }

        const response = await apiFetch(`/reportes/dashboard?${params.toString()}`);
        if (!cancelled) {
          setState({
            loading: false,
            refreshing: false,
            error: "",
            data: response?.data || null,
          });
        }
      } catch (error) {
        if (!cancelled) {
          setState((prev) => ({
            loading: false,
            refreshing: false,
            error: error?.message || "No se pudo cargar el dashboard de reportes.",
            data: prev.data,
          }));
        }
      }
    }

    loadDashboard();
    return () => {
      cancelled = true;
    };
  }, [filters]);

  useEffect(() => {
    let cancelled = false;

    async function loadAdvancedReports() {
      setAdvancedReports((prev) => ({
        loading: !Object.keys(prev.data || {}).length,
        refreshing: Boolean(Object.keys(prev.data || {}).length),
        data: prev.data || {},
      }));
      const range = resolveFilterRange(filters);

      const safeFetch = async (path) => {
        try {
          const response = await apiFetch(path);
          return response?.data ?? null;
        } catch {
          return null;
        }
      };

      const params = new URLSearchParams({
        desde: range.desde,
        hasta: range.hasta,
        anio: range.hasta.slice(0, 4),
        mes: range.hasta.slice(5, 7),
        limit: "10",
      });

      const data = {
        ventasMensuales: await safeFetch(`/reportes/ventas-mensuales?anio=${params.get("anio")}`),
        productosTop: await safeFetch(`/reportes/productos-top?limit=10`),
        inventarioMovimientos: await safeFetch(`/reportes/inventario?anio=${params.get("anio")}&mes=${params.get("mes")}`),
        cartera: await safeFetch(`/reportes/cartera`),
        ventasPorCliente: await safeFetch(`/reportes/ventas-por-cliente?desde=${params.get("desde")}&hasta=${params.get("hasta")}`),
        ventasPorVendedor: await safeFetch(`/reportes/ventas-por-vendedor?desde=${params.get("desde")}&hasta=${params.get("hasta")}`),
        ventasDiarias: await safeFetch(`/reportes/ventas/diarias`),
        ventasRango: await safeFetch(`/reportes/ventas/rango?desde=${params.get("desde")}&hasta=${params.get("hasta")}`),
        stockBajo: await safeFetch(`/reportes/inventario/stock-bajo`),
        valoracion: await safeFetch(`/reportes/inventario/valoracion`),
        clientesTop: await safeFetch(`/reportes/clientes/top?limit=10`),
        clientesCartera: await safeFetch(`/reportes/clientes/cartera`),
        cierre: await safeFetch(`/reportes/cierre?desde=${params.get("desde")}&hasta=${params.get("hasta")}`),
        facturas: await safeFetch(`/reportes/facturas`),
        stock: await safeFetch(`/reportes/stock`),
        auditoria: await safeFetch(`/reportes/auditoria`),
      };

      if (!cancelled) {
        setAdvancedReports({ loading: false, refreshing: false, data });
      }
    }

    loadAdvancedReports();
    return () => {
      cancelled = true;
    };
  }, [filters]);

  const report = state.data;
  const hasData = Boolean(report?.meta?.has_data);

  const categoryData = useMemo(
    () =>
      (report?.categorias || []).map((item, index) => ({
        ...item,
        fill: CHART_COLORS[index % CHART_COLORS.length],
      })),
    [report]
  );

  const vipChartData = useMemo(
    () =>
      [...(report?.top_clientes_vip || [])]
        .map((item) => ({
          ...item,
          cliente_corto:
            item.cliente_nombre?.length > 18 ? `${item.cliente_nombre.slice(0, 18)}...` : item.cliente_nombre,
        }))
        .reverse(),
    [report]
  );

  const paymentSummary = useMemo(
    () => (report?.metodos_pago || []).reduce((acc, item) => acc + Number(item.monto || 0), 0),
    [report]
  );
  const showInitialSkeleton = state.loading && !state.data;
  const showRefreshingOverlay = state.refreshing && Boolean(state.data);

  return (
    <div className="glass-card relative flex h-full flex-col overflow-hidden bg-[radial-gradient(circle_at_top_left,_rgba(6,182,212,0.22),_transparent_28%),radial-gradient(circle_at_top_right,_rgba(37,99,235,0.14),_transparent_26%),linear-gradient(180deg,rgba(240,253,255,0.9),rgba(248,250,252,0.96)_28%,rgba(255,255,255,0.98)_100%)]">
      <header className="shrink-0 border-b border-cyan-100/80 bg-white/40 px-6 py-6 backdrop-blur-xl md:px-10">
        <div className="flex flex-col gap-5 xl:flex-row xl:items-end xl:justify-between">
          <div>
            <div className="inline-flex rounded-full border border-cyan-200 bg-cyan-100/80 px-4 py-1.5 text-[11px] font-black uppercase tracking-[0.32em] text-cyan-700">
              Data Intelligence
            </div>
            <h1 className="mt-4 text-3xl font-black tracking-tight text-slate-950">Panel Ejecutivo de Reportes</h1>
            <p className="mt-2 max-w-3xl text-sm text-slate-600">
              Panorama corporativo con información contable, comercial y operativa lista para análisis ejecutivo.
            </p>
          </div>

          <div className="flex flex-col gap-3 xl:items-end">
            <div className="flex flex-wrap gap-2">
              {PRESET_OPTIONS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  onClick={() =>
                    setFilters((prev) => ({
                      ...prev,
                      periodo: option.value,
                      desde: option.value === "RANGO" ? prev.desde : prev.desde,
                      hasta: option.value === "RANGO" ? prev.hasta : prev.hasta,
                    }))
                  }
                  className={cx(
                    "rounded-full border px-4 py-2 text-sm font-bold transition-all",
                    filters.periodo === option.value
                      ? "border-cyan-500 bg-cyan-500 text-white shadow-lg shadow-cyan-500/30"
                      : "border-white/70 bg-white/70 text-slate-700 hover:border-cyan-200 hover:text-cyan-700"
                  )}
                >
                  {option.label}
                </button>
              ))}
            </div>

            {filters.periodo === "RANGO" ? (
              <div className="flex flex-wrap items-center gap-3 rounded-[22px] border border-cyan-100 bg-white/65 px-4 py-3 shadow-sm backdrop-blur-xl">
                <label className="text-xs font-black uppercase tracking-[0.24em] text-slate-500">Desde</label>
                <input
                  type="date"
                  value={filters.desde}
                  onChange={(event) => setFilters((prev) => ({ ...prev, desde: event.target.value }))}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-cyan-400"
                />
                <label className="text-xs font-black uppercase tracking-[0.24em] text-slate-500">Hasta</label>
                <input
                  type="date"
                  value={filters.hasta}
                  onChange={(event) => setFilters((prev) => ({ ...prev, hasta: event.target.value }))}
                  className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 outline-none focus:border-cyan-400"
                />
              </div>
            ) : null}

            <button
              type="button"
              onClick={() => exportCurrentView(report)}
              disabled={!report}
              className="inline-flex items-center gap-2 rounded-full border border-slate-900 bg-slate-950 px-4 py-2.5 text-sm font-black text-white transition hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <span>Descargar Reporte</span>
            </button>
          </div>
        </div>
      </header>

      <div className="relative flex-1 overflow-y-auto px-6 py-6 md:px-10">
        <RefreshBadge visible={showRefreshingOverlay} />
        {showInitialSkeleton ? (
          <ReportSkeleton />
        ) : state.error ? (
          <CardShell className="border-rose-200 bg-rose-50/80 text-rose-700">
            <p className="text-sm font-semibold">{state.error}</p>
          </CardShell>
        ) : !hasData ? (
          <CardShell className="flex min-h-[420px] items-center justify-center bg-[linear-gradient(135deg,rgba(236,254,255,0.95),rgba(255,255,255,0.92))] text-center">
            <div className="max-w-xl">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-cyan-100 text-cyan-700">
                <span className="text-2xl">∅</span>
              </div>
              <h2 className="mt-6 text-2xl font-black text-slate-950">No hay transacciones en este periodo</h2>
              <p className="mt-3 text-sm text-slate-600">
                Ajusta el filtro global o selecciona un rango diferente para visualizar actividad comercial.
              </p>
            </div>
          </CardShell>
        ) : (
          <div className={cx("grid gap-6 transition-all duration-300", showRefreshingOverlay ? "scale-[0.995] opacity-90" : "scale-100 opacity-100")}>
            <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
              <MetricCard
                title="Total Ventas"
                value={money(report.resumen?.ventas_netas)}
                helper={`Comparado contra ${report.periodo?.comparativo_desde || "—"} a ${report.periodo?.comparativo_hasta || "—"}.`}
                trend={report.resumen?.tendencia_ventas_pct}
                tone="cyan"
              />
              <MetricCard
                title="Cuentas por Cobrar"
                value={money(report.resumen?.cuentas_por_cobrar)}
                helper={`${report.resumen?.total_facturas || 0} facturas dentro del rango seleccionado.`}
                tone="blue"
              />
              <MetricCard
                title="Impuestos Recaudados"
                value={money(report.resumen?.impuestos_recaudados)}
                helper={`${report.impuestos?.length || 0} tarifas de IVA acumuladas en el periodo.`}
                tone="emerald"
              />
            </div>

            <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1.5fr_0.95fr]">
              <CardShell>
                <SectionHeading
                  eyebrow="Serie Temporal"
                  title="Rendimiento de Ventas Diarias"
                  description="Últimos 30 días con ventas netas y devoluciones para detectar aceleración o caída del flujo comercial."
                />
                <MeasuredChart height={340} className="min-h-[340px]">
                  {({ width, height }) => (
                    <LineChart width={width} height={height} data={report.serie_temporal || []}>
                      <CartesianGrid stroke="#bae6fd" strokeDasharray="3 3" />
                      <XAxis dataKey="fecha" tickFormatter={formatShortDate} stroke="#0f766e" tick={{ fontSize: 12 }} />
                      <YAxis tickFormatter={formatCompactMoney} stroke="#0f766e" tick={{ fontSize: 12 }} />
                      <Tooltip
                        content={
                          <CustomTooltip
                            formatter={money}
                            labelFormatter={formatShortDate}
                          />
                        }
                      />
                      <Line
                        type="monotone"
                        dataKey="ventas_netas"
                        name="Ventas netas"
                        stroke="#06b6d4"
                        strokeWidth={3}
                        dot={{ r: 2.5, fill: "#0891b2" }}
                        activeDot={{ r: 5 }}
                      />
                      <Line
                        type="monotone"
                        dataKey="valor_notas_credito"
                        name="Notas crédito"
                        stroke="#2563eb"
                        strokeWidth={2}
                        dot={false}
                      />
                    </LineChart>
                  )}
                </MeasuredChart>
              </CardShell>

              <CardShell className="bg-[linear-gradient(180deg,rgba(15,23,42,0.96),rgba(2,8,23,0.98))] text-white">
                <SectionHeading
                  eyebrow="Cash Flow"
                  title="Métodos de Pago"
                  description={`Distribución real de ${money(paymentSummary)} cobrados en el rango activo.`}
                />
                <MeasuredChart height={340} className="min-h-[340px]">
                  {({ width, height }) => (
                    <PieChart width={width} height={height}>
                      <Pie
                        data={report.metodos_pago || []}
                        dataKey="monto"
                        nameKey="metodo_pago"
                        innerRadius={74}
                        outerRadius={118}
                        paddingAngle={4}
                      >
                        {(report.metodos_pago || []).map((entry, index) => (
                          <Cell key={`${entry.metodo_pago}-${index}`} fill={CHART_COLORS[index % CHART_COLORS.length]} />
                        ))}
                      </Pie>
                      <Legend wrapperStyle={{ color: "#cbd5e1", fontSize: 12 }} />
                      <Tooltip content={<CustomTooltip formatter={money} labelFormatter={(value) => value} />} />
                    </PieChart>
                  )}
                </MeasuredChart>
              </CardShell>
            </div>

            <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1fr_1.15fr]">
              <CardShell>
                <SectionHeading
                  eyebrow="Categorías"
                  title="Participación por Categoría de Producto"
                  description="Peso de cada categoría sobre los ingresos del periodo filtrado."
                />
                <MeasuredChart height={320} className="min-h-[320px]">
                  {({ width, height }) => (
                    <PieChart width={width} height={height}>
                      <Pie data={categoryData} dataKey="total_vendido" nameKey="categoria" innerRadius={58} outerRadius={112}>
                        {categoryData.map((entry, index) => (
                          <Cell key={`${entry.categoria || "categoria"}-${entry.total_vendido || 0}-${index}`} fill={entry.fill} />
                        ))}
                      </Pie>
                      <Legend wrapperStyle={{ fontSize: 12 }} />
                      <Tooltip content={<CustomTooltip formatter={money} labelFormatter={(value) => value} />} />
                    </PieChart>
                  )}
                </MeasuredChart>
              </CardShell>

              <CardShell>
                <SectionHeading
                  eyebrow="Clientes VIP"
                  title="Top 5 Clientes VIP"
                  description="Ranking por valor facturado para identificar concentración y cuentas estratégicas."
                />
                <MeasuredChart height={320} className="min-h-[320px]">
                  {({ width, height }) => (
                    <BarChart width={width} height={height} data={vipChartData} layout="vertical" margin={{ top: 4, right: 20, left: 10, bottom: 4 }}>
                      <CartesianGrid stroke="#e0f2fe" strokeDasharray="3 3" horizontal={false} />
                      <XAxis type="number" tickFormatter={formatCompactMoney} stroke="#0f766e" tick={{ fontSize: 12 }} />
                      <YAxis dataKey="cliente_corto" type="category" width={120} stroke="#0f766e" tick={{ fontSize: 12 }} />
                      <Tooltip content={<CustomTooltip formatter={money} labelFormatter={(value) => value} />} />
                      <Bar dataKey="total_facturado" name="Total facturado" radius={[0, 14, 14, 0]} fill="#06b6d4" />
                    </BarChart>
                  )}
                </MeasuredChart>
              </CardShell>
            </div>

            <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1.05fr_0.95fr]">
              <CardShell>
                <SectionHeading
                  eyebrow="Top Movers"
                  title="Top 5 Productos"
                  description="Productos más vendidos por cantidad, con lectura inmediata de su impacto en ingresos."
                />
                <div className="mt-6 overflow-hidden rounded-[24px] border border-cyan-100 bg-white/70">
                  <div className="grid grid-cols-[1.7fr_0.7fr_0.8fr] border-b border-cyan-100 bg-cyan-50/70 px-5 py-4 text-[11px] font-black uppercase tracking-[0.24em] text-slate-600">
                    <span>Producto</span>
                    <span>Cantidad</span>
                    <span>Total</span>
                  </div>
                  <div className="divide-y divide-cyan-50">
                    {(report.top_productos || []).map((item, index) => (
                      <div key={`${item.producto_id || "producto"}-${item.producto_nombre || "sin-nombre"}-${index}`} className="grid grid-cols-[1.7fr_0.7fr_0.8fr] px-5 py-4 text-sm text-slate-700">
                        <div>
                          <p className="font-bold text-slate-900">{item.producto_nombre}</p>
                          <p className="mt-1 text-xs text-slate-500">{item.categoria}</p>
                        </div>
                        <div className="font-bold text-slate-900">{item.cantidad_vendida}</div>
                        <div className="font-bold text-cyan-700">{money(item.total_vendido)}</div>
                      </div>
                    ))}
                  </div>
                </div>
              </CardShell>

              <CardShell>
                <SectionHeading
                  eyebrow="IVA"
                  title="Desglose de Impuestos"
                  description="Lectura por tarifa para seguimiento contable del IVA generado."
                />
                <div className="mt-6 space-y-4">
                  {(report.impuestos || []).map((item, index) => (
                    <div key={`${item.tarifa || 0}-${item.base_gravable || 0}-${index}`} className="rounded-[24px] border border-cyan-100 bg-cyan-50/50 p-4">
                      <div className="flex items-center justify-between gap-3">
                        <div>
                          <p className="text-sm font-black text-slate-900">IVA {Number(item.tarifa).toFixed(0)}%</p>
                          <p className="mt-1 text-xs text-slate-500">Base gravable {money(item.base_gravable)}</p>
                        </div>
                        <p className="text-lg font-black text-cyan-700">{money(item.iva_generado)}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </CardShell>
            </div>

            <div className="rounded-[28px] border border-cyan-100/70 bg-white/60 p-6 shadow-[0_24px_60px_-30px_rgba(8,145,178,0.35)] backdrop-blur-xl">
              <SectionHeading
                eyebrow="Centro Analítico"
                title="Reportes especializados conectados al backend"
                description="Estas vistas consumen los endpoints analíticos complementarios del sistema para auditoría, cartera, vendedores, inventario y cierre."
              />

              {advancedReports.loading ? (
                <div className="mt-6 text-sm text-slate-500">Sincronizando reportes especializados...</div>
              ) : (
                <div className="mt-6 grid gap-6">
                  <div className="grid grid-cols-1 gap-4 xl:grid-cols-4">
                    <MetricCard
                      title="Ventas del día"
                      value={money(advancedReports.data.ventasDiarias?.total_ventas)}
                      helper={`${advancedReports.data.ventasDiarias?.total_facturas || 0} facturas hoy.`}
                      tone="cyan"
                    />
                    <MetricCard
                      title="Valor inventario"
                      value={money(advancedReports.data.valoracion?.valor_global)}
                      helper={`${advancedReports.data.stockBajo?.length || 0} alertas de stock bajo.`}
                      tone="blue"
                    />
                    <MetricCard
                      title="Clientes top"
                      value={String(advancedReports.data.clientesTop?.length || 0)}
                      helper="Ranking activo de clientes con mayor gasto."
                      tone="emerald"
                    />
                    <MetricCard
                      title="Eventos auditoría"
                      value={String(advancedReports.data.auditoria?.length || 0)}
                      helper="Últimos movimientos trazados por el sistema."
                      tone="blue"
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
                    <DataTableCard
                      title="Ventas por cliente"
                      description="Consolidado comercial por cliente en el periodo seleccionado."
                      columns={[
                        { key: "cliente_nombre", label: "Cliente" },
                        { key: "total_facturas", label: "Facturas" },
                        { key: "total_ventas", label: "Ventas", render: (value) => money(value) },
                      ]}
                      rows={advancedReports.data.ventasPorCliente || []}
                    />
                    <DataTableCard
                      title="Ventas por vendedor"
                      description="Desempeño comercial por responsable de venta."
                      columns={[
                        { key: "vendedor_nombre", label: "Vendedor" },
                        { key: "total_facturas", label: "Facturas" },
                        { key: "total_ventas", label: "Ventas", render: (value) => money(value) },
                      ]}
                      rows={advancedReports.data.ventasPorVendedor || []}
                    />
                    <DataTableCard
                      title="Ventas por rango"
                      description="Comparativo diario de facturación dentro del rango analizado."
                      columns={[
                        { key: "fecha", label: "Fecha", render: (value) => formatShortDate(value) },
                        { key: "total_facturas", label: "Facturas" },
                        { key: "total_ventas", label: "Ventas", render: (value) => money(value) },
                      ]}
                      rows={advancedReports.data.ventasRango || []}
                    />
                    <DataTableCard
                      title="Cartera pendiente"
                      description="Seguimiento a cartera vigente y vencida por cliente."
                      columns={[
                        { key: "cliente_nombre", label: "Cliente" },
                        { key: "saldo_total", label: "Saldo", render: (value, row) => money(value ?? row.saldo_pendiente) },
                        { key: "max_dias_mora", label: "Mora" },
                      ]}
                      rows={advancedReports.data.clientesCartera || advancedReports.data.cartera || []}
                    />
                    <DataTableCard
                      title="Movimientos de inventario"
                      description="Trazabilidad de entradas, salidas y ajustes de inventario."
                      columns={[
                        { key: "fecha_movimiento", label: "Fecha", render: (value) => value ? new Intl.DateTimeFormat("es-CO", { dateStyle: "medium" }).format(new Date(value)) : "—" },
                        { key: "tipo", label: "Tipo" },
                        { key: "cantidad", label: "Cantidad" },
                      ]}
                      rows={advancedReports.data.inventarioMovimientos || []}
                    />
                    <DataTableCard
                      title="Productos top"
                      description="Productos con mayor aporte al ingreso operativo."
                      columns={[
                        { key: "producto_nombre", label: "Producto" },
                        { key: "total_unidades_vendidas", label: "Unidades", render: (value, row) => value ?? row.cantidad_vendida ?? "—" },
                        { key: "total_vendido", label: "Ventas", render: (value) => money(value) },
                      ]}
                      rows={advancedReports.data.productosTop || []}
                    />
                    <DataTableCard
                      title="Stock actual / bajo"
                      description="Disponibilidad actual y alertas de inventario crítico."
                      columns={[
                        { key: "producto_nombre", label: "Producto", render: (value, row) => value || row.nombre || "—" },
                        { key: "almacen_nombre", label: "Almacén" },
                        { key: "stock_actual", label: "Stock" },
                      ]}
                      rows={advancedReports.data.stockBajo || advancedReports.data.stock || []}
                    />
                    <DataTableCard
                      title="Facturas resumidas"
                      description="Relación resumida de facturación emitida."
                      columns={[
                        { key: "cliente_nombre", label: "Cliente" },
                        { key: "estado", label: "Estado" },
                        { key: "total", label: "Total", render: (value) => money(value) },
                      ]}
                      rows={advancedReports.data.facturas || []}
                    />
                    <DataTableCard
                      title="Auditoría"
                      description="Trazabilidad de eventos operativos y de seguridad."
                      columns={[
                        { key: "fecha_generado", label: "Fecha", render: (value) => value ? new Intl.DateTimeFormat("es-CO", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value)) : "—" },
                        { key: "tipo_reporte", label: "Entidad" },
                        { key: "descripcion", label: "Descripción" },
                      ]}
                      rows={advancedReports.data.auditoria || []}
                    />
                    <DataTableCard
                      title="Clientes top"
                      description="Clientes con mayor participación en la facturación."
                      columns={[
                        { key: "cliente_nombre", label: "Cliente" },
                        { key: "total_facturas", label: "Facturas" },
                        { key: "total_gastado", label: "Gasto", render: (value) => money(value) },
                      ]}
                      rows={advancedReports.data.clientesTop || []}
                    />
                  </div>

                  <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
                    <CardShell>
                      <SectionHeading eyebrow="Ventas mensuales" title="Histórico mensual" description="Comportamiento mensual de la facturación neta." />
                      <div className="mt-4 space-y-3">
                        {(advancedReports.data.ventasMensuales || []).slice(0, 5).map((item, index) => (
                          <div key={`${item.mes || "mes"}-${item.ventas_netas || item.total_ventas || item.venta_neta || 0}-${index}`} className="flex items-center justify-between rounded-2xl border border-cyan-100 bg-cyan-50/50 px-4 py-3">
                            <div className="text-sm font-bold text-slate-900">{item.mes}</div>
                            <div className="text-sm font-black text-cyan-700">{money(item.ventas_netas || item.total_ventas || item.venta_neta)}</div>
                          </div>
                        ))}
                      </div>
                    </CardShell>

                    <CardShell>
                      <SectionHeading eyebrow="Valoración" title="Inventario valorizado" description="Lectura contable del valor del inventario por almacén." />
                      <div className="mt-4 text-3xl font-black text-slate-950">{money(advancedReports.data.valoracion?.valor_global)}</div>
                      <div className="mt-4 space-y-3">
                        {(advancedReports.data.valoracion?.por_almacen || []).slice(0, 4).map((item, index) => (
                          <div key={`${item.almacen_id || "almacen"}-${item.almacen_nombre || "sin-nombre"}-${index}`} className="flex items-center justify-between rounded-2xl border border-cyan-100 bg-white/80 px-4 py-3">
                            <div className="text-sm font-bold text-slate-900">{item.almacen_nombre}</div>
                            <div className="text-sm font-black text-cyan-700">{money(item.valor_total_inventario)}</div>
                          </div>
                        ))}
                      </div>
                    </CardShell>

                    <CardShell>
                      <SectionHeading eyebrow="Cierre" title="Consolidado contable" description="Resumen financiero para revisión previa al cierre de periodo." />
                      <div className="mt-4 space-y-3 text-sm text-slate-700">
                        <div className="flex justify-between"><span>Venta neta</span><strong>{money(advancedReports.data.cierre?.resumen?.venta_neta)}</strong></div>
                        <div className="flex justify-between"><span>Recaudación</span><strong>{money(advancedReports.data.cierre?.resumen?.recaudacion_total)}</strong></div>
                        <div className="flex justify-between"><span>Cartera</span><strong>{money(advancedReports.data.cierre?.resumen?.cartera_pendiente)}</strong></div>
                        <div className="flex justify-between"><span>Impuestos netos</span><strong>{money(advancedReports.data.cierre?.resumen?.impuestos_neto)}</strong></div>
                      </div>
                    </CardShell>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
