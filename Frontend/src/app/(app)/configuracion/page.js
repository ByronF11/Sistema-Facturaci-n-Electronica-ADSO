/**
 * @file page.js
 * @description Cabina de Configuración Global. Motor de parámetros estáticos que domina 
 * tasas impositivas por defecto, divisas y tolerancias criptográficas del ERP.
 */

"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import { apiFetch } from "@/lib/api";

const TABS = [
  { id: "empresa", label: "Empresa" },
  { id: "documentacion", label: "Documentación" },
  { id: "pie", label: "Pie de Factura" },
];

const EMPTY_FORM = {
  nombre_empresa: "",
  nit_rut: "",
  direccion: "",
  telefono: "",
  email_contacto: "",
  prefijo_factura: "FAC",
  numero_inicial: 1,
  resolucion_legal: "",
  vigencia_resolucion: "",
  url_logo: "",
  pie_factura: "Gracias por su compra.",
};

const money = (value) =>
  new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    minimumFractionDigits: 0,
  }).format(Number(value || 0));

function cx(...classes) {
  return classes.filter(Boolean).join(" ");
}

function ConfigCard({ className = "", children }) {
  return (
    <div className={cx("rounded-[28px] border border-slate-200/80 bg-white/75 p-6 shadow-[0_24px_60px_-30px_rgba(71,85,105,0.35)] backdrop-blur-xl", className)}>
      {children}
    </div>
  );
}

