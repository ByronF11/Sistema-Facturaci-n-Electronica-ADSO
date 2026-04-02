/**
 * @file page.js
 * @description Vista principal del dashboard.
 * Consolida métricas operativas, actividad reciente y accesos rápidos para el usuario autenticado.
 */

"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { apiFetch } from "@/lib/api";
import { decodeAccessToken } from "@/lib/auth";
import Link from "next/link";
import { useRouter } from "next/navigation";
import AnalyticsDashboard from "./AnalyticsDashboard";
import { formatBusinessMessage, formatCurrency, formatEmptyState, formatLabel } from "@/utils/uiFormatters";

export default function DashboardPage() {
  const router = useRouter();
  const [state, setState] = useState({
    loading: true,
    error: "",
    data: null,
  });
  const [recentActivity, setRecentActivity] = useState([]);

  const [currentUser, setCurrentUser] = useState({ id: null, rol: "" });
  const [refreshingAudit, setRefreshingAudit] = useState(false);
  const [userCounts, setUserCounts] = useState({ activos: 0, inactivos: 0, enabled: false });

  const [toast, setToast] = useState(null);

  const [showMasterModal, setShowMasterModal] = useState(false);
  const [masterActionTarget, setMasterActionTarget] = useState("");
  const [masterActionMeta, setMasterActionMeta] = useState(null);

  const showToast = (message, type = "success") => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  };

  const formatRelativeTime = useCallback((value) => {
    if (!value) return "Sin fecha";
    const date = new Date(String(value).replace(" ", "T"));
    if (Number.isNaN(date.getTime())) return "Sin fecha";

    const diffMs = Date.now() - date.getTime();
    const future = diffMs < 0;
    const absMinutes = Math.round(Math.abs(diffMs) / 60000);

    if (absMinutes < 1) return future ? "En instantes" : "Hace instantes";
    if (absMinutes < 60) return future ? `En ${absMinutes} min` : `Hace ${absMinutes} min`;

    const absHours = Math.round(absMinutes / 60);
    if (absHours < 24) return future ? `En ${absHours} h` : `Hace ${absHours} h`;

    const absDays = Math.round(absHours / 24);
    return future ? `En ${absDays} d` : `Hace ${absDays} d`;
  }, []);

  const normalizeEntityLabel = useCallback((item) => {
    const raw = String(item?.entidad || item?.tipo_reporte || "sistema").trim().toLowerCase();
    const entityMap = {
      auth: "Autenticación",
      seguridad: "Seguridad",
      rol: "Seguridad",
      permiso: "Seguridad",
      rol_permiso: "Seguridad",
      usuario_rol: "Seguridad",
      usuario: "Usuarios",
      cliente: "Clientes",
      producto: "Productos",
      producto_stock: "Inventario",
      almacen: "Almacenes",
      factura: "Facturación",
      detalle_factura: "Facturación",
      pago: "Pagos",
      nota_credito: "Notas crédito",
      cierre_mensual: "Cierre mensual",
      sesion_caja: "Ventas",
      ventas: "Ventas",
      credito: "Notas crédito",
      cierre: "Cierre mensual",
      tesoreria: "Pagos",
      precios: "Productos",
    };

    return entityMap[raw] || raw.charAt(0).toUpperCase() + raw.slice(1);
  }, []);

  const normalizeActionLabel = useCallback((item) => {
    if (item?.descripcion) return item.descripcion;

    const raw = String(item?.accion || item?.tipo_reporte || "actividad").trim().toUpperCase();
    const actionMap = {
      CREAR: "Creación de registro",
      ACTUALIZAR: "Actualización de registro",
      ELIMINAR_FISICO: "Eliminación física",
      DESACTIVAR: "Desactivación",
      INACTIVAR: "Inactivación",
      CAMBIAR_ESTADO: "Cambio de estado",
      APERTURA_CAJA: "Apertura de caja",
      CIERRE_CAJA: "Cierre de caja",
      CIERRE_MENSUAL: "Cierre mensual",
      CERRAR_PERIODO: "Cierre de periodo",
      GENERAR_NOTA_CREDITO: "Generación de nota crédito",
      REGISTRAR_PAGO: "Registro de pago",
      AJUSTE_STOCK: "Ajuste de stock",
      TRASLADO_STOCK: "Traslado de stock",
      CONFIRMAR: "Confirmación",
      ANULAR: "Anulación",
      RECAUDAR: "Recaudo",
      SECURITY_AUDIT: "Revisión de seguridad",
      SECURITY_LOGIN_SUCCESS: "Inicio de sesión exitoso",
      SECURITY_LOGIN_FAILURE: "Intento de acceso fallido",
    };

    return actionMap[raw] || raw.replaceAll("_", " ").toLowerCase().replace(/^\w/, (letter) => letter.toUpperCase());
  }, []);

  const actionBadgeTone = useCallback((item) => {
    const action = String(item?.accion || item?.tipo_reporte || "").toUpperCase();
    if (action.includes("SECURITY")) return "bg-violet-50 text-violet-700";
    if (action.includes("CIERRE") || action.includes("ANULAR")) return "bg-rose-50 text-rose-700";
    if (action.includes("PAGO") || action.includes("RECAUDAR")) return "bg-emerald-50 text-emerald-700";
    if (action.includes("STOCK") || action.includes("TRASLADO")) return "bg-amber-50 text-amber-700";
    return "bg-blue-50 text-blue-700";
  }, []);

  const loadData = useCallback(async (isManual = false, options = {}) => {
    const { includeAudit = false, includeUsers = false } = options;
    if (isManual) setRefreshingAudit(true);
    try {
      const requests = [apiFetch("/reportes/dashboard/totales")];
      if (includeUsers) {
        requests.push(apiFetch("/usuarios"));
      }
      if (includeAudit) {
        requests.push(apiFetch("/reportes/auditoria?limit=8"));
      }

      const results = await Promise.all(requests);
      const response = results[0];
      const usersRes = includeUsers ? results[1] : null;
      const auditRes = includeAudit ? results[results.length - 1] : null;

      const users = usersRes?.data?.items ?? usersRes?.data ?? usersRes ?? [];
      const list = Array.isArray(users) ? users : [];
      const auditRows = Array.isArray(auditRes?.data) ? auditRes.data : [];

      const counts = includeUsers
        ? {
          activos: list.filter((u) => u.activo).length,
          inactivos: list.filter((u) => !u.activo).length,
          enabled: true,
        }
        : {
          activos: 0,
          inactivos: 0,
          enabled: false,
        };

      setUserCounts(counts);
      if (includeAudit) {
        setRecentActivity(auditRows);
      }
      setState({ loading: false, error: "", data: response?.data || null });

      if (isManual) {
        showToast("Datos actualizados en tiempo real", "success");
        router.refresh();
      }
    } catch (err) {
      setState({
        loading: false,
        error:
          err?.status === 401
            ? "Tu sesión expiró. Ingresa nuevamente."
            : formatBusinessMessage(err?.message, "No fue posible cargar el panel principal."),
        data: null,
      });
    } finally {
      setState((prev) => ({ ...prev, loading: false }));
      if (isManual) setRefreshingAudit(false);
    }
  }, [router]);

  useEffect(() => {
    const payload = decodeAccessToken();
    const initialRole = String(payload?.rol || payload?.role || "").trim().toUpperCase();
    const canViewUsers = ["SUPERUSUARIO", "ADMIN", "AUDITOR"].includes(initialRole);
    if (payload) {
      const rawId = payload.id || payload.sub || null;
      setCurrentUser({ id: rawId, rol: initialRole });
    }

    loadData(false, {
      includeAudit: initialRole === "SUPERUSUARIO",
      includeUsers: canViewUsers,
    });
  }, [loadData]);

  const isSuperUser = currentUser.rol === "SUPERUSUARIO";

  const metrics = useMemo(() => {
    if (!state.data || typeof state.data !== "object") return [];

    const { ventas_30_dias, clientes, productos, inventario } = state.data;
    const items = [];

    if (ventas_30_dias) {
      items.push({
        key: "Total Ventas (30d)",
        value: ventas_30_dias.total_ventas,
        isCurrency: true,
        href: "/facturas",
      });
      items.push({
        key: "Facturas Emitidas",
        value: ventas_30_dias.total_facturas,
        isCurrency: false,
        href: "/facturas",
      });
    }

    if (productos) {
      items.push({
        key: "Productos Activos",
        value: productos.total_productos,
        isCurrency: false,
        href: "/productos",
      });
    }

    if (inventario) {
      items.push({
        key: "Valor Inventario",
        value: inventario.valor_inventario,
        isCurrency: true,
        href: "/inventario",
      });
    }

    if (clientes) {
      items.push({
        key: "Clientes Activos",
        value: clientes.total_clientes,
        isCurrency: false,
        colorClass: "text-emerald-600",
        href: "/clientes",
      });
      if (clientes.total_inactivos !== undefined) {
        items.push({
          key: "Clientes Inactivos",
          value: clientes.total_inactivos,
          isCurrency: false,
          colorClass: "text-amber-500",
          href: "/clientes?status=inactivo",
        });
      }
    }

    if (userCounts.enabled) {
      items.push({
        key: "Usuarios Activos",
        value: userCounts.activos,
        isCurrency: false,
        colorClass: "text-emerald-600",
        href: "/usuarios",
      });
      items.push({
        key: "Usuarios Inactivos",
        value: userCounts.inactivos,
        isCurrency: false,
        colorClass: "text-amber-500",
        href: "/usuarios",
      });
    }

    return items;
  }, [state.data, userCounts]);

  const handleMasterAction = (action) => {
    if (action === "Cierre de Periodo") {
      setMasterActionMeta(null);
      setShowMasterModal(false);
      router.push("/dashboard/cierre-mensual");
      return;
    }
  };

  return (
    <div className="glass-card relative flex h-full w-full flex-col overflow-hidden">
      <header className="z-10 shrink-0 border-b border-slate-200/60 bg-white/40 px-6 py-6 backdrop-blur-xl transition-shadow md:px-10">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="pill w-fit bg-slate-900/10 text-slate-700">
              {isSuperUser ? "Panel de Control Maestro" : "Vista General"}
            </div>
            <h1 className="mt-4 text-2xl font-semibold text-slate-900 md:text-3xl">
              {isSuperUser ? "Escritorio de Superusuario" : "Dashboard Principal"}
            </h1>
            <p className="mt-2 text-sm text-slate-600">
              {isSuperUser
                ? "Supervisión total y gestión de seguridad del sistema."
                : "Resumen general del estado de tu negocio."}
            </p>
          </div>
          {isSuperUser && (
            <div className="flex gap-2">
              <button
                onClick={() => router.push("/usuarios")}
                className="cta-button bg-slate-900 text-white hover:bg-slate-800 flex items-center gap-2"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2"
                    d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
                  />
                </svg>
                Gestionar Permisos
              </button>
            </div>
          )}
        </div>
      </header>

      <div className="flex-1 flex flex-col gap-8 overflow-y-auto px-6 py-4 md:px-10 md:py-8">
        <section>
          {!state.loading ? (
            <div className="grid gap-4 md:grid-cols-3 xl:grid-cols-4">
              {metrics.map(({ key, value, isCurrency, colorClass, href }) => {
                const numValue = Number(value) || 0;
                const formattedValue = isCurrency ? formatCurrency(numValue) : new Intl.NumberFormat("es-CO").format(numValue);

                return (
                  <Link
                    href={href || "#"}
                    key={key}
                    className="group rounded-2xl border border-slate-200 bg-white/70 px-6 py-5 shadow-sm transition-all hover:shadow-lg hover:-translate-y-1 hover:border-emerald-300 relative overflow-hidden"
                  >
                    <div className="absolute top-0 right-0 p-2 opacity-0 group-hover:opacity-100 transition-opacity">
                      <svg className="w-4 h-4 text-emerald-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth="2"
                          d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"
                        />
                      </svg>
                    </div>
                    <p className="text-[10px] uppercase font-bold tracking-widest text-slate-400 mb-1">{formatLabel(key)}</p>
                    <p className={`text-2xl font-black tracking-tight ${colorClass || "text-slate-900"}`}>
                      {formattedValue}
                    </p>
                    <div className="mt-4 flex items-center text-[10px] font-bold text-slate-400 group-hover:text-emerald-600 transition-colors">
                      VER DETALLES{" "}
                      <svg className="ml-1 w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M9 5l7 7-7 7" />
                      </svg>
                    </div>
                  </Link>
                );
              })}
            </div>
          ) : (
            <p className="text-sm text-slate-500">Sincronizando métricas en tiempo real...</p>
          )}
        </section>

        <section className="animate-in fade-in slide-in-from-bottom-5 duration-700">
          <AnalyticsDashboard />
        </section>

        {isSuperUser && (
          <section className="animate-in fade-in slide-in-from-bottom-5 duration-700">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                <span
                  className={`w-2 h-2 bg-rose-500 rounded-full ${refreshingAudit ? "animate-ping" : "animate-pulse"}`}
                ></span>
                Actividad Reciente en el Sistema
              </h3>
              <button
                onClick={() => loadData(true, { includeAudit: true, includeUsers: true })}
                disabled={refreshingAudit}
                className="text-[10px] font-black uppercase tracking-widest px-3 py-1.5 rounded-lg border border-slate-200 text-slate-500 hover:bg-white hover:text-emerald-600 transition-all flex items-center gap-2 disabled:opacity-50"
              >
                <svg
                  className={`w-3 h-3 ${refreshingAudit ? "animate-spin" : ""}`}
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="3"
                    d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
                  />
                </svg>
                {refreshingAudit ? "Refrescando..." : "Refrescar"}
              </button>
            </div>
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-500 uppercase">
                  <tr>
                    <th className="px-6 py-3">Usuario</th>
                    <th className="px-6 py-3">Acción</th>
                    <th className="px-6 py-3">Entidad</th>
                    <th className="px-6 py-3">Fecha</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(recentActivity.length ? recentActivity : []).map((log) => (
                    <tr
                      key={log.id}
                      className={`hover:bg-slate-50 transition-colors ${refreshingAudit ? "opacity-30 blur-[1px]" : ""}`}
                    >
                      <td className="px-6 py-4 font-medium text-slate-900">
                        {log.usuario_nombre || log.usuario_email || "Sistema"}
                      </td>
                      <td className="px-6 py-4 text-slate-600">
                        <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold ${actionBadgeTone(log)}`}>
                          {normalizeActionLabel(log)}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-slate-500">{normalizeEntityLabel(log)}</td>
                      <td className="px-6 py-4 text-slate-400 font-mono text-xs">
                        {refreshingAudit ? "Actualizando..." : formatRelativeTime(log.fecha_generado)}
                      </td>
                    </tr>
                  ))}
                  {!recentActivity.length ? (
                    <tr>
                      <td colSpan="4" className="px-6 py-8 text-center text-sm text-slate-500">
                        {formatEmptyState("No se encontraron movimientos recientes para el contexto consultado.")}
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
          </section>
        )}

        <section className="grid gap-6 md:grid-cols-2">
          <div className="rounded-2xl border border-slate-200 bg-white/50 p-6 shadow-sm">
            <h3 className="text-lg font-semibold text-slate-900">Acciones Operativas</h3>
            <p className="mt-2 text-sm text-slate-600">Flujo recomendado para el registro correcto del negocio.</p>
            <div className="mt-5 flex flex-wrap gap-3">
              {[
                {
                  name: "Caja/Ventas",
                  // Fondo azul sólido, texto negro forzado, sombra azul sutil que crece al hover
                  color: "bg-blue-400 border-blue-500 shadow-blue-500/20 hover:bg-blue-500 hover:shadow-blue-500/50",
                  href: "/facturas",
                },
                {
                  name: "Inventario",
                  // Fondo naranja sólido, texto negro forzado, sombra naranja
                  color:
                    "bg-amber-400 border-amber-500 shadow-amber-500/20 hover:bg-amber-500 hover:shadow-amber-500/50",
                  href: "/inventario",
                },
                {
                  name: "Reportes",
                  // Fondo morado sólido, texto negro forzado, sombra morada
                  color:
                    "bg-purple-400 border-purple-500 shadow-purple-500/20 hover:bg-purple-500 hover:shadow-purple-500/50",
                  href: "/reportes",
                },
              ].map((item) => (
                <Link
                  key={item.name}
                  href={item.href}
                  className={`cursor-pointer rounded-full px-5 py-2 text-sm font-black !text-black border-2 transition-all duration-300 hover:-translate-y-1 shadow-md active:scale-95 ${item.color}`}
                >
                  {item.name}
                </Link>
              ))}
            </div>
          </div>
          {isSuperUser && (
            <div className="rounded-2xl border border-emerald-300 bg-emerald-50/50 p-6 shadow-sm animate-in zoom-in-95 duration-500">
              <h3 className="text-lg font-bold text-emerald-900">Seguridad de Acceso</h3>
              <p className="mt-2 text-sm text-emerald-800 italic font-medium">
                Vigilancia global de permisos y niveles asignados.
              </p>
              <div className="mt-5 flex flex-wrap gap-3">
                {["ADMIN", "AUDITOR", "CONTADOR", "VENDEDOR", "SUPERUSUARIO"].map((role) => (
                  <Link
                    href={`/usuarios?rol=${role}`}
                    key={role}
                    className="cursor-pointer rounded-full border-2 border-emerald-600 bg-[#4ade80] px-4 py-1.5 text-xs font-black !text-black tracking-wider hover:bg-emerald-600 hover:!text-white hover:-translate-y-1 hover:shadow-md transition-all duration-300 shadow-sm"
                  >
                    {role}
                  </Link>
                ))}
              </div>
            </div>
          )}
        </section>

        {isSuperUser && (
          <section className="rounded-2xl border-2 border-slate-900 bg-white p-8 shadow-2xl animate-in fade-in slide-in-from-bottom-10 duration-1000">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
              <div className="max-w-md">
                <h2 className="text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2">
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth="3"
                      d="M12 6V4m0 2a2 2 0 100 4m0-4a2 2 0 110 4m-6 8a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4m6 6v10m6-2a2 2 0 100-4m0 4a2 2 0 110-4m0 4v2m0-6V4"
                    />
                  </svg>
                  CONTROL MAESTRO
                </h2>
                <p className="mt-2 text-sm text-slate-500 leading-relaxed font-medium">
                  Acciones de impacto global sobre el sistema contable y la seguridad del negocio.
                </p>
              </div>
              <div className="flex flex-wrap gap-4">
                <button
                  onClick={() => {
                    setMasterActionTarget("Cierre de Periodo");
                    setMasterActionMeta({
                      title: "Cierre de Periodo",
                      description:
                        "Te llevaremos al módulo real de cierre mensual para ejecutar, revisar o anular cierres de forma controlada.",
                      intent: "navigate",
                      href: "/dashboard/cierre-mensual",
                      confirmLabel: "Ir a cierre mensual",
                    });
                    setShowMasterModal(true);
                  }}
                  className="cursor-pointer px-6 py-3 bg-rose-600 text-white rounded-xl text-sm font-black shadow-lg shadow-rose-500/30 hover:bg-rose-700 hover:-translate-y-1 hover:scale-105 hover:shadow-xl hover:shadow-rose-500/40 transition-all duration-300 flex items-center gap-2 uppercase tracking-tighter"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth="2.5"
                      d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
                    />
                  </svg>
                  Cierre de Periodo
                </button>
                <button
                  onClick={() => {
                    setMasterActionTarget("Anulación Maestra");
                    setMasterActionMeta({
                      title: "Centro de Anulación Maestra",
                      description:
                        "Selecciona el tipo de registro crítico que deseas revisar o anular. Cada opción te lleva a su módulo operativo real.",
                      intent: "hub",
                      options: [
                        {
                          label: "Anular Facturas",
                          description: "Ir al historial de facturas y ejecutar anulaciones controladas.",
                          href: "/dashboard/facturas",
                          tone: "bg-slate-900 text-white hover:bg-slate-800",
                        },
                        {
                          label: "Anular Pagos",
                          description: "Ir al módulo de pagos para reversar recaudos cuando aplique.",
                          href: "/dashboard/pagos",
                          tone: "bg-emerald-600 text-white hover:bg-emerald-700",
                        },
                        {
                          label: "Anular Notas Crédito",
                          description: "Ir al historial de notas crédito para revertir documentos activos.",
                          href: "/dashboard/notas-credito",
                          tone: "bg-amber-500 text-white hover:bg-amber-600",
                        },
                        {
                          label: "Reabrir Cierres",
                          description: "Ir al módulo de cierre mensual para anular cierres contables existentes.",
                          href: "/dashboard/cierre-mensual",
                          tone: "bg-rose-600 text-white hover:bg-rose-700",
                        },
                      ],
                    });
                    setShowMasterModal(true);
                  }}
                  className="cursor-pointer px-6 py-3 bg-slate-900 text-white rounded-xl text-sm font-black shadow-lg shadow-slate-500/30 hover:bg-slate-800 hover:-translate-y-1 hover:scale-105 hover:shadow-xl hover:shadow-slate-500/40 transition-all duration-300 flex items-center gap-2 uppercase tracking-tighter"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth="2.5"
                      d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728L5.636 5.636"
                    />
                  </svg>
                  Anulación Maestra
                </button>
              </div>
            </div>
          </section>
        )}
      </div>

      {showMasterModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 px-4 py-8 backdrop-blur-[2px]">
          <div className="glass-card w-full max-w-2xl p-8 animate-in fade-in zoom-in-95 duration-200 text-center relative overflow-hidden">
            <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-red-600 to-rose-400"></div>
            <div className="flex justify-center mb-4">
              <div className="bg-red-100 p-4 rounded-full shadow-inner">
                <svg className="h-10 w-10 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2"
                    d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
                  />
                </svg>
              </div>
            </div>
            <h2 className="text-xl md:text-2xl font-black text-slate-900 tracking-tight uppercase">
              {masterActionMeta?.title || "Advertencia Crítica"}
            </h2>
            <p className="mt-3 text-sm text-slate-600 leading-relaxed font-medium">
              {masterActionMeta?.description ||
                `Estás a punto de ejecutar ${masterActionTarget}. Esta acción es irreversible y afectará de forma severa el comportamiento y/o registros del sistema general. ¿Deseas continuar?`}
            </p>
            {masterActionMeta?.intent === "hub" ? (
              <div className="mt-8 grid gap-3 md:grid-cols-2">
                {masterActionMeta.options?.map((option) => (
                  <button
                    key={option.label}
                    className={`w-full rounded-2xl px-4 py-4 text-left text-sm font-black transition-all hover:scale-[1.01] shadow-lg ${option.tone}`}
                    onClick={() => {
                      setShowMasterModal(false);
                      router.push(option.href);
                    }}
                  >
                    <div>{option.label}</div>
                    <div className="mt-1 text-xs font-medium text-white/90">{option.description}</div>
                  </button>
                ))}
              </div>
            ) : (
              <div className="mt-8 flex flex-col gap-3">
                <button
                  className="w-full rounded-xl bg-red-600 px-4 py-3.5 text-sm font-black uppercase tracking-wider text-white transition-all hover:bg-red-700 hover:scale-[1.02] shadow-lg shadow-red-500/30"
                  onClick={() => handleMasterAction(masterActionTarget)}
                >
                  {masterActionMeta?.confirmLabel || "Sí, ejecutar de todos modos"}
                </button>
              </div>
            )}
            <div className="mt-3 flex flex-col gap-3">
              <button
                className="w-full ghost-button border-2 border-slate-200 py-3.5 text-sm font-black uppercase tracking-wider text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-all"
                onClick={() => {
                  setShowMasterModal(false);
                  setMasterActionMeta(null);
                }}
              >
                Cancelar y Regresar
              </button>
            </div>
          </div>
        </div>
      )}

      {toast ? (
        <div
          className={`fixed bottom-6 right-6 z-50 rounded-xl px-5 py-3 shadow-[0_10px_40px_-10px_rgba(0,0,0,0.3)] transition-all animate-in slide-in-from-bottom-5 fade-in duration-300 flex items-center gap-3 ${toast.type === "success" ? "bg-emerald-600 text-white" : "bg-rose-600 text-white"}`}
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
