/**
 * @file page.js
 * @description Pantalla de Inicio de Sesión. Dispara el Handshake de credenciales 
 * contra el backend y estabiliza el JWT en la sesión persistente del navegador.
 */

"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { apiFetch } from "@/lib/api";
import { setSession } from "@/lib/auth";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");

  /**
   * Autentica al usuario, persiste la sesión activa y redirige al panel principal.
   *
   * @param {React.FormEvent<HTMLFormElement>} event - Evento submit del formulario.
   * @returns {Promise<void>}
   */
  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setIsLoading(true);

    try {
      const response = await apiFetch("/auth/login", {
        method: "POST",
        body: { email, password },
      });

      const { accessToken } = response?.data || {};
      if (!accessToken) {
        throw new Error("No se recibió el token de acceso.");
      }

      setSession({ accessToken });
      router.replace("/dashboard");
    } catch (err) {
      setError("Credenciales inválidas. Por favor, verifique su usuario y contraseña.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="glass-card w-full max-w-6xl overflow-hidden">
      <div className="grid gap-0 md:grid-cols-[1.08fr_0.92fr]">
        <section className="panel-dark relative overflow-hidden p-10 md:p-12">
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_top_left,rgba(37,99,235,0.22),transparent_45%),radial-gradient(circle_at_bottom_right,rgba(5,150,105,0.2),transparent_38%)]" />
          <div className="relative">
            <div className="pill inline-flex items-center gap-2 bg-white/10 text-white/80">Suite corporativa</div>
            <h1 className="mt-6 text-3xl font-bold leading-tight text-white md:text-5xl">
              Gestión Inteligente de su Negocio
            </h1>
            <p className="mt-4 max-w-xl text-base leading-7 text-white/72">
              Centralice la operación comercial, contable y administrativa en una sola plataforma diseñada para control,
              trazabilidad y crecimiento empresarial.
            </p>
          </div>
          <div className="relative mt-10 space-y-5 text-sm text-white/78">
            <div className="flex items-start gap-3">
              <span className="mt-1.5 h-2.5 w-2.5 rounded-full bg-emerald-400" />
              <span className="leading-6">Control total de ingresos y cartera en tiempo real.</span>
            </div>
            <div className="flex items-start gap-3">
              <span className="mt-1.5 h-2.5 w-2.5 rounded-full bg-sky-300" />
              <span className="leading-6">Facturación electrónica cumpliendo normativas vigentes.</span>
            </div>
            <div className="flex items-start gap-3">
              <span className="mt-1.5 h-2.5 w-2.5 rounded-full bg-indigo-300" />
              <span className="leading-6">Reportes estratégicos para la toma de decisiones.</span>
            </div>
          </div>
          <div className="relative mt-10 rounded-3xl border border-white/10 bg-white/5 p-6 backdrop-blur-sm">
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.24em] text-white/45">Cartera</p>
                <p className="mt-2 text-2xl font-bold text-white">$ 1.287.007</p>
                <p className="mt-1 text-xs text-white/55">Recaudo consolidado del periodo.</p>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.24em] text-white/45">Facturación</p>
                <p className="mt-2 text-2xl font-bold text-white">1.942</p>
                <p className="mt-1 text-xs text-white/55">Documentos procesados con control operativo.</p>
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.24em] text-white/45">Dirección</p>
                <p className="mt-2 text-2xl font-bold text-white">360°</p>
                <p className="mt-1 text-xs text-white/55">Trazabilidad integral para auditoría y gestión.</p>
              </div>
            </div>
          </div>
        </section>

        <section className="flex flex-col justify-between bg-white p-10 md:p-12">
          <div className="fade-in">
            <h2 className="text-3xl font-bold text-slate-950">Iniciar sesión</h2>
            <p className="mt-2 text-sm leading-6 text-slate-500">
              Ingrese sus credenciales corporativas para acceder al panel de operación y control.
            </p>

            <form className="mt-8 space-y-5" onSubmit={handleSubmit}>
              <label className="block text-sm font-medium text-slate-700">
                Correo
                <div className="relative mt-2">
                  <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400">
                    <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth="2"
                        d="M3 7l9 6 9-6m-18 10h18a2 2 0 002-2V9a2 2 0 00-2-2H3a2 2 0 00-2 2v6a2 2 0 002 2z"
                      />
                    </svg>
                  </span>
                  <input
                    className="soft-input h-12 w-full !pl-12 text-slate-950"
                    type="email"
                    name="email"
                    autoComplete="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    required
                    placeholder="correo@empresa.com"
                  />
                </div>
              </label>

              <div className="block text-sm font-medium text-slate-700">
                Contraseña
                <div className="relative mt-2">
                  <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400">
                    <svg className="h-5 w-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth="2"
                        d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
                      />
                    </svg>
                  </span>
                  <input
                    className="soft-input h-12 w-full pr-12 !pl-12 text-slate-950 transition-all duration-200"
                    type={showPassword ? "text" : "password"}
                    name="password"
                    autoComplete="current-password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    required
                    placeholder="Ingrese su contraseña"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 select-none rounded-full p-2 text-slate-400 transition-all duration-150 hover:bg-slate-100 hover:text-sky-700 active:scale-90"
                    aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
                  >
                    {showPassword ? (
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        width="20"
                        height="20"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M9.88 9.88a3 3 0 1 0 4.24 4.24" />
                        <path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68" />
                        <path d="M6.61 6.61A13.52 13.52 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61" />
                        <line x1="2" y1="2" x2="22" y2="22" />
                      </svg>
                    ) : (
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        width="20"
                        height="20"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      >
                        <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" />
                        <circle cx="12" cy="12" r="3" />
                      </svg>
                    )}
                  </button>
                </div>
              </div>

              {error ? (
                <p className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</p>
              ) : null}

              <button
                className="flex h-12 w-full items-center justify-center gap-3 rounded-2xl bg-gradient-to-r from-slate-900 via-blue-900 to-sky-800 px-6 text-sm font-semibold uppercase tracking-[0.18em] text-white shadow-[0_18px_35px_-20px_rgba(15,23,42,0.75)] transition hover:from-slate-800 hover:via-blue-800 hover:to-sky-700 disabled:cursor-not-allowed disabled:opacity-80"
                type="submit"
                disabled={isLoading}
              >
                {isLoading ? (
                  <>
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                    Autenticando...
                  </>
                ) : (
                  "Entrar al panel"
                )}
              </button>
            </form>
          </div>

          <footer className="mt-10 border-t border-slate-200 pt-6 text-center text-xs font-medium tracking-[0.14em] text-slate-400 uppercase">
            © 2026 Electro Andina Soluciones SAS - Sistema de Facturación Protegido
          </footer>
        </section>
      </div>
    </div>
  );
}