async function readFileAsDataUrl(file) {
  return await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export default function ConfiguracionPage() {
  const [tab, setTab] = useState("empresa");
  const [form, setForm] = useState(EMPTY_FORM);
  const [quickIva, setQuickIva] = useState("19");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState(null);

  useEffect(() => {
    async function loadConfig() {
      setLoading(true);
      try {
        const response = await apiFetch("/configuracion");
        setForm({
          ...EMPTY_FORM,
          ...response?.data,
          numero_inicial: Number(response?.data?.numero_inicial || response?.data?.NUMERO_INICIAL || 1),
          vigencia_resolucion: response?.data?.vigencia_resolucion || response?.data?.VIGENCIA_RESOLUCION || "",
        });
        setQuickIva(String(response?.data?.IVA_DEFAULT || response?.data?.iva_default || 19));
      } catch {
        setForm(EMPTY_FORM);
        setQuickIva("19");
      } finally {
        setLoading(false);
      }
    }

    loadConfig();
  }, []);

  const showToast = (message, type = "success") => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3500);
  };

  const nextInvoiceNumber = useMemo(() => {
    const serial = Math.max(1, Number(form.numero_inicial || 1));
    return `${form.prefijo_factura || "FAC"}-${String(serial).padStart(4, "0")}`;
  }, [form.numero_inicial, form.prefijo_factura]);

  const handleSave = async () => {
    setSaving(true);
    try {
      await apiFetch("/configuracion", {
        method: "PUT",
        body: {
          ...form,
          prefijo_factura: String(form.prefijo_factura || "FAC").toUpperCase(),
          numero_inicial: Number(form.numero_inicial || 1),
        },
      });
      showToast("Configuración actualizada correctamente.");
    } catch (error) {
      showToast(error?.message || "No se pudo guardar la configuración.", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleLogoUpload = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;

    try {
      const dataUrl = await readFileAsDataUrl(file);
      setForm((prev) => ({ ...prev, url_logo: dataUrl }));
    } catch {
      showToast("No se pudo procesar la imagen del logo.", "error");
    }
  };

  const handleQuickIvaUpdate = async () => {
    try {
      await apiFetch("/configuracion/iva", {
        method: "PATCH",
        body: { valor: Number(quickIva || 0) },
      });
      showToast("IVA general actualizado correctamente.");
    } catch (error) {
      showToast(error?.message || "No se pudo actualizar el IVA.", "error");
    }
  };

  return (
    <div className="glass-card relative flex h-full flex-col overflow-hidden bg-[radial-gradient(circle_at_top_left,_rgba(71,85,105,0.18),_transparent_28%),radial-gradient(circle_at_top_right,_rgba(148,163,184,0.14),_transparent_24%),linear-gradient(180deg,rgba(248,250,252,0.94),rgba(255,255,255,0.98))]">
      <header className="shrink-0 border-b border-slate-200/80 bg-white/50 px-6 py-6 backdrop-blur-xl md:px-10">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-end xl:justify-between">
          <div>
            <div className="inline-flex rounded-full border border-slate-300 bg-slate-100 px-4 py-1.5 text-[11px] font-black uppercase tracking-[0.32em] text-slate-700">
              System Settings
            </div>
            <h1 className="mt-4 text-3xl font-black tracking-tight text-slate-950">Configuración</h1>
            <p className="mt-2 max-w-3xl text-sm text-slate-600">
              Centro de identidad corporativa, legalidad documental y apariencia global del sistema.
            </p>
          </div>

          <button
            type="button"
            onClick={handleSave}
            disabled={saving || loading}
            className="rounded-full bg-slate-900 px-5 py-3 text-sm font-black uppercase tracking-[0.22em] text-white transition hover:bg-slate-800 disabled:opacity-40"
          >
            {saving ? "Guardando..." : "Guardar Cambios"}
          </button>
        </div>
      </header>

      <div className="flex-1 overflow-y-auto px-6 py-6 md:px-10">
        {loading ? (
          <ConfigCard className="text-center text-slate-500">Cargando configuración global...</ConfigCard>
        ) : (
          <div className="grid gap-6 xl:grid-cols-[1.15fr_0.85fr]">
            <ConfigCard>
              <div className="flex flex-wrap gap-2">
                {TABS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTab(item.id)}
                    className={cx(
                      "rounded-full border px-4 py-2 text-sm font-bold transition",
                      tab === item.id
                        ? "border-slate-900 bg-slate-900 text-white"
                        : "border-slate-200 bg-white text-slate-700 hover:border-slate-400"
                    )}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              {tab === "empresa" ? (
                <div className="mt-6 grid gap-4 md:grid-cols-2">
                  <label className="text-sm font-semibold text-slate-700">
                    Nombre empresa
                    <input
                      className="soft-input mt-2 w-full text-slate-900"
                      value={form.nombre_empresa}
                      onChange={(e) => setForm((prev) => ({ ...prev, nombre_empresa: e.target.value }))}
                    />
                  </label>
                  <label className="text-sm font-semibold text-slate-700">
                    NIT / RUT
                    <input
                      className="soft-input mt-2 w-full text-slate-900"
                      value={form.nit_rut}
                      onChange={(e) => setForm((prev) => ({ ...prev, nit_rut: e.target.value }))}
                    />
                  </label>
                  <label className="text-sm font-semibold text-slate-700 md:col-span-2">
                    Dirección
                    <input
                      className="soft-input mt-2 w-full text-slate-900"
                      value={form.direccion}
                      onChange={(e) => setForm((prev) => ({ ...prev, direccion: e.target.value }))}
                    />
                  </label>
                  <label className="text-sm font-semibold text-slate-700">
                    Teléfono
                    <input
                      className="soft-input mt-2 w-full text-slate-900"
                      value={form.telefono}
                      onChange={(e) => setForm((prev) => ({ ...prev, telefono: e.target.value }))}
                    />
                  </label>
                  <label className="text-sm font-semibold text-slate-700">
                    Email contacto
                    <input
                      className="soft-input mt-2 w-full text-slate-900"
                      value={form.email_contacto}
                      onChange={(e) => setForm((prev) => ({ ...prev, email_contacto: e.target.value }))}
                    />
                  </label>

                  <div className="md:col-span-2 rounded-[24px] border border-dashed border-slate-300 bg-slate-50/70 p-5">
                    <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                      <div>
                        <div className="text-[10px] font-black uppercase tracking-[0.28em] text-slate-500">Logo corporativo</div>
                        <div className="mt-2 text-sm text-slate-600">Puedes pegar una URL o subir una imagen local para guardarla en la configuración.</div>
                      </div>
                      <label className="cursor-pointer rounded-full border border-slate-300 bg-white px-4 py-2 text-sm font-black text-slate-700 transition hover:border-slate-900">
                        Subir Logo
                        <input type="file" accept="image/*" className="hidden" onChange={handleLogoUpload} />
                      </label>
                    </div>
                    <input
                      className="soft-input mt-4 w-full text-slate-900"
                      placeholder="https://... o data:image/..."
                      value={form.url_logo}
                      onChange={(e) => setForm((prev) => ({ ...prev, url_logo: e.target.value }))}
                    />
                  </div>

                  <div className="md:col-span-2 rounded-[24px] border border-slate-200 bg-slate-50 p-5">
                    <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
                      <div>
                        <div className="text-[10px] font-black uppercase tracking-[0.28em] text-slate-500">IVA rápido</div>
                        <div className="mt-2 text-sm text-slate-600">Ajuste ágil del IVA general usando el endpoint dedicado del backend.</div>
                      </div>
                      <div className="flex items-center gap-3">
                        <input
                          type="number"
                          min="0"
                          max="50"
                          step="0.01"
                          className="soft-input w-28 text-slate-900"
                          value={quickIva}
                          onChange={(e) => setQuickIva(e.target.value)}
                        />
                        <button
                          type="button"
                          onClick={handleQuickIvaUpdate}
                          className="rounded-full bg-slate-900 px-4 py-2 text-xs font-black uppercase tracking-[0.22em] text-white transition hover:bg-slate-800"
                        >
                          Actualizar IVA
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ) : null}

              {tab === "documentacion" ? (
                <div className="mt-6 grid gap-4 md:grid-cols-2">
                  <label className="text-sm font-semibold text-slate-700">
                    Prefijo factura
                    <input
                      className="soft-input mt-2 w-full text-slate-900 uppercase"
                      value={form.prefijo_factura}
                      onChange={(e) => setForm((prev) => ({ ...prev, prefijo_factura: e.target.value.toUpperCase() }))}
                    />
                  </label>
                  <label className="text-sm font-semibold text-slate-700">
                    Número inicial
                    <input
                      type="number"
                      min="1"
                      className="soft-input mt-2 w-full text-slate-900"
                      value={form.numero_inicial}
                      onChange={(e) => setForm((prev) => ({ ...prev, numero_inicial: e.target.value }))}
                    />
                  </label>
                  <label className="text-sm font-semibold text-slate-700">
                    Vigencia resolución
                    <input
                      type="date"
                      className="soft-input mt-2 w-full text-slate-900"
                      value={form.vigencia_resolucion || ""}
                      onChange={(e) => setForm((prev) => ({ ...prev, vigencia_resolucion: e.target.value }))}
                    />
                  </label>
                  <div className="rounded-[24px] border border-slate-200 bg-slate-50 p-4">
                    <div className="text-[10px] font-black uppercase tracking-[0.28em] text-slate-500">Próximo consecutivo</div>
                    <div className="mt-3 text-2xl font-black text-slate-900">{nextInvoiceNumber}</div>
                  </div>
                  <label className="text-sm font-semibold text-slate-700 md:col-span-2">
                    Resolución legal
                    <textarea
                      className="soft-input mt-2 min-h-[220px] w-full text-slate-900"
                      value={form.resolucion_legal}
                      onChange={(e) => setForm((prev) => ({ ...prev, resolucion_legal: e.target.value }))}
                    />
                  </label>
                </div>
              ) : null}

              {tab === "pie" ? (
                <div className="mt-6">
                  <label className="text-sm font-semibold text-slate-700">
                    Mensaje de pie de factura
                    <textarea
                      className="soft-input mt-2 min-h-[220px] w-full text-slate-900"
                      value={form.pie_factura}
                      onChange={(e) => setForm((prev) => ({ ...prev, pie_factura: e.target.value }))}
                      placeholder="Gracias por su compra. Garantía de 30 días..."
                    />
                  </label>
                </div>
              ) : null}
            </ConfigCard>

            <ConfigCard className="bg-[linear-gradient(180deg,rgba(15,23,42,0.96),rgba(30,41,59,0.98))] text-white">
              <div className="text-[10px] font-black uppercase tracking-[0.32em] text-slate-300">Previsualización en Vivo</div>
              <h2 className="mt-2 text-2xl font-black tracking-tight text-white">Mockup de ticket</h2>

              <div className="mt-6 flex justify-center">
                <div className="w-full max-w-[320px] rounded-[30px] bg-white px-6 py-7 text-slate-900 shadow-2xl">
                  <div className="flex flex-col items-center text-center">
                    {form.url_logo ? (
                      <Image src={form.url_logo} alt="Logo empresa" width={96} height={64} unoptimized className="mb-4 h-16 w-auto object-contain" />
                    ) : (
                      <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-slate-100 text-2xl font-black text-slate-500">
                        {String(form.nombre_empresa || "E").slice(0, 1)}
                      </div>
                    )}
                    <div className="text-lg font-black">{form.nombre_empresa || "Nombre Empresa"}</div>
                    <div className="mt-1 text-xs text-slate-500">{form.nit_rut || "NIT / RUT"}</div>
                    <div className="mt-1 text-xs text-slate-500">{form.direccion || "Dirección"}</div>
                    <div className="mt-1 text-xs text-slate-500">{form.telefono || "Teléfono"} · {form.email_contacto || "Email"}</div>
                  </div>

                  <div className="my-5 border-t border-dashed border-slate-300" />

                  <div className="flex items-center justify-between text-xs font-bold">
                    <span>{nextInvoiceNumber}</span>
                    <span>{form.vigencia_resolucion || "Vigencia"}</span>
                  </div>
                  <div className="mt-3 text-[11px] text-slate-500">
                    {form.resolucion_legal || "Resolución legal configurada aquí."}
                  </div>

                  <div className="my-5 border-t border-dashed border-slate-300" />

                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span>Café Americano</span>
                      <span>{money(8500)}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Pan artesanal</span>
                      <span>{money(6200)}</span>
                    </div>
                    <div className="flex justify-between border-t border-slate-200 pt-3 font-black">
                      <span>Total</span>
                      <span>{money(14700)}</span>
                    </div>
                  </div>

                  <div className="my-5 border-t border-dashed border-slate-300" />

                  <div className="text-center text-xs text-slate-500">
                    {form.pie_factura || "Gracias por su compra."}
                  </div>
                </div>
              </div>
            </ConfigCard>
          </div>
        )}
      </div>

      {toast ? (
        <div className={cx("fixed bottom-5 right-5 z-[90] rounded-2xl px-4 py-3 text-sm font-semibold text-white shadow-lg", toast.type === "error" ? "bg-rose-600" : "bg-slate-700")}>
          {toast.message}
        </div>
      ) : null}
    </div>
  );
}
