/**
 * @file page.js
 * @description Tablero Operativo de Inventario y Catálogo (Productos). Administra 
 * la hoja de vida (SKU, coste, impuesto) de todos los bienes transaccionales.
 */

"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { apiFetch } from "@/lib/api";
import { decodeAccessToken } from "@/lib/auth";

const INITIAL_FORM = {
  sku: "",
  nombre: "",
  descripcion: "",
  categoria: "",
  precio_compra: "",
  precio_venta: "",
  impuesto_id: "",
  almacen_id: "", // For initial stock assignment
  stock_inicial: 0,
};

export default function ProductosPage() {
  const [productos, setProductos] = useState([]);
  const [impuestos, setImpuestos] = useState([]);
  const [almacenes, setAlmacenes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [userRole, setUserRole] = useState(null);

  // Modal states
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [form, setForm] = useState(INITIAL_FORM);
  const [formError, setFormError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [selectedId, setSelectedId] = useState(null);

  // Inactivation states
  const [productToToggle, setProductToToggle] = useState(null);
  const [isToggling, setIsToggling] = useState(false);
  const [productToDelete, setProductToDelete] = useState(null);
  const [isDeletingProduct, setIsDeletingProduct] = useState(false);

  // Search
  const [searchTerm, setSearchTerm] = useState("");

  // Pagination state
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 20,
    totalPages: 1,
    totalCount: 0,
  });

  // Toast state
  const [toast, setToast] = useState(null);

  const showToast = (message, type = "success") => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  };

  const fetchData = useCallback(
    async (page = 1) => {
      setLoading(true);
      setError("");
      try {
        const response = await apiFetch(
          `/productos?page=${page}&limit=${pagination.limit}${searchTerm ? `&search=${searchTerm}` : ""}`,
        );
        const items = response?.data?.items ?? [];
        const meta = response?.data?.meta ?? {};

        setProductos(Array.isArray(items) ? items : []);
        setPagination((prev) => ({
          ...prev,
          page: meta.page || page,
          totalPages: meta.totalPages || 1,
          totalCount: meta.totalCount || 0,
        }));
      } catch (err) {
        setError("Error al cargar productos: " + (err?.message || "Servidor no disponible."));
      } finally {
        setLoading(false);
      }
    },
    [pagination.limit, searchTerm],
  );

  const fetchAuxiliarData = useCallback(async (role) => {
    try {
      const shouldLoadTaxes = ["SUPERUSUARIO", "ADMIN"].includes(role);
      const requests = [apiFetch("/almacenes")];
      if (shouldLoadTaxes) {
        requests.unshift(apiFetch("/impuestos"));
      }

      const results = await Promise.all(requests);
      const impResp = shouldLoadTaxes ? results[0] : null;
      const almResp = shouldLoadTaxes ? results[1] : results[0];

      const impItems = impResp?.data?.items ?? impResp?.data ?? impResp ?? [];
      const almItems = almResp?.data?.items ?? almResp?.data ?? almResp ?? [];

      setImpuestos(shouldLoadTaxes && Array.isArray(impItems) ? impItems.filter((i) => i.activo) : []);
      setAlmacenes(Array.isArray(almItems) ? almItems.filter((a) => a.activo) : []);
    } catch (e) {
      console.error("Error fetching auxiliary data:", e);
    }
  }, []);

  useEffect(() => {
    const payload = decodeAccessToken();
    const role = String(payload?.rol || payload?.role || "")
      .trim()
      .toUpperCase();
    if (role) setUserRole(role);
    fetchAuxiliarData(role);
  }, [fetchAuxiliarData]);

  // Debounced search effect
  useEffect(() => {
    const handler = setTimeout(
      () => {
        fetchData(1); // Siempre resetear a pág 1 al buscar
      },
      searchTerm ? 400 : 0,
    );
    return () => clearTimeout(handler);
  }, [fetchData, searchTerm]);

  const isReadOnly = useMemo(() => ["AUDITOR", "CONTADOR", "VENDEDOR"].includes(userRole), [userRole]);

  const filteredItems = productos; // Confiar en el filtrado del servidor

  const handleOpenModal = async (producto = null) => {
    if (isReadOnly) return;
    if (producto) {
      try {
        const response = await apiFetch(`/productos/${producto.id}`);
        producto = response?.data || producto;
      } catch {
        producto = producto || {};
      }

      setForm({
        sku: producto.sku || "",
        nombre: producto.nombre || "",
        descripcion: producto.descripcion || "",
        categoria: producto.categoria || "",
        precio_compra: producto.precio_compra || "",
        precio_venta: producto.precio_venta || "",
        impuesto_id: producto.impuesto_id || "",
        almacen_id: "", // Not usually editable as "initial stock"
        stock_inicial: producto.stock_total || 0,
      });
      setIsEditing(true);
      setSelectedId(producto.id);
    } else {
      setForm(INITIAL_FORM);
      setIsEditing(false);
      setSelectedId(null);
    }
    setFormError("");
    setIsModalOpen(true);
  };

  const validateForm = () => {
    if (!form.sku.trim()) return "El código SKU es obligatorio.";
    if (!form.nombre.trim()) return "El nombre del producto es obligatorio.";
    if (!form.precio_venta || isNaN(parseFloat(form.precio_venta)))
      return "El precio de venta debe ser un número válido.";
    if (!form.impuesto_id) return "Debe asignar un impuesto al producto.";
    if (!isEditing && !form.almacen_id) return "Debe seleccionar un almacén para el stock inicial.";
    return null;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError("");

    const validationMsg = validateForm();
    if (validationMsg) {
      setFormError(validationMsg);
      return;
    }

    setIsSubmitting(true);
    try {
      const method = isEditing ? "PUT" : "POST";
      const path = isEditing ? `/productos/${selectedId}` : "/productos";

      // Asegurar tipos numéricos y persistencia de campos
      const payload = {
        ...form,
        precio: parseFloat(form.precio_venta || 0),
        precio_venta: parseFloat(form.precio_venta || 0),
        precio_compra: parseFloat(form.precio_compra || 0),
        stock_inicial: parseInt(form.stock_inicial || 0),
        categoria: form.categoria || "",
      };

      await apiFetch(path, {
        method,
        body: payload,
      });

      showToast(`Producto ${isEditing ? "actualizado" : "creado"} correctamente.`);
      setIsModalOpen(false);

      if (!isEditing) {
        fetchData(1); // Reset to first page to see the new item (at the top with DESC)
      } else {
        fetchData(pagination.page); // Stay on current page
      }
    } catch (err) {
      setFormError(err?.message || "Error al procesar la solicitud.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleStatus = async () => {
    if (!productToToggle) return;
    setIsToggling(true);
    try {
      await apiFetch(`/productos/${productToToggle.id}`, {
        method: "PUT",
        body: { activo: !productToToggle.activo },
      });
      showToast(`Producto ${productToToggle.activo ? "inactivado" : "activado"} correctamente.`);
      setProductToToggle(null);
      fetchData(pagination.page);
    } catch (err) {
      showToast(err?.message || "Error al cambiar estado.", "error");
    } finally {
      setIsToggling(false);
    }
  };

  const handleDeleteProduct = async () => {
    if (!productToDelete) return;
    setIsDeletingProduct(true);
    try {
      await apiFetch(`/productos/${productToDelete.id}`, { method: "DELETE" });
      showToast("Producto procesado por endpoint de eliminación correctamente.");
      setProductToDelete(null);
      fetchData(pagination.page);
    } catch (err) {
      showToast(err?.message || "No se pudo eliminar/inactivar el producto.", "error");
    } finally {
      setIsDeletingProduct(false);
    }
  };

  const formatCurrency = (value) => {
    return new Intl.NumberFormat("es-CO", {
      style: "currency",
      currency: "COP",
      minimumFractionDigits: 2,
    }).format(value);
  };

  // Resolve tax name: prefer JOIN data, fall back to loaded impuestos list
  const resolveImpuesto = (producto) => {
    if (producto.impuesto_nombre) {
      return { nombre: producto.impuesto_nombre, porcentaje: producto.impuesto_porcentaje };
    }
    const found = impuestos.find((i) => i.id === producto.impuesto_id || i.id === Number(producto.impuesto_id));
    if (found) return { nombre: found.nombre, porcentaje: found.porcentaje };
    return { nombre: "S/I", porcentaje: null };
  };

  // Determine stock status badge
  const getStockBadge = (producto) => {
    const stock = Number(producto.stock_actual ?? 0);
    const minimo = Number(producto.stock_minimo ?? 0);
    const activo = Boolean(producto.activo);
    if (stock === 0) return { label: "AGOTADO", cls: "bg-rose-50 text-rose-700 border-rose-100", dot: "bg-rose-500" };
    if (activo && stock <= minimo)
      return { label: "STOCK BAJO", cls: "bg-orange-50 text-orange-700 border-orange-100", dot: "bg-orange-500" };
    if (activo)
      return { label: "DISPONIBLE", cls: "bg-emerald-50 text-emerald-700 border-emerald-100", dot: "bg-emerald-500" };
    return { label: "INACTIVO", cls: "bg-slate-100 text-slate-500 border-slate-200", dot: "bg-slate-400" };
  };

  const formProfit = useMemo(() => {
    const compra = parseFloat(form.precio_compra) || 0;
    const venta = parseFloat(form.precio_venta) || 0;
    let impPorcentaje = 0;
    if (form.impuesto_id) {
      const found = impuestos.find(
        (item) => item.id === Number(form.impuesto_id) || String(item.id) === String(form.impuesto_id),
      );
      if (found) impPorcentaje = parseFloat(found.porcentaje) || 0;
    }
    const precioBase = venta / (1 + impPorcentaje / 100);
    const valorImpuesto = venta - precioBase;
    const utilidad = precioBase - compra;
    const margen = precioBase > 0 ? (utilidad / precioBase) * 100 : 0;

    return { precioBase, valorImpuesto, utilidad, margen };
  }, [form.precio_compra, form.precio_venta, form.impuesto_id, impuestos]);

  return (
    <div className="glass-card relative flex h-full flex-col overflow-hidden">
      <header className="z-50 shrink-0 border-b border-slate-200/60 bg-white/40 px-6 py-6 backdrop-blur-xl md:px-10 transition-shadow">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="pill w-fit bg-blue-100 text-blue-700 font-bold uppercase tracking-widest text-[10px]">
              Catálogo de Productos
            </div>
            <h1 className="mt-4 text-2xl font-semibold text-slate-900 md:text-3xl">Gestión de Productos</h1>
            <p className="mt-2 text-sm text-slate-600">Administra el inventario, precios e impuestos asignados.</p>
          </div>
          {!isReadOnly && (
            <button
              onClick={() => handleOpenModal()}
              className="cta-button flex items-center justify-center gap-2 px-6"
            >
              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
              </svg>
              Nuevo Producto
            </button>
          )}
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-4">
          <div className="relative flex-1 min-w-[300px]">
            <svg
              className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
                d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
              />
            </svg>
            <input
              type="text"
              placeholder="Buscar por SKU, Nombre o Categoría..."
              className="soft-input w-full !pl-10 !pr-10 text-sm text-slate-950 font-bold shadow-sm placeholder:text-slate-400 placeholder:font-normal"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
            {searchTerm && (
              <button
                onClick={() => setSearchTerm("")}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors"
              >
                <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            )}
          </div>
          <div className="flex items-center gap-3 bg-white/50 backdrop-blur-md p-1.5 rounded-2xl border border-slate-200 shadow-sm transition-all hover:shadow-md">
            <button
              disabled={pagination.page <= 1 || loading}
              onClick={() => fetchData(pagination.page - 1)}
              className="h-9 px-4 rounded-xl text-[10px] font-black uppercase tracking-widest text-slate-500 bg-white border border-slate-200 hover:border-slate-950 hover:text-slate-950 disabled:opacity-20 disabled:cursor-not-allowed transition-all"
            >
              Anterior
            </button>

            <div className="flex items-center gap-1">
              {(() => {
                const total = pagination.totalPages;
                const current = pagination.page;
                let pages = [];
                let start = Math.max(1, current - 1);
                let end = Math.min(total, start + 2);
                if (end - start < 2) start = Math.max(1, end - 2);

                for (let i = start; i <= end; i++) pages.push(i);

                return pages.map((num) => (
                  <button
                    key={num}
                    onClick={() => fetchData(num)}
                    className={`h-9 w-9 rounded-xl text-xs font-black transition-all border ${current === num
                        ? "bg-slate-900 text-white border-slate-900 shadow-md scale-105"
                        : "bg-white text-slate-400 border-slate-200 hover:border-slate-400 hover:text-slate-900"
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
              className="h-9 px-4 rounded-xl text-[10px] font-black uppercase tracking-widest text-slate-500 bg-white border border-slate-200 hover:border-slate-950 hover:text-slate-950 disabled:opacity-20 disabled:cursor-not-allowed transition-all"
            >
              Siguiente
            </button>
          </div>

          <div className="flex items-center gap-2 px-4 py-2 bg-slate-100 rounded-xl border border-slate-200 shadow-inner">
            <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Registros:</span>
            <span className="text-sm font-black text-blue-600">{pagination.totalCount}</span>
          </div>
        </div>
      </header>

      <div className="flex-1 overflow-x-auto scrollbar-thin scrollbar-thumb-slate-300 scrollbar-track-transparent rounded-3xl">
        <div className="min-w-[2080px] 2xl:min-w-[2240px] px-6 md:px-10 pb-10">
          <table className="w-full table-fixed border-separate border-spacing-y-2">
            <colgroup>
              <col style={{ width: "150px" }} />
              <col style={{ width: "300px" }} />
              <col style={{ width: "350px" }} />
              <col style={{ width: "190px" }} />
              <col style={{ width: "160px" }} />
              <col style={{ width: "160px" }} />
              <col style={{ width: "180px" }} />
              <col style={{ width: "110px" }} />
              <col style={{ width: "160px" }} />
              <col style={{ width: "140px" }} />
              <col style={{ width: "250px" }} />
            </colgroup>
            <thead>
              <tr className="sticky top-0 z-30">
                <th colSpan={11} className="p-0">
                  <div className="grid grid-cols-[150px_300px_350px_190px_160px_160px_180px_110px_160px_140px_200px] items-center rounded-2xl bg-blue-100 py-4 border-2 border-slate-900 shadow-md divide-x divide-black/50 text-xs font-bold uppercase tracking-wider text-slate-500 whitespace-nowrap">
                    <span className="text-center">SKU / Código</span>
                    <span className="text-center">Nombre del Producto</span>
                    <span className="text-center">Descripción</span>
                    <span className="text-center">Categoría</span>
                    <span className="text-center">Precio Compra</span>
                    <span className="text-center">Precio Venta</span>
                    <span className="text-center">Rentabilidad</span>
                    <span className="text-center">Impuesto</span>
                    <span className="text-center">Stock Total</span>
                    <span className="text-center">Estado</span>
                    <span className="text-center">Acciones</span>
                  </div>
                </th>
              </tr>
            </thead>
            <tbody className="before:block before:h-2">
              {loading ? (
                <tr>
                  <td colSpan="9" className="py-20 text-center">
                    <div className="flex flex-col items-center gap-4 animate-pulse">
                      <div className="h-10 w-10 rounded-full border-4 border-slate-100 border-t-blue-500 animate-spin"></div>
                      <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                        Sincronizando Catálogo...
                      </span>
                    </div>
                  </td>
                </tr>
              ) : error ? (
                <tr>
                  <td colSpan="9" className="py-10 text-center">
                    <p className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 mx-auto max-w-md">
                      {error}
                    </p>
                  </td>
                </tr>
              ) : filteredItems.length === 0 ? (
                <tr>
                  <td
                    colSpan="9"
                    className="py-32 text-center text-[10px] font-black text-slate-400 uppercase tracking-[0.3em] border-2 border-dashed border-slate-200 rounded-3xl"
                  >
                    No se encontraron productos.
                  </td>
                </tr>
              ) : (
                filteredItems.map((producto) => (
                  <tr
                    key={producto.id}
                    className="group transition-all duration-300 hover:-translate-y-1 whitespace-nowrap"
                  >
                    <td className="px-6 py-2 bg-white border-y border-l border-slate-900/30 rounded-l-2xl text-center">
                      <span className="text-sm font-black text-slate-900 tracking-tighter uppercase">
                        {producto.sku}
                      </span>
                    </td>
                    <td className="px-6 py-2 bg-white border-y border-slate-900/30 text-center relative before:content-[''] before:absolute before:left-0 before:top-1/2 before:-translate-y-1/2 before:h-6 before:w-px before:bg-slate-900/30">
                      <div className="flex flex-col items-center">
                        <span className="text-sm font-semibold text-slate-900">{producto.nombre}</span>
                        <span className="text-[9px] text-slate-400 font-bold">ID: {producto.id}</span>
                      </div>
                    </td>
                    <td className="px-6 py-2 bg-white border-y border-slate-900/30 text-center relative before:content-[''] before:absolute before:left-0 before:top-1/2 before:-translate-y-1/2 before:h-6 before:w-px before:bg-slate-900/30">
                      <span className="text-sm font-medium text-slate-600 whitespace-nowrap">
                        {producto.descripcion ? (
                          producto.descripcion
                        ) : (
                          <span className="text-slate-300 italic">Sin descripción</span>
                        )}
                      </span>
                    </td>
                    <td className="px-6 py-2 bg-white border-y border-slate-900/30 text-center relative before:content-[''] before:absolute before:left-0 before:top-1/2 before:-translate-y-1/2 before:h-6 before:w-px before:bg-slate-900/30">
                      <span className="inline-flex px-2 py-1 rounded-md bg-slate-100 text-slate-600 text-[10px] font-black uppercase tracking-tight">
                        {producto.categoria || "General"}
                      </span>
                    </td>
                    <td className="px-6 py-2 bg-white border-y border-slate-900/30 text-center relative before:content-[''] before:absolute before:left-0 before:top-1/2 before:-translate-y-1/2 before:h-6 before:w-px before:bg-slate-900/30">
                      <span className="text-sm font-black text-rose-600 font-mono">
                        {formatCurrency(producto.precio_compra || 0)}
                      </span>
                    </td>
                    <td className="px-6 py-2 bg-white border-y border-slate-900/30 text-center relative before:content-[''] before:absolute before:left-0 before:top-1/2 before:-translate-y-1/2 before:h-6 before:w-px before:bg-slate-900/30">
                      {(() => {
                        const impPorcentaje = resolveImpuesto(producto).porcentaje || 0;
                        const precioBase = parseFloat(producto.precio_venta || 0) / (1 + impPorcentaje / 100);
                        return (
                          <div className="flex flex-col items-center">
                            <span className="text-sm font-black text-emerald-600 font-mono">
                              {formatCurrency(producto.precio_venta)}
                            </span>
                            <span className="text-[9px] text-slate-400 font-bold mt-0.5">
                              Base: {formatCurrency(precioBase)}
                            </span>
                          </div>
                        );
                      })()}
                    </td>
                    <td className="px-6 py-2 bg-white border-y border-slate-900/30 text-center relative before:content-[''] before:absolute before:left-0 before:top-1/2 before:-translate-y-1/2 before:h-6 before:w-px before:bg-slate-900/30">
                      {(() => {
                        const impPorcentaje = resolveImpuesto(producto).porcentaje || 0;
                        const venta = parseFloat(producto.precio_venta || 0);
                        const compra = parseFloat(producto.precio_compra || 0);
                        const precioBase = venta / (1 + impPorcentaje / 100);
                        const utilidad = precioBase - compra;
                        const margen = precioBase > 0 ? (utilidad / precioBase) * 100 : 0;

                        let badgeColor = "bg-rose-50 text-rose-700 border-rose-200";
                        if (margen > 20) badgeColor = "bg-emerald-50 text-emerald-700 border-emerald-200";
                        else if (margen >= 10) badgeColor = "bg-amber-50 text-amber-700 border-amber-200";

                        return (
                          <div className="flex flex-col items-center justify-center gap-1">
                            <span
                              className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-black uppercase border ${badgeColor}`}
                            >
                              {margen.toFixed(1)}%
                            </span>
                            <span className="text-[9px] text-slate-400 font-bold font-mono">
                              {utilidad >= 0 ? "+" : ""}
                              {formatCurrency(utilidad)}
                            </span>
                          </div>
                        );
                      })()}
                    </td>
                    <td className="px-6 py-2 bg-white border-y border-slate-900/30 text-center relative before:content-[''] before:absolute before:left-0 before:top-1/2 before:-translate-y-1/2 before:h-6 before:w-px before:bg-slate-900/30">
                      {(() => {
                        const imp = resolveImpuesto(producto);
                        return (
                          <div className="flex flex-col items-center">
                            <span className="text-xs font-bold text-slate-700">{imp.nombre}</span>
                            {imp.porcentaje !== null && (
                              <span className="text-[9px] text-slate-400">({imp.porcentaje}%)</span>
                            )}
                          </div>
                        );
                      })()}
                    </td>
                    <td className="px-6 py-2 bg-white border-y border-slate-900/30 text-center relative before:content-[''] before:absolute before:left-0 before:top-1/2 before:-translate-y-1/2 before:h-6 before:w-px before:bg-slate-900/30">
                      <span
                        className={`text-sm font-black font-mono ${Number(producto.stock_actual ?? 0) === 0
                            ? "text-rose-600"
                            : Number(producto.stock_actual ?? 0) <= Number(producto.stock_minimo ?? 0)
                              ? "text-orange-600"
                              : "text-slate-900"
                          }`}
                      >
                        {Number(producto.stock_actual ?? 0)} UNI
                      </span>
                    </td>
                    <td className="px-6 py-2 bg-white border-y border-slate-900/30 text-center relative before:content-[''] before:absolute before:left-0 before:top-1/2 before:-translate-y-1/2 before:h-6 before:w-px before:bg-slate-900/30">
                      {(() => {
                        const badge = getStockBadge(producto);
                        return (
                          <span
                            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-[10px] font-extrabold uppercase tracking-tight ${badge.cls}`}
                          >
                            <span className={`h-1.5 w-1.5 rounded-full ${badge.dot}`}></span>
                            {badge.label}
                          </span>
                        );
                      })()}
                    </td>
                    <td className="px-5 py-2 text-center sticky right-0 z-20 bg-white border-y border-r border-slate-900/30 last:rounded-r-2xl shadow-[-10px_0_15px_-3px_rgba(0,0,0,0.04)] overflow-hidden whitespace-nowrap relative before:content-[''] before:absolute before:left-0 before:top-1/2 before:-translate-y-1/2 before:h-6 before:w-px before:bg-slate-900/30">
                      <div className="flex items-center justify-start gap-2 flex-nowrap max-w-full">
                        {!isReadOnly && (
                          <>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                handleOpenModal(producto);
                              }}
                              className="rounded-lg px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 shadow-blue-500/20 shadow-md transition-all hover:-translate-y-0.5"
                            >
                              Editar
                            </button>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                setProductToToggle(producto);
                              }}
                              className={`rounded-lg px-3 py-1.5 text-xs font-semibold text-white shadow-md transition-all hover:-translate-y-0.5 ${producto.activo ? "bg-amber-500 hover:bg-amber-600" : "bg-emerald-600 hover:bg-emerald-700"}`}
                            >
                              {producto.activo ? "Inactivar" : "Activar"}
                            </button>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                setProductToDelete(producto);
                              }}
                              className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white shadow-md transition-all hover:-translate-y-0.5 hover:bg-rose-700"
                            >
                              Eliminar
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Form */}
      {isModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/40 px-4 py-8 backdrop-blur-[2px]">
          <div className="glass-card w-full max-w-2xl max-h-[85vh] animate-in fade-in zoom-in-95 duration-200 overflow-hidden p-0 flex flex-col">
            {/* Franja Superior (Identificador CRUD) */}
            <div className={`h-1.5 w-full shrink-0 ${isEditing ? "bg-blue-600" : "bg-emerald-500"}`}></div>
            <div className="p-8 pb-4 flex flex-col min-h-0">
              <div className="flex items-start justify-between shrink-0 mb-6">
                <div>
                  <h2 className="text-xl font-semibold text-slate-900">
                    {isEditing ? "Editar Producto" : "Registro de Producto"}
                  </h2>
                  <p className="mt-1 text-sm text-slate-500 font-medium">
                    {isEditing
                      ? "Modificar atributos del producto en el catálogo."
                      : "Crea una nueva referencia de inventario."}
                  </p>
                </div>
                <button className="ghost-button !px-4 !py-2" type="button" onClick={() => setIsModalOpen(false)}>
                  Cerrar
                </button>
              </div>

              <form onSubmit={handleSubmit} className="flex flex-col min-h-0">
                {/* Contenedor con SCROLL para evitar que el modal se rompa verticalmente */}
                <div
                  className={`flex-1 min-h-0 pr-2 space-y-6 ${formError ? "max-h-[60vh] overflow-y-auto scrollbar-thin scrollbar-thumb-slate-200" : ""}`}
                >
                  <div className="grid gap-5 md:grid-cols-2">
                    <label className="block text-[11px] font-black text-slate-500 uppercase tracking-widest">
                      Código SKU / Referencia
                      <input
                        className="soft-input mt-2 w-full font-bold text-sm h-11 text-slate-950 bg-slate-50/50"
                        value={form.sku || ""}
                        onChange={(e) => setForm({ ...form, sku: e.target.value.toUpperCase() })}
                        placeholder="Ej. PROD-001"
                        required
                      />
                    </label>
                    <label className="block text-[11px] font-black text-slate-500 uppercase tracking-widest">
                      Nombre del Producto
                      <input
                        className="soft-input mt-2 w-full font-bold text-sm h-11 text-slate-950 bg-slate-50/50"
                        value={form.nombre || ""}
                        onChange={(e) => setForm({ ...form, nombre: e.target.value })}
                        placeholder="Ej. Camiseta Algodón Premium"
                        required
                      />
                    </label>
                  </div>

                  <div>
                    <label className="block text-[11px] font-black text-slate-500 uppercase tracking-widest">
                      Descripción del Producto
                      <input
                        className="soft-input mt-2 w-full font-bold text-sm h-11 text-slate-950 bg-slate-50/50"
                        value={form.descripcion || ""}
                        onChange={(e) => setForm({ ...form, descripcion: e.target.value })}
                        placeholder="Ej. Especificaciones técnicas, detalles, material, etc."
                      />
                    </label>
                  </div>

                  <div className="grid gap-5 md:grid-cols-3">
                    <label className="block text-[11px] font-black text-slate-500 uppercase tracking-widest">
                      Categoría
                      <input
                        className="soft-input mt-2 w-full font-bold text-sm h-11 text-slate-950 bg-slate-50/50"
                        value={form.categoria || ""}
                        onChange={(e) => setForm({ ...form, categoria: e.target.value })}
                        placeholder="Ej. Ropa de Hombre"
                      />
                    </label>
                    <label className="block text-[11px] font-black text-slate-500 uppercase tracking-widest">
                      Precio Compra
                      <input
                        type="number"
                        step="0.01"
                        className="soft-input mt-2 w-full font-bold text-sm h-11 text-slate-950 bg-slate-50/50"
                        value={form.precio_compra ?? ""}
                        onChange={(e) => setForm({ ...form, precio_compra: e.target.value })}
                        placeholder="0.00"
                        required
                      />
                    </label>
                    <label className="block text-[11px] font-black text-slate-500 uppercase tracking-widest">
                      Precio Venta (Con IVA)
                      <input
                        type="number"
                        step="0.01"
                        className="soft-input mt-2 w-full font-bold text-sm h-11 text-emerald-700 bg-slate-50/50"
                        value={form.precio_venta ?? ""}
                        onChange={(e) => setForm({ ...form, precio_venta: e.target.value })}
                        placeholder="0.00"
                        required
                      />
                    </label>
                  </div>

                  <div className="grid gap-5 md:grid-cols-2">
                    <label className="block text-[11px] font-black text-slate-500 uppercase tracking-widest">
                      Impuesto Asignado
                      <select
                        className="soft-input mt-2 w-full font-bold text-sm h-11 text-slate-950 bg-white"
                        value={form.impuesto_id || ""}
                        onChange={(e) => setForm({ ...form, impuesto_id: e.target.value })}
                        required
                      >
                        <option value="">Seleccionar Impuesto...</option>
                        {impuestos.map((i) => (
                          <option key={i.id} value={i.id}>
                            {i.nombre} ({i.porcentaje}%)
                          </option>
                        ))}
                      </select>
                    </label>
                    {!isEditing && (
                      <label className="block text-[11px] font-black text-slate-500 uppercase tracking-widest">
                        Stock Inicial
                        <div className="flex gap-2">
                          <select
                            className="soft-input mt-2 w-2/3 font-bold text-sm h-11 text-slate-950 bg-white"
                            value={form.almacen_id || ""}
                            onChange={(e) => setForm({ ...form, almacen_id: e.target.value })}
                            required
                          >
                            <option value="">Almacén...</option>
                            {almacenes.map((a) => (
                              <option key={a.id} value={a.id}>
                                {a.nombre}
                              </option>
                            ))}
                          </select>
                          <input
                            type="number"
                            className="soft-input mt-2 w-1/3 font-bold text-sm h-11 text-slate-950 bg-slate-50/50"
                            value={form.stock_inicial ?? 0}
                            onChange={(e) => setForm({ ...form, stock_inicial: e.target.value })}
                            placeholder="Cant"
                          />
                        </div>
                      </label>
                    )}
                  </div>

                  {/* Panel de Inteligencia de Negocio */}
                  <div
                    className={`p-4 rounded-xl border flex flex-col gap-2 transition-colors ${formProfit.precioBase > 0 && formProfit.utilidad < 0 ? "bg-rose-50 border-rose-200" : "bg-slate-50 border-slate-200"}`}
                  >
                    <div className="flex justify-between items-center">
                      <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">
                        Inteligencia Financiera
                      </span>
                      {formProfit.precioBase > 0 && formProfit.utilidad < 0 && (
                        <span className="text-[10px] font-black text-rose-600 uppercase tracking-widest bg-rose-100 px-2 py-0.5 rounded animate-pulse">
                          ¡Cuidado! El precio de venta es menor al costo
                        </span>
                      )}
                    </div>
                    <div className="flex justify-between items-end border-t border-slate-200 pt-2">
                      <div>
                        <p className="text-[10px] text-slate-400 font-bold uppercase">Base (Sin IVA)</p>
                        <p className="font-mono text-sm font-black text-slate-700">
                          {formatCurrency(formProfit.precioBase)}
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] text-slate-400 font-bold uppercase text-center">Valor Impuesto</p>
                        <p className="font-mono text-sm font-black text-slate-500 text-center">
                          {formatCurrency(formProfit.valorImpuesto)}
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] text-slate-400 font-bold uppercase text-right">Margen</p>
                        <p
                          className={`font-mono text-sm font-black text-right ${formProfit.margen > 20 ? "text-emerald-600" : formProfit.margen >= 10 ? "text-amber-600" : "text-rose-600"}`}
                        >
                          {formProfit.margen.toFixed(1)}%
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] text-slate-400 font-bold uppercase text-right">Ganancia Neta</p>
                        <p
                          className={`font-mono text-lg font-black text-right ${formProfit.utilidad >= 0 ? "text-emerald-600" : "text-rose-600"}`}
                        >
                          {formProfit.utilidad >= 0 ? "+" : ""}
                          {formatCurrency(formProfit.utilidad)}
                        </p>
                      </div>
                    </div>
                  </div>

                  {formError && (
                    <div className="rounded-xl bg-rose-50 p-4 border border-rose-100 flex items-center gap-3 animate-in fade-in">
                      <svg className="h-5 w-5 text-rose-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth="2.5"
                          d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
                        />
                      </svg>
                      <span className="text-[11px] font-bold text-rose-600 uppercase tracking-widest">{formError}</span>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap gap-3 pt-5 border-t border-slate-200 mt-5">
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="cta-button flex-1 py-4 font-black uppercase text-xs tracking-widest shadow-xl shadow-blue-500/20"
                  >
                    {isSubmitting ? "Sincronizando..." : isEditing ? "Actualizar Producto" : "Finalizar y Guardar"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="ghost-button flex-1 py-4 font-black uppercase text-xs tracking-widest border-2"
                  >
                    Cancelar
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Confirmation Modal */}
      {productToToggle && (
        <div className="fixed inset-0 z-[150] flex items-center justify-center bg-slate-900/40 backdrop-blur-[2px] px-4">
          <div className="glass-card w-full max-w-sm p-0 text-center animate-in zoom-in-95 duration-200 overflow-hidden">
            {/* Franja Superior de Confirmación (Advertencia) */}
            <div className="h-1.5 w-full bg-rose-600 shrink-0"></div>
            <div className="p-8">
              <div className="mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-full bg-rose-50 text-rose-600 shadow-inner border border-rose-100">
                <svg className="h-10 w-10" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2.5"
                    d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
                  />
                </svg>
              </div>
              <h3 className="text-xl font-black text-slate-900 uppercase tracking-tighter">Confirmar Cambio</h3>
              <p className="mt-4 text-sm text-slate-600 leading-relaxed font-bold">
                ¿Seguro que deseas {productToToggle.activo ? "inactivar" : "activar"} el producto{" "}
                <b className="text-slate-950 underline decoration-rose-300">{productToToggle.nombre}</b>?
              </p>
              <div className="mt-8 flex flex-col gap-3">
                <button
                  onClick={handleToggleStatus}
                  className={`w-full rounded-xl px-4 py-3.5 text-xs font-black uppercase tracking-widest text-white transition shadow-lg ${productToToggle.activo ? "bg-amber-600 shadow-amber-500/30" : "bg-emerald-600 shadow-emerald-500/30"}`}
                >
                  {isToggling ? "PROCESANDO..." : "SÍ, CONFIRMAR"}
                </button>
                <button
                  onClick={() => setProductToToggle(null)}
                  className="w-full font-black uppercase text-[10px] text-slate-400 hover:text-slate-900 py-2"
                >
                  Omitir y Volver
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {productToDelete && (
        <div className="fixed inset-0 z-[150] flex items-center justify-center bg-slate-900/40 backdrop-blur-[2px] px-4">
          <div className="glass-card w-full max-w-sm p-0 text-center animate-in zoom-in-95 duration-200 overflow-hidden">
            <div className="h-1.5 w-full bg-rose-600 shrink-0"></div>
            <div className="p-8">
              <h3 className="text-xl font-black text-slate-900 uppercase tracking-tighter">Eliminar Producto</h3>
              <p className="mt-4 text-sm font-bold text-slate-600">
                Se ejecutará el endpoint `DELETE /api/productos/:id`. Para `ADMIN` hará baja lógica; para `SUPERUSUARIO`
                intentará eliminación física.
              </p>
              <div className="mt-8 flex flex-col gap-3">
                <button
                  onClick={handleDeleteProduct}
                  className="w-full rounded-xl bg-rose-600 px-4 py-3.5 text-xs font-black uppercase tracking-widest text-white transition shadow-lg"
                >
                  {isDeletingProduct ? "PROCESANDO..." : "SÍ, EJECUTAR"}
                </button>
                <button
                  onClick={() => setProductToDelete(null)}
                  className="w-full font-black uppercase text-[10px] text-slate-400 hover:text-slate-900 py-2"
                >
                  Cancelar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed bottom-6 right-6 z-[200] rounded-xl px-6 py-4 shadow-2xl transition-all animate-in slide-in-from-bottom-5 fade-in duration-300 flex items-center gap-3 border ${toast.type === "success" ? "bg-emerald-600 text-white border-emerald-500" : "bg-rose-600 text-white border-rose-500"}`}
        >
          <span className="text-xs font-black uppercase tracking-widest">{toast.message}</span>
        </div>
      )}
    </div>
  );
}
