/**
 * @file layout.js
 * @description Layout principal del área operativa.
 * Renderiza navegación lateral, valida sesión y protege rutas según permisos vigentes.
 */

"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { getAccessToken, logout } from "@/lib/auth";
import { apiFetch } from "@/lib/api";
import { buildAccessContext, canAccessNavItem, canAccessPath, getFirstAccessibleHref } from "@/lib/accessControl";

const navItems = [
  {
    label: "Dashboard",
    href: "/dashboard",
    accessKey: "dashboard",
    icon: (cls) => <svg className={cls} fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6a2 2 0 012-2h2a2 2 0 012 2v4a2 2 0 01-2 2H6a2 2 0 01-2-2V6zM14 6a2 2 0 012-2h2a2 2 0 012 2v4a2 2 0 01-2 2h-2a2 2 0 01-2-2V6zM4 16a2 2 0 012-2h2a2 2 0 012 2v4a2 2 0 01-2 2H6a2 2 0 01-2-2v-4zM14 16a2 2 0 012-2h2a2 2 0 012 2v4a2 2 0 01-2 2h-2a2 2 0 01-2-2v-4z" /></svg>,
    color: "text-indigo-400"
  },
  {
    label: "Usuarios",
    href: "/usuarios",
    accessKey: "usuarios",
    icon: (cls) => <svg className={cls} fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" /></svg>,
    color: "text-teal-400",
  },
  {
    label: "Roles",
    href: "/roles",
    accessKey: "roles",
    icon: (cls) => <svg className={cls} fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622C17.176 19.29 21 14.591 21 9c0-1.042-.133-2.052-.382-3.016z" /></svg>,
    color: "text-fuchsia-400",
  },
  {
    label: "Permisos",
    href: "/permisos",
    accessKey: "permisos",
    icon: (cls) => <svg className={cls} fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 13a9 9 0 10-18 0h18z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 11l2 2 4-4" /></svg>,
    color: "text-sky-400",
  },
  {
    label: "Clientes",
    href: "/clientes",
    accessKey: "clientes",
    icon: (cls) => <svg className={cls} fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" /></svg>,
    color: "text-teal-500",
  },
  {
    label: "Proveedores",
    href: "/proveedores",
    accessKey: "proveedores",
    icon: (cls) => <svg className={cls} fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7h12m0 0l-4-4m4 4l-4 4m0 6H4m0 0l4 4m-4-4l4-4" /></svg>,
    color: "text-purple-400",
  },
  {
    label: "Productos",
    href: "/productos",
    accessKey: "productos",
    icon: (cls) => <svg className={cls} fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" /></svg>,
    color: "text-amber-400",
  },
  {
    label: "Almacenes",
    href: "/almacenes",
    accessKey: "almacenes",
    icon: (cls) => <svg className={cls} fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" /></svg>,
    color: "text-amber-500",
  },
  {
    label: "Impuestos",
    href: "/impuestos",
    accessKey: "impuestos",
    icon: (cls) => <svg className={cls} fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 7h6m0 10v-3m-3 3h.01M9 17h.01M9 14h.01M12 14h.01M15 11h.01M12 11h.01M9 11h.01M7 21h10a2 2 0 002-2V5a2 2 0 00-2-2H7a2 2 0 00-2 2v14a2 2 0 002 2z" /></svg>,
    color: "text-rose-400",
  },
  {
    label: "Inventario",
    href: "/inventario",
    accessKey: "inventario",
    icon: (cls) => <svg className={cls} fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01" /></svg>,
    color: "text-indigo-400",
  },
  {
    label: "Ventas",
    href: "/ventas",
    accessKey: "ventas",
    icon: (cls) => <svg className={cls} fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" /></svg>,
    color: "text-emerald-400",
  },
  {
    label: "Facturas",
    href: "/facturas",
    accessKey: "facturas",
    icon: (cls) => <svg className={cls} fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" /></svg>,
    color: "text-indigo-500",
  },
  {
    label: "Pagos",
    href: "/pagos",
    accessKey: "pagos",
    icon: (cls) => <svg className={cls} fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z" /></svg>,
    color: "text-emerald-500",
  },
  {
    label: "Notas crédito",
    href: "/notas-credito",
    accessKey: "notas-credito",
    icon: (cls) => <svg className={cls} fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 15v-1a4 4 0 00-4-4H8m0 0l3 3m-3-3l3-3m9 14V5a2 2 0 00-2-2H6a2 2 0 00-2 2v16l4-2 4 2 4-2 4 2z" /></svg>,
    color: "text-rose-500",
  },
  {
    label: "Reportes",
    href: "/reportes",
    accessKey: "reportes",
    icon: (cls) => <svg className={cls} fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" /></svg>,
    color: "text-cyan-400",
  },
  {
    label: "Cierre mensual",
    href: "/cierre-mensual",
    accessKey: "cierre-mensual",
    icon: (cls) => <svg className={cls} fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" /></svg>,
    color: "text-amber-400",
  },
  {
    label: "Configuración",
    href: "/configuracion",
    accessKey: "configuracion",
    icon: (cls) => <svg className={cls} fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" /><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" /></svg>,
    color: "text-slate-400",
  },
];

