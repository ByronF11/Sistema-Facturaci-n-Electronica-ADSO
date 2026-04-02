/**
 * @file page.js
 * @description Punto de Venta Dinámico (POS). Terminal ultrarrápido para inyectar 
 * líneas de facturación en caliente contra el almacén activo del usuario.
 */

"use client";

import { useState, useEffect, useMemo, useRef } from "react";
import Image from "next/image";
import { apiFetch } from "@/lib/api";

export default function PosPage() {
  const [clientes, setClientes] = useState([]);
  const [almacenes, setAlmacenes] = useState([]);
  const [stockItems, setStockItems] = useState([]);
  const [config, setConfig] = useState({});

  const [selectedCliente, setSelectedCliente] = useState("");
  const [selectedAlmacen, setSelectedAlmacen] = useState("");

  const [searchProduct, setSearchProduct] = useState("");
  const [showProductDropdown, setShowProductDropdown] = useState(false);

  const [carrito, setCarrito] = useState([]);

  const [metodoPago, setMetodoPago] = useState("EFECTIVO");
  const [montoRecibido, setMontoRecibido] = useState("");

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successFactura, setSuccessFactura] = useState(null);
  const [successCierre, setSuccessCierre] = useState(null);
  const [errorMsg, setErrorMsg] = useState("");

  const [cajaEstado, setCajaEstado] = useState({ abierta: false, sesion: null });
  const [showAperturaModal, setShowAperturaModal] = useState(false);
  const [showCierreModal, setShowCierreModal] = useState(false);
  const [montoApertura, setMontoApertura] = useState("");
  const [montoCierre, setMontoCierre] = useState("");
  const [notasCierre, setNotasCierre] = useState("");
  const [isLoadingCaja, setIsLoadingCaja] = useState(true);
  const cajaBloqueada = !cajaEstado.abierta || showAperturaModal;

  const dropdownRef = useRef(null);

  /**
   * Carga los catálogos iniciales del POS y el estado de la caja activa.
   * La vista depende de esta información para permitir o bloquear operación.
   */
  useEffect(() => {
    async function loadData() {
      try {
        setIsLoadingCaja(true);
        const [resClientes, resAlmacenes, resCaja] = await Promise.all([
          apiFetch("/clientes"),
          apiFetch("/almacenes"),
          apiFetch("/ventas/estado"),
        ]);

        const itemsClientes = resClientes?.data?.items ?? resClientes?.data ?? resClientes ?? [];
        const itemsAlmacenes = resAlmacenes?.data?.items ?? resAlmacenes?.data ?? resAlmacenes ?? [];

        setClientes(Array.isArray(itemsClientes) ? itemsClientes : []);
        setAlmacenes(Array.isArray(itemsAlmacenes) ? itemsAlmacenes : []);
        setCajaEstado(resCaja?.data ?? { abierta: false, sesion: null });

      } catch (err) {
        console.error("Error fetching initial POS data", err);
      } finally {
        setIsLoadingCaja(false);
      }
    }

    async function loadConfig() {
      try {
        const response = await apiFetch("/configuracion");
        setConfig(response?.data || {});
      } catch {
        setConfig({});
      }
    }

    loadData();
    loadConfig();
  }, []);

  /**
   * Refresca el stock disponible del almacén seleccionado y vacía el carrito
   * para evitar vender referencias preparadas en una sede distinta.
   */
  useEffect(() => {
    async function fetchStock() {
      if (!selectedAlmacen) return;
      try {
        const resStock = await apiFetch(`/inventario/stock?almacen_id=${selectedAlmacen}&limit=1000`);
        const items = resStock?.data?.items ?? resStock?.data ?? resStock ?? [];
        setStockItems(Array.isArray(items) ? items : []);
      } catch (err) {
        console.error("Error fetching stock:", err);
      }
    }
    fetchStock();
    setCarrito([]);
  }, [selectedAlmacen]);

  useEffect(() => {
    function handleClickOutside(event) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setShowProductDropdown(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  /**
   * Filtra las referencias del almacén activo para la búsqueda incremental del POS.
   *
   * @returns {Array<object>}
   */
  const filteredProducts = useMemo(() => {
    if (!searchProduct) return [];
    const lower = searchProduct.toLowerCase();
    return stockItems.filter(p =>
      (p.producto_nombre && p.producto_nombre.toLowerCase().includes(lower)) ||
      (p.producto_sku && p.producto_sku.toLowerCase().includes(lower))
    ).slice(0, 10);
  }, [searchProduct, stockItems]);

  /**
   * Consolida subtotal, impuesto y neto del carrito vigente.
   *
   * @returns {{ subtotal: number, iva: number, neto: number }}
   */
  const subtotals = useMemo(() => {
    let sub = 0;
    carrito.forEach(item => {
      sub += (item.precio * item.cantidad);
    });
    const iva = sub * 0.19;
    return {
      subtotal: sub,
      iva: iva,
      neto: sub + iva
    };
  }, [carrito]);

  /**
   * Inserta el producto en el carrito o incrementa su cantidad sin exceder el stock.
   *
   * @param {object} itemStock
   */
  const handleAddProduct = (itemStock) => {
    setCarrito(prev => {
      const exists = prev.find(i => i.stock_id === itemStock.id);
      if (exists) {
        return prev.map(i => i.stock_id === itemStock.id ?
          { ...i, cantidad: Math.min(i.cantidad + 1, itemStock.cantidad) } : i);
      }
      return [...prev, {
        stock_id: itemStock.id,
        producto_id: itemStock.producto_id,
        nombre: itemStock.producto_nombre,
        sku: itemStock.producto_sku,
        maxStock: itemStock.cantidad,
        precio: parseFloat(itemStock.producto_precio) || parseFloat(itemStock.producto_precio_venta) || 0,
        cantidad: 1
      }];
    });
    setSearchProduct("");
    setShowProductDropdown(false);
  };

  /**
   * Ajusta la cantidad manual del producto respetando el máximo disponible.
   *
   * @param {number|string} stock_id
   * @param {string|number} qty
   */
  const handleUpdateQty = (stock_id, qty) => {
    const val = parseInt(qty, 10);
    if (isNaN(val) || val <= 0) return;

    setCarrito(prev => prev.map(i => {
      if (i.stock_id === stock_id) {
        return { ...i, cantidad: Math.min(val, i.maxStock) };
      }
      return i;
    }));
  };

  const handleRemoveItem = (stock_id) => {
    setCarrito(prev => prev.filter(i => i.stock_id !== stock_id));
  };

  const handleMontoChange = (e) => {
    const val = e.target.value.replace(/\D/g, "");
    setMontoRecibido(val);
  };

  const handleMontoAperturaChange = (e) => {
    const val = e.target.value.replace(/\D/g, "");
    setMontoApertura(val === "0" ? "" : val);
  };

  const handleMontoCierreChange = (e) => {
    const val = e.target.value.replace(/\D/g, "");
    setMontoCierre(val);
  };
  /**
   * Abre una sesión de caja operativa y sincroniza el estado del POS.
   */
  const handleAbrirCaja = async () => {
    if (isSubmitting || !montoApertura) return;

    setIsSubmitting(true);
    setErrorMsg("");

    try {
      const montoLimpio = montoApertura.replace(/[^\d]/g, "");
      const numericMonto = parseFloat(montoLimpio) || 0;

      console.log("Enviando apertura a servidor:", { monto_apertura: numericMonto });

      const response = await apiFetch("/ventas/apertura", {
        method: "POST",
        body: { monto_apertura: numericMonto }
      });

      console.log("Respuesta servidor:", response);

      const sesionId = response?.data?.id || response?.id;

      if (!sesionId) {
        throw new Error("El servidor no confirmó el inicio de turno correctamente.");
      }

      setShowAperturaModal(false);

      setCajaEstado({
        abierta: true,
        sesion: {
          id: sesionId,
          monto_apertura: montoApertura,
          estado: 'ABIERTA'
        }
      });

      setMontoApertura("");

    } catch (err) {
      console.error("Fallo Apertura de Caja:", err);
      setErrorMsg("No se pudo iniciar el turno: " + err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  /**
   * Cierra la sesión de caja y prepara un resumen visual del cuadre del turno.
   *
   * @returns {Promise<void>}
   */
  const handleCerrarCaja = async () => {
    setIsSubmitting(true);
    try {
      const res = await apiFetch("/ventas/cierre", {
        method: "POST",
        body: {
          monto_cierre: parseFloat(montoCierre) || 0,
          notas: notasCierre
        }
      });

      setSuccessCierre({
        esperado: res.data?.monto_ventas_esperado || 0,
        fisico: parseFloat(montoCierre) || 0,
        diferencia: (parseFloat(montoCierre) || 0) - (res.data?.monto_ventas_esperado || 0),
        fecha: new Date().toLocaleString()
      });

      setCajaEstado({ abierta: false, sesion: null });
      setShowCierreModal(false);
      setMontoCierre("");
      setNotasCierre("");
    } catch (err) {
      alert("Error al cerrar caja: " + err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const checkoutDisabled = !selectedCliente || carrito.length === 0 || isSubmitting || !cajaEstado.abierta;

  /**
   * Ejecuta la venta POS completa con factura, detalles y pago inicial.
   *
   * @returns {Promise<void>}
   */
  const handleCheckout = async () => {
    if (checkoutDisabled) return;
    setIsSubmitting(true);
    setErrorMsg("");

    try {
      const payload = {
        cliente_id: parseInt(selectedCliente, 10),
        monto_pago: montoRecibido ? parseFloat(montoRecibido) : 0,
        metodo_pago: metodoPago,
        motivo: "Venta Directa",
        detalles: carrito.map(i => ({
          producto_id: i.producto_id,
          almacen_id: parseInt(selectedAlmacen, 10),
          cantidad: i.cantidad,
          precio_unitario: i.precio
        }))
      };

      const response = await apiFetch("/ventas", {
        method: "POST",
        body: payload
      });

      setSuccessFactura(response?.data ?? response);

      setTimeout(() => resetPos(), 10000);

    } catch (err) {
      setErrorMsg(err.message || "Error al procesar la venta. Revisa el stock disponible.");
    } finally {
      setIsSubmitting(false);
    }
  };

  /**
   * Restablece la interfaz operativa después de una venta confirmada.
   */
  const resetPos = () => {
    setCarrito([]);
    setMontoRecibido("");
    setSearchProduct("");
    setSuccessFactura(null);
    setErrorMsg("");
  };

  const formatter = new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0
  });

  return (
    <div className="relative flex h-full flex-col overflow-hidden">
      <header className={`z-10 shrink-0 border-b border-slate-200/60 bg-white/40 px-6 py-6 backdrop-blur-xl md:px-10 min-h-[140px] shadow-sm ${showAperturaModal ? "pointer-events-none select-none" : ""}`}>
        <div className="flex w-full flex-col gap-6 xl:flex-row xl:items-center xl:justify-between">
          <div>
            <div className="pill w-fit bg-emerald-100 text-emerald-700 uppercase tracking-widest font-black text-[10px] px-3 py-1 rounded-full">Operación de Ventas</div>
            <h1 className="mt-4 text-2xl font-black text-slate-900 md:text-4xl tracking-tight">Ventas</h1>
            <p className="mt-2 text-sm text-slate-600 font-medium">Facturación e inventario sincronizados en tiempo real.</p>
            <div className="mt-4 flex items-center gap-3 rounded-2xl border border-slate-200 bg-white/70 px-4 py-3 shadow-sm">
              {config.LOGO_URL ? (
                <Image src={config.LOGO_URL} alt="Logo negocio" width={40} height={40} unoptimized className="h-10 w-10 rounded-xl object-cover" />
              ) : (
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-100 text-sm font-black text-slate-500">
                  {String(config.NOMBRE_EMPRESA || "E").slice(0, 1)}
                </div>
              )}
              <div>
                <div className="text-[10px] font-black uppercase tracking-[0.24em] text-slate-400">Negocio activo</div>
                <div className="text-sm font-black text-slate-900">{config.NOMBRE_EMPRESA || "Sistema de Facturación"}</div>
              </div>
            </div>
          </div>

          <div className="grid w-full gap-x-4 gap-y-4 md:grid-cols-[minmax(260px,1.2fr)_minmax(220px,0.95fr)_minmax(250px,1fr)] md:items-end xl:max-w-[860px]">
            <div className="flex min-w-0 flex-col">
              <label className="mb-1 ml-1 text-xs font-bold uppercase tracking-wider text-slate-500">Cliente</label>
              <select
                className="soft-input h-[52px] w-full py-2 bg-indigo-50/50 border-indigo-200 shadow-sm focus:ring-2 focus:ring-indigo-500 text-slate-900 font-bold"
                value={selectedCliente}
                onChange={(e) => setSelectedCliente(e.target.value)}
                disabled={cajaBloqueada}
              >
                <option value="" disabled className="font-normal text-slate-400">Seleccionar Cliente...</option>
                {clientes.map(c => (
                  <option key={c.id} value={c.id}>{c.nombre} (NIT: {c.numero_documento || c.documento})</option>
                ))}
              </select>
            </div>

            <div className="flex min-w-0 flex-col">
              <label className="mb-1 ml-1 text-xs font-bold uppercase tracking-wider text-slate-500">Almacén Origen</label>
              <select
                className="soft-input h-[52px] w-full py-2 bg-indigo-50/50 border-indigo-200 shadow-sm focus:ring-2 focus:ring-indigo-500 text-slate-900 font-bold"
                value={selectedAlmacen}
                onChange={(e) => setSelectedAlmacen(e.target.value)}
                disabled={cajaBloqueada}
              >
                <option value="" disabled className="font-normal text-slate-400">Sin Almacén...</option>
                {almacenes.map(a => (
                  <option key={a.id} value={a.id}>{a.nombre} - {a.ciudad}</option>
                ))}
              </select>
            </div>

            <div className="flex min-w-0 flex-col">
              <span className="mb-1 ml-1 text-xs font-bold uppercase tracking-wider text-slate-500">Estado de Caja</span>
              <div className="flex min-h-[52px] items-center justify-between gap-3 rounded-2xl border border-slate-200/50 bg-white/60 px-4 py-2 shadow-sm">
                <div className="flex min-w-0 items-center gap-3">
                  <div className={`h-3 w-3 shrink-0 rounded-full animate-pulse ${cajaEstado.abierta ? "bg-emerald-500 shadow-[0_0_10px_rgba(16,185,129,0.5)]" : "bg-rose-500 shadow-[0_0_10px_rgba(244,63,94,0.5)]"}`}></div>
                  <span className={`text-xs font-bold ${cajaEstado.abierta ? "text-emerald-700" : "text-rose-700"}`}>
                    {cajaEstado.abierta ? "ABIERTA / TURNO ACTIVO" : "CERRADA / SIN TURNO"}
                  </span>
                </div>
                {cajaEstado.abierta && (
                  <button
                    onClick={() => setShowCierreModal(true)}
                    disabled={cajaBloqueada}
                    className="shrink-0 rounded-lg bg-rose-50 px-3 py-1.5 text-[10px] font-black uppercase text-rose-600 transition-all hover:bg-rose-100"
                  >
                    Cerrar Caja
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </header>

      <div className={`flex-1 overflow-hidden flex flex-col md:flex-row bg-slate-50 ${cajaBloqueada ? "pointer-events-none select-none" : ""}`}>

        <div className="flex-1 flex flex-col overflow-hidden border-r border-slate-200/60 p-6 md:p-10 relative">

          <div className="relative mb-8" ref={dropdownRef}>
            <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-4">
              <svg className="h-5 w-5 text-indigo-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 4v16m8-8H4" />
              </svg>
            </div>
            <input
              type="text"
              className="w-full pl-12 pr-4 py-4 rounded-2xl bg-white border border-slate-200 shadow-lg shadow-slate-200/20 focus:outline-none focus:ring-4 focus:ring-indigo-500/10 focus:border-indigo-400 font-medium text-slate-900 text-lg transition-all placeholder:text-slate-400 disabled:opacity-50 disabled:cursor-not-allowed"
              placeholder="Escribe el nombre o SKU para agregar producto..."
              value={searchProduct || ""}
              onChange={(e) => {
                setSearchProduct(e.target.value);
                setShowProductDropdown(true);
              }}
              disabled={!selectedAlmacen || cajaBloqueada}
              title={!selectedAlmacen ? "Selecciona un almacén primero" : "Busca el producto a vender"}
            />

            {showProductDropdown && searchProduct.length > 0 && (
              <div className="absolute top-full left-0 right-0 mt-2 bg-white rounded-2xl shadow-2xl border border-slate-100 overflow-hidden z-20 max-h-72 overflow-y-auto">
                {filteredProducts.length > 0 ? (
                  <ul className="divide-y divide-slate-50">
                    {filteredProducts.map(fp => (
                      <li
                        key={fp.id}
                        className="px-6 py-4 hover:bg-indigo-50 cursor-pointer flex justify-between items-center group transition-colors"
                        onClick={() => handleAddProduct(fp)}
                      >
                        <div>
                          <p className="font-bold text-slate-900 group-hover:text-indigo-700">{fp.producto_nombre}</p>
                          <p className="text-xs text-slate-500 font-medium">SKU: {fp.producto_sku || 'N/A'}</p>
                        </div>
                        <div className="text-right">
                          <p className="font-black text-slate-900">{formatter.format(fp.producto_precio || fp.producto_precio_venta || 0)}</p>
                          <p className={`text-xs font-bold uppercase tracking-wider ${fp.cantidad > 0 ? 'text-emerald-600' : 'text-rose-500'}`}>
                            Stock: {fp.cantidad}
                          </p>
                        </div>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <div className="p-6 text-center text-slate-500 text-sm font-medium">
                    No se encontro ningun producto disponible con ese criterio en este almacen.
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="grid grid-cols-[3fr_1.5fr_1fr_1.5fr_auto] items-center rounded-xl bg-slate-200 px-6 py-3 border border-slate-200 shadow-inner mb-3">
            <span className="text-xs font-black uppercase tracking-widest text-slate-600">Descripción</span>
            <span className="text-xs font-black uppercase tracking-widest text-slate-600 text-right">Precio Ud.</span>
            <span className="text-xs font-black uppercase tracking-widest text-slate-600 text-center">Cant.</span>
            <span className="text-xs font-black uppercase tracking-widest text-slate-600 text-right">Subtotal</span>
            <span className="w-8"></span>
          </div>

          <div className="flex-1 overflow-y-auto px-1 pr-3 custom-scrollbar list-container">
            {carrito.length === 0 ? (
              <div className="w-full h-full flex flex-col items-center justify-center border-2 border-dashed border-slate-200 rounded-3xl opacity-60">
                <svg className="w-16 h-16 text-slate-400 mb-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z" />
                </svg>
                <p className="text-slate-500 font-bold uppercase tracking-widest text-sm">Carrito Vacio</p>
              </div>
            ) : (
              <div className="flex flex-col gap-2">
                {carrito.map(item => (
                  <div key={item.stock_id} className="grid grid-cols-[3fr_1.5fr_1fr_1.5fr_auto] items-center rounded-2xl bg-white px-6 py-4 shadow-sm border border-slate-100 transition-all hover:border-indigo-100 hover:shadow-md">
                    <div className="pr-4">
                      <p className="font-bold text-slate-900 truncate">{item.nombre}</p>
                      <p className="text-[10px] font-bold uppercase text-slate-400">SKU: {item.sku || 'N/A'}</p>
                    </div>
                    <div className="text-right pr-4 font-semibold text-slate-600">
                      {formatter.format(item.precio)}
                    </div>
                    <div className="flex justify-center flex-col items-center">
                      <input
                        type="number"
                        min="1"
                        max={item.maxStock}
                        value={item.cantidad || 0}
                        onChange={(e) => handleUpdateQty(item.stock_id, e.target.value)}
                        disabled={cajaBloqueada}
                        className="w-16 text-center font-black text-slate-900 bg-indigo-50 border-none rounded-lg focus:ring-2 focus:ring-indigo-500/50 py-1 shadow-inner"
                      />
                      <span className="text-[9px] mt-1 text-slate-400 font-bold">MAX: {item.maxStock}</span>
                    </div>
                    <div className="text-right font-black text-indigo-700 text-lg">
                      {formatter.format(item.precio * item.cantidad)}
                    </div>
                    <div className="flex justify-end pl-4">
                      <button
                        onClick={() => handleRemoveItem(item.stock_id)}
                        disabled={cajaBloqueada}
                        className="bg-rose-50 hover:bg-rose-100 text-rose-500 p-2 rounded-xl transition-colors"
                        title="Eliminar del carrito"
                      >
                        <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                        </svg>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="w-full md:w-[380px] bg-white border-l border-slate-200/70 p-8 flex flex-col shadow-[-10px_0_30px_rgba(0,0,0,0.02)] z-10 overflow-y-auto">
          <h3 className="text-indigo-900 font-bold uppercase tracking-widest text-xs border-b border-indigo-100 pb-3 mb-6 flex items-center gap-2">
            <svg className="w-4 h-4 text-indigo-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            Liquidacion y Pago
          </h3>

          <div className="space-y-4 mb-8">
            <div className="flex justify-between items-end">
              <span className="text-sm font-bold text-slate-500 uppercase tracking-widest">Subtotal</span>
              <span className="text-lg font-bold text-slate-900">{formatter.format(subtotals.subtotal)}</span>
            </div>
            <div className="flex justify-between items-end">
              <span className="text-sm font-bold text-slate-500 uppercase tracking-widest">IVA (19%)</span>
              <span className="text-lg font-bold text-slate-900">{formatter.format(subtotals.iva)}</span>
            </div>
            <div className="h-px bg-slate-200 w-full my-2"></div>
            <div className="flex justify-between items-end pb-2">
              <span className="text-base font-black text-slate-800 uppercase tracking-widest">A Pagar</span>
              <span className="text-4xl font-black text-indigo-600 tracking-tighter">{formatter.format(subtotals.neto)}</span>
            </div>
          </div>

          <div className="space-y-5 bg-slate-50 p-5 rounded-3xl border border-slate-100 shadow-inner">
            <label className="block text-[10px] font-bold uppercase tracking-[0.2em] text-cyan-700">
              Metodo de Pago
              <select
                className="mt-2 w-full py-2.5 bg-white border border-slate-200 rounded-xl shadow-sm focus:ring-2 focus:ring-indigo-500 text-slate-900 font-bold px-3 transition-all"
                value={metodoPago}
                onChange={(e) => setMetodoPago(e.target.value)}
                disabled={cajaBloqueada}
              >
                <option value="EFECTIVO">Efectivo</option>
                <option value="TARJETA">Tarjeta C/D</option>
                <option value="TRANSFERENCIA">Transferencia / Nequi</option>
                <option value="CREDITO">Credito (Abono)</option>
              </select>
            </label>

            <label className="block text-[10px] font-bold uppercase tracking-[0.2em] text-emerald-700">
              Contado (Monto Recibido)
              <div className="relative mt-2">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 font-bold text-lg">$</span>
                <input
                  type="text"
                  value={montoRecibido ? Number(montoRecibido).toLocaleString('es-CO') : ''}
                  onChange={handleMontoChange}
                  disabled={cajaBloqueada}
                  placeholder="Ej. 150.000"
                  className="w-full pl-10 pr-4 py-3 rounded-xl bg-white border border-slate-200 shadow-sm focus:outline-none focus:ring-2 focus:ring-emerald-400 font-black text-slate-900 text-xl transition-all"
                />
              </div>
            </label>

            {(subtotals.neto > 0 && montoRecibido.length > 0) && (
              <div className={`mt-4 p-4 rounded-xl border-2 flex justify-between items-center transition-all ${parseFloat(montoRecibido) >= subtotals.neto ? 'bg-emerald-50 border-emerald-200/50 shadow-[0_0_15px_rgba(16,185,129,0.15)]' : 'bg-amber-50 border-amber-200/50'}`}>
                <span className={`text-[10px] pr-2 font-black uppercase tracking-widest ${parseFloat(montoRecibido) >= subtotals.neto ? 'text-emerald-700' : 'text-amber-700'}`}>
                  {parseFloat(montoRecibido) >= subtotals.neto ? 'Cambio Devuelto' : 'Saldo Pendiente'}
                </span>
                <span className={`text-xl font-black tracking-tight ${parseFloat(montoRecibido) >= subtotals.neto ? 'text-emerald-600' : 'text-amber-600'}`}>
                  {formatter.format(Math.abs(parseFloat(montoRecibido) - subtotals.neto))}
                </span>
              </div>
            )}
          </div>

          {errorMsg && (
            <p className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-bold text-rose-600 border-l-4 border-l-rose-500 shadow-sm">
              {errorMsg}
            </p>
          )}

          <div className="mt-auto pt-6 border-t border-slate-100">
            <button
              onClick={handleCheckout}
              disabled={checkoutDisabled}
              className={`w-full py-4 rounded-2xl font-black flex justify-center items-center gap-2 text-lg uppercase tracking-wider shadow-xl transition-all duration-300
                 ${checkoutDisabled
                  ? 'bg-slate-200 text-slate-400 shadow-none cursor-not-allowed'
                  : 'bg-indigo-600 text-white hover:bg-indigo-500 hover:shadow-[0_0_20px_rgba(99,102,241,0.4)] hover:-translate-y-1'}`}
            >
              {isSubmitting ? 'Procesando...' : 'Finalizar Venta'}
              {!isSubmitting && (
                <svg className="w-5 h-5 ml-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                </svg>
              )}
            </button>
          </div>
        </div>
      </div>

      {!cajaEstado.abierta && !isLoadingCaja && !showAperturaModal && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-900/45 px-4 backdrop-blur-[2px]">
          <div className="flex w-full max-w-sm flex-col items-center rounded-3xl border border-slate-200 bg-white p-10 text-center shadow-2xl animate-in fade-in zoom-in-95 duration-300">
            <div className="mb-6 flex h-20 w-20 items-center justify-center rounded-full bg-rose-100 ring-8 ring-rose-50">
              <svg className="w-10 h-10 text-rose-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
              </svg>
            </div>
            <h2 className="text-2xl font-black text-slate-900 mb-2 whitespace-nowrap">Atención: Caja Cerrada</h2>
            <p className="text-sm text-slate-500 font-medium mb-8">Debes iniciar un turno de venta para poder procesar facturas en este terminal.</p>
            <button
              onClick={() => setShowAperturaModal(true)}
              className="w-full py-4 bg-indigo-600 hover:bg-indigo-700 text-white font-black uppercase tracking-widest rounded-2xl shadow-xl shadow-indigo-200 transition-all hover:-translate-y-1"
            >
              Abrir Caja ahora
            </button>
          </div>
        </div>
      )}

      {showAperturaModal && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-indigo-950/60 backdrop-blur-sm px-4">
          <div className="bg-white w-full max-w-md p-8 rounded-3xl shadow-2xl border-t-8 border-indigo-500">
            <h3 className="text-2xl font-black text-slate-900 mb-2">Apertura de Caja</h3>
            <p className="text-sm text-slate-500 font-medium mb-6">Ingresa el monto base con el que inicias el turno.</p>

            <label className="block text-xs font-black uppercase tracking-widest text-slate-400 mb-2 ml-1">Monto Inicial (Base)</label>
            <div className="relative mb-8">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 font-bold text-lg">$</span>
              <input
                type="text"
                value={montoApertura ? Number(montoApertura).toLocaleString('es-CO') : ""}
                onChange={handleMontoAperturaChange}
                readOnly={isSubmitting}
                placeholder="0"
                className={`w-full pl-10 pr-4 py-4 rounded-2xl border font-black text-slate-900 text-2xl transition-all 
                  ${isSubmitting
                    ? "bg-slate-100 border-slate-200 opacity-70 cursor-not-allowed text-slate-500"
                    : "bg-slate-50 border-slate-200 focus:ring-4 focus:ring-indigo-100 focus:border-indigo-400"
                  }`}
                autoFocus
              />
            </div>
            {errorMsg && (
              <div className="mb-6 p-4 rounded-2xl bg-rose-50 border border-rose-200 animate-in slide-in-from-top-2">
                <p className="text-xs font-black text-rose-600 uppercase tracking-widest mb-1">Error de Sistema</p>
                <p className="text-sm font-medium text-rose-500">{errorMsg}</p>
              </div>
            )}

            <div className="flex gap-3">
              <button
                onClick={() => setShowAperturaModal(false)}
                className="flex-1 py-4 bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold uppercase tracking-widest rounded-2xl transition-all"
              >
                Cancelar
              </button>
              <button
                onClick={handleAbrirCaja}
                disabled={isSubmitting}
                className="flex-[2] py-4 bg-indigo-600 hover:bg-indigo-700 text-white font-black uppercase tracking-widest rounded-2xl shadow-lg shadow-indigo-200 transition-all"
              >
                {isSubmitting ? "Abriendo..." : "Confirmar Apertura"}
              </button>
            </div>
          </div>
        </div>
      )}

      {showCierreModal && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-indigo-950/60 backdrop-blur-sm px-4">
          <div className="bg-white w-full max-w-md p-8 rounded-3xl shadow-2xl border-t-8 border-rose-500">
            <h3 className="text-2xl font-black text-slate-900 mb-2">Cierre de Caja</h3>
            <p className="text-sm text-slate-500 font-medium mb-6">Realiza el arqueo físico y reporta el total en efectivo.</p>

            <div className="space-y-6">
              <div>
                <label className="block text-xs font-black uppercase tracking-widest text-slate-400 mb-2 ml-1">Monto de Cierre (Fisico)</label>
                <div className="relative">
                  <span className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-400 font-bold text-lg">$</span>
                  <input
                    type="text"
                    value={montoCierre ? Number(montoCierre).toLocaleString('es-CO') : ""}
                    onChange={handleMontoCierreChange}
                    placeholder="Total en efectivo..."
                    className="w-full pl-10 pr-4 py-4 rounded-2xl bg-slate-50 border border-slate-200 focus:ring-4 focus:ring-rose-100 focus:border-rose-400 font-black text-slate-900 text-2xl transition-all"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-black uppercase tracking-widest text-slate-400 mb-2 ml-1">Observaciones / Novedades</label>
                <textarea
                  value={notasCierre}
                  onChange={(e) => setNotasCierre(e.target.value)}
                  placeholder="Ej: Faltante de 500, billete roto..."
                  className="w-full p-4 rounded-2xl bg-slate-50 border border-slate-200 focus:ring-2 focus:ring-rose-200 min-h-[100px] text-sm text-slate-700 font-medium"
                />
              </div>
            </div>

            <div className="flex gap-3 mt-8">
              <button
                onClick={() => setShowCierreModal(false)}
                className="flex-1 py-4 bg-slate-100 hover:bg-slate-200 text-slate-600 font-bold uppercase tracking-widest rounded-2xl transition-all"
              >
                Volver
              </button>
              <button
                onClick={handleCerrarCaja}
                disabled={isSubmitting || !montoCierre}
                className="flex-[2] py-4 bg-rose-600 hover:bg-rose-700 text-white font-black uppercase tracking-widest rounded-2xl shadow-lg shadow-rose-200 transition-all"
              >
                {isSubmitting ? "Cerrando..." : "Cerrar Turno"}
              </button>
            </div>
          </div>
        </div>
      )}

      {successFactura && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-indigo-950/70 backdrop-blur-md px-4 py-8 pointer-events-auto">
          <div className="bg-white w-full max-w-md p-10 rounded-3xl shadow-2xl animate-in fade-in zoom-in-95 duration-300 text-center border-t-8 border-t-emerald-500 relative overflow-hidden">
            <div className="mx-auto w-24 h-24 bg-emerald-100 rounded-full flex items-center justify-center mb-6 shadow-inner ring-8 ring-emerald-50">
              <svg className="w-12 h-12 text-emerald-500 drop-shadow-sm" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3.5} d="M5 13l4 4L19 7" />
              </svg>
            </div>

            <h2 className="text-3xl font-black text-slate-900 tracking-tight">¡Venta Exitosa!</h2>
            <p className="mt-3 text-sm text-slate-500 font-medium px-4">
              La transaccion ACID se completo, el inventario ha sido devengado y el comprobante validado.
            </p>

            <div className="mt-6 mb-8 bg-slate-50/50 rounded-2xl p-5 border border-slate-100 divide-y divide-slate-100 relative overflow-hidden text-left">
              <div className="absolute top-0 right-0 w-32 h-32 bg-emerald-50 rounded-full opacity-50 blur-3xl -mr-16 -mt-16 pointer-events-none"></div>
              <div className="flex justify-between items-center py-2 relative z-10">
                <span className="text-xs uppercase font-bold tracking-widest text-slate-400">Nº Fac</span>
                <span className="text-sm font-black text-indigo-700 border-b-2 border-indigo-200">{successFactura.numero_factura}</span>
              </div>
              <div className="flex justify-between items-center py-2 relative z-10">
                <span className="text-xs uppercase font-bold tracking-widest text-slate-400">Estado BD</span>
                <span className={`text-[10px] font-black uppercase tracking-widest px-2 py-0.5 rounded-md ${successFactura.estado === 'PAGADA' ? 'bg-emerald-100 text-emerald-700 border border-emerald-200' : 'bg-amber-100 text-amber-700 border border-amber-200'}`}>
                  {successFactura.estado}
                </span>
              </div>
              <div className="flex justify-between items-center py-2 relative z-10">
                <span className="text-xs uppercase font-bold tracking-widest text-slate-400">Neto</span>
                <span className="text-sm font-black text-slate-900">{formatter.format(successFactura.total)}</span>
              </div>
            </div>

            <button
              onClick={resetPos}
              className="w-full py-4 bg-slate-900 hover:bg-slate-800 text-white font-black uppercase tracking-[0.2em] text-sm rounded-2xl transition-all hover:shadow-[0_0_20px_rgba(0,0,0,0.2)]"
            >
              Nueva Venta
            </button>
          </div>
        </div>
      )}

      {successCierre && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/80 backdrop-blur-xl px-4 py-8">
          <div className="bg-white w-full max-w-lg p-10 rounded-[2.5rem] shadow-2xl border border-slate-200 animate-in zoom-in-95 duration-500 overflow-hidden relative">
            <div className="absolute top-0 left-0 w-full h-2 bg-gradient-to-r from-emerald-400 via-teal-500 to-indigo-600"></div>

            <div className="text-center mb-10">
              <div className="mx-auto w-24 h-24 bg-emerald-50 rounded-full flex items-center justify-center mb-6 ring-8 ring-emerald-50/50">
                <svg className="w-12 h-12 text-emerald-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
                </svg>
              </div>
              <h2 className="text-3xl font-black text-slate-900 tracking-tight">Cierre de Caja Confirmado</h2>
              <p className="mt-2 text-slate-500 font-medium">El turno ha sido auditado y guardado correctamente.</p>
            </div>

            <div className="space-y-4 bg-slate-50 rounded-3xl p-8 mb-10 border border-slate-100">
              <div className="flex justify-between items-center pb-4 border-b border-slate-200/60">
                <span className="text-sm font-bold text-slate-400 uppercase tracking-widest">Base + Ventas</span>
                <span className="text-lg font-black text-slate-900">{formatter.format(successCierre.esperado)}</span>
              </div>
              <div className="flex justify-between items-center py-2">
                <span className="text-sm font-bold text-slate-400 uppercase tracking-widest">Monto Físico</span>
                <span className="text-lg font-black text-indigo-600">{formatter.format(successCierre.fisico)}</span>
              </div>
              <div className={`flex justify-between items-center pt-4 border-t border-slate-200/60`}>
                <span className="text-sm font-bold text-slate-400 uppercase tracking-widest">Diferencia (Cuadre)</span>
                <span className={`text-xl font-black ${successCierre.diferencia === 0 ? 'text-emerald-600' : successCierre.diferencia > 0 ? 'text-blue-600' : 'text-rose-600'}`}>
                  {successCierre.diferencia === 0 ? "SIN DIFERENCIA" : formatter.format(successCierre.diferencia)}
                </span>
              </div>
            </div>

            <button
              onClick={() => setSuccessCierre(null)}
              className="w-full py-5 bg-slate-900 hover:bg-slate-800 text-white font-black uppercase tracking-[0.25em] text-sm rounded-2xl shadow-xl transition-all active:scale-95"
            >
              Cerrar Resumen de Turno
            </button>
          </div>
        </div>
      )}

      <style dangerouslySetInnerHTML={{
        __html: `
        .list-container::-webkit-scrollbar { width: 6px; }
        .list-container::-webkit-scrollbar-track { background: transparent; }
        .list-container::-webkit-scrollbar-thumb { background-color: #cbd5e1; border-radius: 10px; }
      `}} />
    </div>
  );
}