function AccessRestricted({ profile, onGoDashboard, fallbackHref }) {
  return (
    <div className="flex h-full items-center justify-center bg-slate-50 p-8">
      <div className="glass-card max-w-2xl rounded-3xl border border-rose-200 bg-white p-10 text-center shadow-xl">
        <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-rose-100 shadow-inner">
          <svg className="h-10 w-10 text-rose-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2.5}
              d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
            />
          </svg>
        </div>
        <div className="mt-6 text-[10px] font-black uppercase tracking-[0.32em] text-rose-600">Acceso restringido</div>
        <h2 className="mt-3 text-3xl font-black tracking-tight text-slate-900">Este módulo no aplica para tu perfil</h2>
        <p className="mt-3 text-sm text-slate-600">
          Tu sesión está activa como <strong className="text-slate-900">{profile?.rol || "USUARIO"}</strong>, pero este espacio
          está reservado para otro nivel de acceso operativo.
        </p>
        <p className="mt-2 text-sm text-slate-500">
          Ocultamos los módulos irrelevantes para mantener una experiencia limpia, pero si entras por URL directa el sistema
          seguirá protegiendo la ruta.
        </p>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center">
          <button type="button" onClick={onGoDashboard} className="cta-button px-6 py-3 text-sm uppercase tracking-wider">
            Volver al dashboard
          </button>
          <Link href={fallbackHref} className="ghost-button px-6 py-3 text-sm uppercase tracking-wider">
            Ir a un módulo permitido
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function AppLayout({ children }) {
  const pathname = usePathname();
  const router = useRouter();
  const [isCollapsed, setIsCollapsed] = useState(true);
  const [sessionLoading, setSessionLoading] = useState(true);
  const [profile, setProfile] = useState(null);

  useEffect(() => {
    let cancelled = false;

    async function bootstrapSession() {
      if (!getAccessToken()) {
        router.replace("/login");
        return;
      }

      try {
        const response = await apiFetch("/auth/me");
        if (cancelled) return;
        setProfile(response?.data || null);
        setSessionLoading(false);
      } catch {
        if (!cancelled) {
          await logout({ redirect: false });
          router.replace("/login");
        }
      }
    }

    bootstrapSession();

    return () => {
      cancelled = true;
    };
  }, [router]);

  const handleLogout = async () => {
    await logout({ redirect: false });
    router.push("/login");
  };

  const accessContext = buildAccessContext(profile);
  const routeAllowed = canAccessPath(pathname, accessContext);
  const fallbackHref = getFirstAccessibleHref(navItems.filter((item) => item.href !== pathname), accessContext);

  if (sessionLoading) {
    return (
      <div className="flex h-screen items-center justify-center bg-slate-950 text-white">
        <div className="flex flex-col items-center gap-4">
          <div className="h-12 w-12 animate-spin rounded-full border-4 border-cyan-500/20 border-t-cyan-400" />
          <div className="text-center">
            <p className="text-[10px] font-black uppercase tracking-[0.35em] text-cyan-300">Validando sesión</p>
            <p className="mt-2 text-sm text-slate-300">Conectando identidad, permisos y contexto operativo.</p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen w-full overflow-hidden bg-background">
      <div className="relative flex h-full w-full overflow-hidden">

        <div className={`shrink-0 transition-all duration-300 ${isCollapsed ? "w-24" : "w-24"}`}></div>

        <aside
          className={`absolute left-0 top-0 z-50 flex h-full flex-col gap-6 border-r border-slate-800 bg-[#0a0f18] py-8 transition-all duration-300 ease-in-out shadow-[20px_0_60px_rgba(0,0,0,0.6)] ${isCollapsed ? "w-24 items-center" : "w-[280px]"
            }`}
        >
          <div className={`flex w-full items-center justify-between px-6 ${isCollapsed ? "flex-col gap-6" : ""}`}>
            <div className={`${isCollapsed ? "hidden" : "block animate-in fade-in duration-500"}`}>
              <div className="flex items-center gap-2">
                <div className="h-1.5 w-1.5 rounded-full bg-indigo-500 shadow-[0_0_8px_rgba(99,102,241,0.8)]"></div>
                <p className="text-[10px] uppercase font-black tracking-[0.4em] text-slate-500">ERP Pro</p>
              </div>
              <h2 className="mt-1 text-xl font-black tracking-tighter text-white uppercase italic">Sistema</h2>
              {profile ? (
                <div className="mt-3 rounded-xl border border-slate-800 bg-slate-900/60 px-3 py-2">
                  <p className="truncate text-[11px] font-bold text-white">{profile.nombre}</p>
                  <p className="mt-1 text-[9px] font-black uppercase tracking-[0.28em] text-cyan-300">{profile.rol}</p>
                </div>
              ) : null}
            </div>
            <button
              onClick={() => setIsCollapsed(!isCollapsed)}
              className="group flex h-10 w-10 items-center justify-center rounded-lg bg-slate-800/30 text-indigo-400 transition-all hover:bg-white hover:text-black border border-slate-700/50"
              title={isCollapsed ? "Expandir menú" : "Contraer menú"}
            >
              <svg
                className={`h-5 w-5 transition-transform duration-500 ${isCollapsed ? "rotate-0" : "rotate-180"}`}
                fill="none" viewBox="0 0 24 24" stroke="currentColor"
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M13 5l7 7-7 7M5 5l7 7-7 7" />
              </svg>
            </button>
          </div>

          <div className={`h-px w-full bg-slate-800/50 ${isCollapsed ? "hidden" : "block"}`}></div>

          <nav className="flex flex-1 flex-col overflow-y-auto custom-scrollbar w-full">
            {navItems.map((item) => {
              const canSeeItem = canAccessNavItem(item, accessContext);
              if (!canSeeItem) return null;

              const isActive = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  title={isCollapsed ? item.label : ""}
                  className={`group relative flex items-center transition-all duration-300 ease-out ${isCollapsed ? "justify-center py-5" : "gap-4 px-8 py-4 "
                    } w-full rounded-none border-l-4 ${isActive
                      ? "bg-white/10 text-white border-indigo-500 shadow-[inset_0_0_20px_rgba(255,255,255,0.05)]"
                      : "text-white/90 border-transparent hover:bg-white/5 hover:text-white hover:-translate-y-0.5"
                    }`}
                >
                  <div className={`shrink-0 transition-transform duration-300 group-hover:scale-125 ${item.color}`}>
                    {item.icon("h-5 w-5")}
                  </div>

                  {!isCollapsed && (
                    <span className={`font-bold text-[13px] uppercase tracking-widest transition-all duration-300 ${isActive ? "text-white" : "text-white group-hover:text-white group-hover:tracking-[0.2em]"}`}>
                      {item.label}
                    </span>
                  )}

                  {isActive && !isCollapsed && (
                    <div className="absolute right-0 h-full w-1 bg-indigo-500 blur-[2px]"></div>
                  )}
                </Link>
              );
            })}
          </nav>

          <div className="w-full px-6">
            <button
              className={`group flex items-center transition-all duration-300 w-full ${isCollapsed ? "justify-center p-4 rounded-lg" : "gap-3 rounded-lg px-5 py-4"
                } bg-red-950/20 border border-red-900/50 text-red-500 hover:bg-red-600 hover:text-white`}
              type="button"
              onClick={handleLogout}
              title={isCollapsed ? "Cerrar Sesión" : ""}
            >
              <svg
                className="h-5 w-5 shrink-0"
                fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}
              >
                <path strokeLinecap="round" strokeLinejoin="round" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
              </svg>
              {!isCollapsed && <span className="text-[10px] font-black uppercase tracking-[0.3em]">Cerrar Sesión</span>}
            </button>
          </div>
        </aside>

        <main className="relative flex min-h-0 flex-1 flex-col overflow-hidden bg-slate-50 shadow-[-20px_0_40px_rgba(0,0,0,0.1)]">
          {routeAllowed ? children : <AccessRestricted profile={profile} onGoDashboard={() => router.push("/dashboard")} fallbackHref={fallbackHref} />}
        </main>
      </div>

      <style jsx global>{`
        .custom-scrollbar::-webkit-scrollbar {
          width: 4px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: transparent;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: rgba(255, 255, 255, 0.1);
          border-radius: 10px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover {
          background: rgba(255, 255, 255, 0.2);
        }
      `}</style>
    </div>
  );
}
