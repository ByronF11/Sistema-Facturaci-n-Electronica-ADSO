/**
 * @file page.js
 * @description Módulo de Infraestructura (Almacenes). Permite la gestión centralizada
 * de los nodos de acopio, habilitando transacciones multicapa en el inventario.
 */

"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { apiFetch } from "@/lib/api";
import { COLOMBIA_DATA } from "@/constants/colombia";

const INITIAL_FORM = {
  nombre: "",
  ubicacion: "",
  direccion: "",
  ciudad: "",
  encargado: "",
  telefono_contacto: "",
  personal_ids: [],
  responsable_ids: [],
};

export default function AlmacenesPage() {
  const [almacenes, setAlmacenes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [userRole, setUserRole] = useState(null);
  const [currentUser, setCurrentUser] = useState(null);
  const [usuarios, setUsuarios] = useState([]);
  const [userSearchTerm, setUserSearchTerm] = useState("");
  const [isCityFilterOpen, setIsCityFilterOpen] = useState(false);
  const [cityFilter, setCityFilter] = useState("TODOS");
  const [openDropdown, setOpenDropdown] = useState(null);
  const [ciudadSearch, setCiudadSearch] = useState("");

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [form, setForm] = useState(INITIAL_FORM);
  const [formError, setFormError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [selectedId, setSelectedId] = useState(null);

  const [almacenToToggle, setAlmacenToToggle] = useState(null);
  const [isToggling, setIsToggling] = useState(false);
  const [almacenToDelete, setAlmacenToDelete] = useState(null);
  const [isDeletingAlmacen, setIsDeletingAlmacen] = useState(false);

  const [searchTerm, setSearchTerm] = useState("");
  const [toast, setToast] = useState(null);

  const shouldScrollModalBody = useMemo(() => {
    const responsablesCount = form.encargado ? form.encargado.split(", ").length : 0;
    const personalCount = form.personal_ids?.length || 0;
    return Boolean(formError) || responsablesCount >= 3 || personalCount >= 4;
  }, [formError, form.encargado, form.personal_ids]);

  const isDropdownOpen = openDropdown !== null;

  const modalRef = useRef(null);
  const encargadoAnchorRef = useRef(null);
  const personalAnchorRef = useRef(null);
  const encargadoDropdownRef = useRef(null);
  const personalDropdownRef = useRef(null);
  const ciudadDropdownRef = useRef(null);
  const ciudadAnchorRef = useRef(null);
  const encargadoButtonRef = useRef(null);
  const personalButtonRef = useRef(null);
  const ciudadButtonRef = useRef(null);
  const [encargadoPos, setEncargadoPos] = useState(null);
  const [personalPos, setPersonalPos] = useState(null);
  const [ciudadPos, setCiudadPos] = useState(null);

  const showToast = (message, type = "success") => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3000);
  };

  /**
   * Normaliza las distintas representaciones del estado activo para reutilizar
   * el catálogo de usuarios en los selectores del modal.
   *
   * @param {object} user
   * @returns {boolean}
   */
  const isUserActive = (user) => {
    const activo = user?.activo;
    return !(activo === false || activo === 0 || activo === "0" || String(activo).toLowerCase() === "false");
  };

  /**
   * Obtiene el catálogo visible de almacenes desde la API.
   *
   * @returns {Promise<void>}
   */
  const fetchData = async () => {
    setLoading(true);
    setError("");
    try {
      const response = await apiFetch("/almacenes");
      const items = response?.data?.items ?? response?.data ?? [];
      setAlmacenes(Array.isArray(items) ? items : []);
    } catch (err) {
      setError("Error al conectar con la base de datos: " + (err?.message || "Servidor no disponible."));
    } finally {
      setLoading(false);
    }
  };

  /**
   * Carga los usuarios elegibles para responsables y personal operativo.
   *
   * @returns {Promise<void>}
   */
  const fetchUsers = useCallback(async () => {
    try {
      const response = await apiFetch("/usuarios");
      const items = response?.data?.items ?? response?.data ?? [];
      setUsuarios(Array.isArray(items) ? items.filter(isUserActive) : []);
    } catch (e) {
      console.error("Error fetching users:", e);
    }
  }, []);

  useEffect(() => {
    fetchData();
    try {
      const token = window.localStorage.getItem("sfe_access_token");
      if (token) {
        const payload = JSON.parse(atob(token.split(".")[1]));
        const role = String(payload?.rol || payload?.role || "")
          .trim()
          .toUpperCase();
        setUserRole(role);
        setCurrentUser(payload);
        if (["SUPERUSUARIO", "ADMIN"].includes(role)) {
          fetchUsers();
        }
      }
    } catch (e) { }
  }, [fetchUsers]);

  /**
   * Calcula la posición absoluta del dropdown dentro del modal para evitar
   * recortes por viewport o por el contenedor scrollable.
   *
   * @param {HTMLElement | null} buttonEl
   * @returns {{ top: number, left: number, width: number, maxHeight: number, direction: "up" | "down" } | null}
   */
  const calculateDropdownPos = (buttonEl) => {
    if (!buttonEl) return null;
    const rect = buttonEl.getBoundingClientRect();
    const modalRect = modalRef.current?.getBoundingClientRect();
    if (!modalRect) return null;
    const baseWidth = 288; // w-72
    const padding = 12;
    const maxAllowedWidth = Math.max(200, modalRect.width - padding * 2);
    const width = Math.min(baseWidth, maxAllowedWidth);
    const desiredLeft = rect.right - width;
    const minLeft = modalRect.left + padding;
    const maxLeft = modalRect.right - width - padding;
    let left = Math.min(Math.max(minLeft, desiredLeft), maxLeft);
    if (maxLeft < minLeft) {
      left = minLeft;
    }
    const leftInModal = left - modalRect.left;

    const windowHeight = typeof window !== "undefined" ? window.innerHeight : 800;
    const spaceBelowViewport = windowHeight - rect.bottom - 16;
    const spaceAboveViewport = rect.top - 16;

    const spaceAboveModal = rect.top - modalRect.top - 12;
    const spaceBelowModal = modalRect.bottom - rect.bottom - 12;

    // El dropdown cambia de dirección cuando el espacio inferior compromete la lectura.
    const openUp =
      (spaceBelowViewport < 200 && spaceAboveViewport > spaceBelowViewport) ||
      (spaceAboveModal > spaceBelowModal && spaceBelowViewport < 200);

    const available = openUp
      ? Math.min(spaceAboveViewport, spaceAboveModal)
      : Math.min(spaceBelowViewport, spaceBelowModal);

    const maxHeight = Math.max(120, Math.min(260, available));
    const top = openUp ? rect.top - modalRect.top - 8 : rect.bottom - modalRect.top + 4;

    return { top, left: leftInModal, width, maxHeight, direction: openUp ? "up" : "down" };
  };

  useEffect(() => {
    const setPosSafe = (type) => {
      const pos = calculateDropdownPos(type === "encargado" ? encargadoButtonRef.current : personalButtonRef.current);
      if (pos) {
        if (type === "encargado") setEncargadoPos(pos);
        else if (type === "personal") setPersonalPos(pos);
        else if (type === "ciudad") setCiudadPos(pos);
      } else {
        setTimeout(() => {
          const retry = calculateDropdownPos(
            type === "encargado" ? encargadoButtonRef.current : personalButtonRef.current,
          );
          if (retry) {
            if (type === "encargado") setEncargadoPos(retry);
            else if (type === "personal") setPersonalPos(retry);
            else if (type === "ciudad") setCiudadPos(retry);
          }
        }, 0);
      }
    };
    if (openDropdown === "encargado") setPosSafe("encargado");
    if (openDropdown === "personal") setPosSafe("personal");
    if (openDropdown === "ciudad") setPosSafe("ciudad");
  }, [openDropdown]);

  useEffect(() => {
    if (!openDropdown) return;
    const handleRecalc = () => {
      if (openDropdown === "encargado") {
        setEncargadoPos(calculateDropdownPos(encargadoButtonRef.current));
      } else if (openDropdown === "personal") {
        setPersonalPos(calculateDropdownPos(personalButtonRef.current));
      } else if (openDropdown === "ciudad") {
        setCiudadPos(calculateDropdownPos(ciudadButtonRef.current));
      }
    };
    window.addEventListener("resize", handleRecalc);
    window.addEventListener("scroll", handleRecalc, true);
    return () => {
      window.removeEventListener("resize", handleRecalc);
      window.removeEventListener("scroll", handleRecalc, true);
    };
  }, [openDropdown]);

  useEffect(() => {
    const handleClickOutside = (event) => {
      const target = event.target;
      if (
        encargadoAnchorRef.current?.contains(target) ||
        personalAnchorRef.current?.contains(target) ||
        ciudadAnchorRef.current?.contains(target) ||
        encargadoDropdownRef.current?.contains(target) ||
        personalDropdownRef.current?.contains(target) ||
        ciudadDropdownRef.current?.contains(target)
      ) {
        return;
      }
      setOpenDropdown(null);
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const isReadOnly = useMemo(() => ["CONTADOR", "AUDITOR", "VENDEDOR"].includes(userRole), [userRole]);

  const filteredItems = useMemo(() => {
    let result = almacenes;

    if (userRole === "VENDEDOR" && currentUser?.almacen_id) {
      result = almacenes.filter((a) => a.id === currentUser.almacen_id);
    }

    if (searchTerm) {
      const lower = searchTerm.toLowerCase();
      result = result.filter((a) => {
        const inMainFields =
          a.nombre?.toLowerCase().includes(lower) ||
          a.ubicacion?.toLowerCase().includes(lower) ||
          a.ciudad?.toLowerCase().includes(lower);

        const inPersonal = a.personal?.some(
          (p) => p.nombre?.toLowerCase().includes(lower) || p.rol?.toLowerCase().includes(lower),
        );

        return inMainFields || inPersonal;
      });
    }

    if (cityFilter !== "TODOS") {
      result = result.filter((a) => (a.city || a.ciudad) === cityFilter);
    }

    return result;
  }, [almacenes, userRole, currentUser, searchTerm, cityFilter]);

  const normalizeText = (text) =>
    (text || "")
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");

  const filteredCiudades = useMemo(() => {
    const search = normalizeText(ciudadSearch);
    let results = [];

    COLOMBIA_DATA.forEach((dept) => {
      const municipiosFiltrados = dept.municipios.filter(
        (m) => normalizeText(m).includes(search) || normalizeText(dept.departamento).includes(search),
      );

      if (municipiosFiltrados.length > 0) {
        results.push({
          departamento: dept.departamento,
          municipios: municipiosFiltrados,
        });
      }
    });

    if (!search && results.length > 5) return results.slice(0, 5);

    return results;
  }, [ciudadSearch]);

  const selectableUsers = useMemo(() => {
    return Array.isArray(usuarios) ? usuarios.filter(isUserActive) : [];
  }, [usuarios]);

  /**
   * Abre el modal en modo creación o edición, hidratando las asignaciones
   * actuales del almacén cuando se trata de un registro existente.
   *
   * @param {object | null} almacen
   * @returns {Promise<void>}
   */
  const handleOpenModal = async (almacen = null) => {
    if (isReadOnly) return;
    if (!usuarios.length && ["SUPERUSUARIO", "ADMIN"].includes(userRole)) {
      await fetchUsers();
    }
    if (almacen) {
      try {
        const response = await apiFetch(`/almacenes/${almacen.id}`);
        almacen = response?.data || almacen;
      } catch {
        almacen = almacen || {};
      }

      const pIds = Array.isArray(almacen.personal) ? almacen.personal.map((p) => p.id) : [];
      let rIds = [];
      try {
        rIds = almacen.id_usuario_encargado ? JSON.parse(almacen.id_usuario_encargado) : [];
        if (!Array.isArray(rIds)) rIds = [rIds];
      } catch (e) {
        rIds = almacen.id_usuario_encargado ? [almacen.id_usuario_encargado] : [];
      }

      setForm({
        ...almacen,
        personal_ids: pIds,
        responsable_ids: rIds,
      });
      setIsEditing(true);
      setSelectedId(almacen.id);
    } else {
      setForm({ ...INITIAL_FORM, personal_ids: [], responsable_ids: [] });
      setIsEditing(false);
      setSelectedId(null);
    }
    setUserSearchTerm("");
    setOpenDropdown(null);
    setFormError("");
    setIsModalOpen(true);
  };

  /**
   * Ejecuta las validaciones mínimas del formulario antes de enviar datos al backend.
   *
   * @returns {string | null}
   */
  const validateForm = () => {
    const nombre = (form.nombre ?? "").trim();
    const ubicacion = (form.ubicacion ?? "").trim();
    const ciudad = (form.ciudad ?? "").trim();
    if (!nombre) return "El nombre del almacén es obligatorio.";
    if (!ubicacion) return "La dirección/ubicación es obligatoria.";
    if (!ciudad) return "La ciudad es obligatoria.";
    return null;
  };

  /**
   * Persiste el almacén y sincroniza la asignación de personal según el modo activo.
   *
   * @param {React.FormEvent<HTMLFormElement>} e
   * @returns {Promise<void>}
   */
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
      const path = isEditing ? `/almacenes/${selectedId}` : "/almacenes";

      await apiFetch(path, {
        method,
        body: form,
      });

      showToast(`Almacén ${isEditing ? "actualizado" : "creado"} correctamente.`);
      setIsModalOpen(false);
      fetchData();
    } catch (err) {
      setFormError(err?.message || "Error al procesar la solicitud.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleStatus = async () => {
    if (!almacenToToggle) return;
    setIsToggling(true);
    try {
      await apiFetch(`/almacenes/${almacenToToggle.id}/estado`, {
        method: "PATCH",
        body: { activo: almacenToToggle.activo ? 0 : 1 },
      });
      showToast(`Almacén ${almacenToToggle.activo ? "inactivado" : "activado"} correctamente.`);
      setAlmacenToToggle(null);
      fetchData();
    } catch (err) {
      showToast(err?.message || "Error al cambiar estado.", "error");
    } finally {
      setIsToggling(false);
    }
  };

  const handleDeleteAlmacen = async () => {
    if (!almacenToDelete) return;
    setIsDeletingAlmacen(true);
    try {
      await apiFetch(`/almacenes/${almacenToDelete.id}`, { method: "DELETE" });
      showToast("Almacén eliminado correctamente.");
      setAlmacenToDelete(null);
      fetchData();
    } catch (err) {
      showToast(err?.message || "No se pudo eliminar el almacén.", "error");
    } finally {
      setIsDeletingAlmacen(false);
    }
  };

  const Skeleton = () => (
    <div className="flex flex-col gap-3 animate-pulse">
      {[1, 2, 3, 4, 5].map((i) => (
        <div key={i} className="h-20 w-full rounded-2xl bg-slate-200 border border-slate-100"></div>
      ))}
    </div>
  );

  return (
    <div className="glass-card relative flex h-full flex-col overflow-hidden">
      <header className="z-50 shrink-0 border-b border-slate-200/60 bg-white/40 px-6 py-6 backdrop-blur-xl md:px-10 transition-shadow">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="pill w-fit bg-emerald-100 text-emerald-700 font-bold uppercase tracking-widest text-[10px]">
              Almacenes Logística
            </div>
            <h1 className="mt-4 text-2xl font-semibold text-slate-900 md:text-3xl">Gestión de Almacenes</h1>
            <p className="mt-2 text-sm text-slate-600">Gestión de sedes, ciudades y personal responsable.</p>
          </div>
          {!isReadOnly && (
            <button onClick={() => handleOpenModal()} className="cta-button flex items-center justify-center gap-2">
              <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
              </svg>
              Nuevo Almacén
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
              placeholder="Filtro rápido por nombre, ubicación o responsable..."
              className="soft-input w-full !pl-10 !pr-10 text-sm text-slate-950 font-bold shadow-sm placeholder:text-slate-400 placeholder:font-normal"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
            {searchTerm && (
              <button
                onClick={() => setSearchTerm("")}
                className="absolute right-12 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 transition-colors"
              >
                <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            )}

            <div className="absolute right-3 top-1/2 -translate-y-1/2 flex items-center">
              <button
                type="button"
                onClick={() => setIsCityFilterOpen(!isCityFilterOpen)}
                className={`p-1.5 rounded-lg transition-all ${isCityFilterOpen || cityFilter !== "TODOS" ? "bg-emerald-100 text-emerald-600 shadow-sm" : "text-slate-400 hover:bg-slate-100"}`}
                title="Filtrar por Ciudad"
              >
                <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2.5"
                    d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z"
                  />
                </svg>
              </button>

              {isCityFilterOpen && (
                <div className="absolute top-full right-0 mt-3 w-52 rounded-2xl bg-white border-2 border-slate-900 shadow-[0_10px_40px_-5px_rgba(0,0,0,0.1)] py-2 z-[60] animate-in fade-in slide-in-from-top-2 duration-200 max-h-64 overflow-y-auto scrollbar-thin scrollbar-thumb-slate-200">
                  <div className="px-4 py-2 border-b border-slate-100 mb-1 sticky top-0 bg-white z-10">
                    <span className="text-[9px] font-black uppercase text-slate-400 tracking-widest">
                      Filtrar ciudad
                    </span>
                  </div>
                  {["TODOS", ...Array.from(new Set(almacenes.map((a) => a.ciudad).filter(Boolean)))].map((city) => (
                    <button
                      key={city}
                      onClick={() => {
                        setCityFilter(city);
                        setIsCityFilterOpen(false);
                      }}
                      className={`flex w-full items-center justify-between px-4 py-2 text-xs font-bold transition-colors ${cityFilter === city ? "bg-blue-50 text-blue-700" : "text-slate-700 hover:bg-slate-50"}`}
                    >
                      {city === "TODOS" ? "TODAS LAS CIUDADES" : city}
                      {cityFilter === city && (
                        <svg className="h-3 w-3" fill="currentColor" viewBox="0 0 20 20">
                          <path
                            fillRule="evenodd"
                            d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"
                            clipRule="evenodd"
                          />
                        </svg>
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2 px-4 py-2 bg-slate-100 rounded-xl border border-slate-200 shadow-inner">
            <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">Resultados:</span>
            <span className="text-sm font-black text-emerald-600">{filteredItems.length}</span>
          </div>
        </div>
      </header>

      <div
        className="flex-1 overflow-x-auto scrollbar-thin scrollbar-thumb-slate-300 scrollbar-track-transparent rounded-3xl"
        onScroll={(e) => {
          const header = document.querySelector(".header-scroll-sync");
          if (header) header.scrollLeft = e.target.scrollLeft;
        }}
      >
        <div className="min-w-[2170px] 2xl:min-w-[2310px] px-6 md:px-10 pb-10">
          <table className="w-full table-fixed border-separate border-spacing-y-2">
            <colgroup>
              <col style={{ width: "250px" }} />
              <col style={{ width: "300px" }} />
              <col style={{ width: "300px" }} />
              <col style={{ width: "300px" }} />
              <col style={{ width: "160px" }} />
              <col style={{ width: "320px" }} />
              <col style={{ width: "320px" }} />
              <col style={{ width: "180px" }} />
              <col style={{ width: "250px" }} />
            </colgroup>
            <thead>
              <tr className="sticky top-0 z-30">
                <th colSpan={9} className="p-0">
                  <div className="grid grid-cols-[250px_300px_300px_300px_160px_320px_320px_180px_250px] items-center rounded-2xl bg-blue-100 py-4 border-2 border-slate-900 shadow-md divide-x divide-black/50 text-xs font-bold uppercase tracking-wider text-slate-900">
                    <span className="text-center">Nombre Almacén</span>
                    <span className="text-center">Ubicación</span>
                    <span className="text-center">Dirección</span>
                    <span className="text-center">Ciudad</span>
                    <span className="text-center">Teléfono</span>
                    <span className="text-center">Responsable (DB)</span>
                    <span className="text-center">Personal (DB)</span>
                    <span className="text-center">Estado / Disponibilidad</span>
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
                      <div className="h-10 w-10 rounded-full border-4 border-slate-100 border-t-emerald-500 animate-spin"></div>
                      <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">
                        Recuperando Almacenes...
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
                    Sin registros.
                  </td>
                </tr>
              ) : (
                filteredItems.map((almacen) => (
                  <tr key={almacen.id} className="group transition-all duration-300 hover:-translate-y-1">
                    <td className="px-6 py-2 bg-white border-y border-l border-slate-900/30 rounded-l-2xl whitespace-nowrap text-center">
                      <div className="flex flex-col items-center gap-1 text-center">
                        <span className="text-sm font-medium text-slate-900">{almacen.nombre}</span>
                        <span className="text-[9px] bg-slate-100 text-slate-500 px-1.5 py-0.5 rounded-md font-bold uppercase tracking-tighter border border-slate-200">
                          ID: {almacen.id}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-2 bg-white border-y border-slate-900/30 whitespace-nowrap text-center relative before:content-[''] before:absolute before:left-0 before:top-1/2 before:-translate-y-1/2 before:h-6 before:w-px before:bg-slate-900/30">
                      <span className="text-sm text-slate-600 italic">{almacen.ubicacion || "Pendiente"}</span>
                    </td>
                    <td className="px-4 py-2 bg-white border-y border-slate-900/30 whitespace-nowrap text-sm text-slate-600 text-center relative before:content-[''] before:absolute before:left-0 before:top-1/2 before:-translate-y-1/2 before:h-6 before:w-px before:bg-slate-900/30">
                      {almacen.direccion || <span className="text-slate-400">Sin Dirección</span>}
                    </td>
                    <td className="px-4 py-2 bg-white border-y border-slate-900/30 whitespace-nowrap text-center relative before:content-[''] before:absolute before:left-0 before:top-1/2 before:-translate-y-1/2 before:h-6 before:w-px before:bg-slate-900/30">
                      <span className="text-xs font-black text-slate-500 uppercase">{almacen.ciudad}</span>
                    </td>
                    <td className="px-4 py-2 bg-white border-y border-slate-900/30 whitespace-nowrap text-center relative before:content-[''] before:absolute before:left-0 before:top-1/2 before:-translate-y-1/2 before:h-6 before:w-px before:bg-slate-900/30">
                      <span className="text-sm text-slate-600">{almacen.telefono_contacto || "--"}</span>
                    </td>
                    <td className="px-4 py-2 bg-white border-y border-slate-900/30 text-center relative before:content-[''] before:absolute before:left-0 before:top-1/2 before:-translate-y-1/2 before:h-6 before:w-px before:bg-slate-900/30">
                      <div className="grid grid-cols-2 gap-1.5 min-w-[280px] justify-items-center">
                        {almacen.encargado ? (
                          almacen.encargado.split(", ").map((e, idx) => {
                            const namePart = e.split(" (")[0];
                            const rolePart = e.includes("(") ? `(${e.split(" (")[1]}` : "";
                            return (
                              <span
                                key={idx}
                                className="bg-white/70 text-slate-700 px-2 py-1 rounded-lg text-[9px] font-bold border border-slate-300 shadow-sm flex items-center justify-center text-center"
                              >
                                {namePart.split(" ")[0]} {rolePart}
                              </span>
                            );
                          })
                        ) : (
                          <span className="text-[10px] text-slate-400 italic col-span-2 text-center">Pendiente</span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-2 bg-white border-y border-slate-900/30 text-center relative before:content-[''] before:absolute before:left-0 before:top-1/2 before:-translate-y-1/2 before:h-6 before:w-px before:bg-slate-900/30">
                      <div className="grid grid-cols-2 gap-1.5 min-w-[280px] justify-items-center">
                        {almacen.personal && almacen.personal.length > 0 ? (
                          almacen.personal.map((p, idx) => (
                            <span
                              key={idx}
                              className="bg-white/70 text-slate-700 px-2 py-1 rounded-lg text-[9px] font-bold border border-slate-300 shadow-sm flex items-center justify-center text-center"
                            >
                              {p.nombre.split(" ")[0]} ({p.rol})
                            </span>
                          ))
                        ) : (
                          <span className="text-[10px] text-slate-400 italic col-span-2 text-center">Sin Asignar</span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-2 bg-white border-y border-slate-900/30 text-center whitespace-nowrap relative before:content-[''] before:absolute before:left-0 before:top-1/2 before:-translate-y-1/2 before:h-6 before:w-px before:bg-slate-900/30">
                      {almacen.activo ? (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100 text-emerald-700 border border-emerald-200 text-[10px] font-extrabold uppercase tracking-tight shadow-sm">
                          <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse"></span>
                          OPERATIVO
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-100 text-rose-700 border border-rose-200 text-[10px] font-extrabold uppercase tracking-tight shadow-sm">
                          <span className="h-1.5 w-1.5 rounded-full bg-rose-500"></span>
                          INACTIVO
                        </span>
                      )}
                    </td>
                    <td className="px-6 py-2 text-center sticky right-0 z-20 bg-white border-y border-r border-slate-900/30 transition-colors last:rounded-r-2xl shadow-[-10px_0_15px_-3px_rgba(0,0,0,0.04)] relative before:content-[''] before:absolute before:left-0 before:top-1/2 before:-translate-y-1/2 before:h-6 before:w-px before:bg-slate-900/30">
                      <div className="flex items-center justify-center gap-2">
                        {!isReadOnly && (
                          <>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                handleOpenModal(almacen);
                              }}
                              className="rounded-lg px-3 py-1.5 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 shadow-blue-500/20 shadow-md transition-all hover:-translate-y-0.5"
                              title="Editar Almacén"
                            >
                              Editar
                            </button>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                setAlmacenToToggle(almacen);
                              }}
                              className={`rounded-lg px-3 py-1.5 text-xs font-semibold text-white shadow-md transition-all hover:-translate-y-0.5 ${almacen.activo
                                  ? "bg-amber-500 hover:bg-amber-600 shadow-amber-500/20"
                                  : "bg-emerald-600 hover:bg-emerald-700 shadow-emerald-500/20"
                                }`}
                              title={almacen.activo ? "Inactivar" : "Activar"}
                            >
                              {almacen.activo ? "Inactivar" : "Activar"}
                            </button>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                setAlmacenToDelete(almacen);
                              }}
                              className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white shadow-md transition-all hover:-translate-y-0.5 hover:bg-rose-700"
                              title="Eliminar almacén"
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

      {isModalOpen && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-900/40 px-4 py-8 backdrop-blur-[2px]">
          <div
            ref={modalRef}
            className="glass-card relative w-full max-w-2xl max-h-[85vh] animate-in fade-in zoom-in-95 duration-200 overflow-visible p-0 flex flex-col"
          >
            <div className={`h-1.5 w-full shrink-0 ${isEditing ? "bg-blue-600" : "bg-emerald-500"}`}></div>
            <div className="p-8 flex flex-col min-h-0">
              <div className="flex items-start justify-between shrink-0 mb-6">
                <div>
                  <h2 className="text-xl font-semibold text-slate-900 uppercase tracking-tighter">
                    {isEditing ? "Editar Almacén" : "Registro de Almacén"}
                  </h2>
                  <p className="mt-1 text-sm text-slate-500 font-medium">
                    {isEditing
                      ? "Modificar parámetros de la sede logística."
                      : "Crear nueva sede operacional en el sistema."}
                  </p>
                </div>
                <button className="ghost-button !px-4 !py-2" type="button" onClick={() => setIsModalOpen(false)}>
                  Cerrar
                </button>
              </div>

              <form onSubmit={handleSubmit} className="flex flex-col min-h-0">
                <div
                  className={`flex-1 min-h-0 pr-2 space-y-6 ${shouldScrollModalBody ? "max-h-[60vh] overflow-y-auto scrollbar-thin scrollbar-thumb-slate-200" : ""
                    }`}
                >
                  <div className="grid gap-5 md:grid-cols-3">
                    <label className="block text-[11px] font-black text-slate-950 uppercase tracking-widest">
                      Nombre Almacén
                      <input
                        className="soft-input mt-2 w-full font-bold text-sm h-11 text-slate-950 placeholder:text-slate-400 placeholder:font-normal"
                        value={form.nombre || ""}
                        onChange={(e) => setForm({ ...form, nombre: e.target.value })}
                        placeholder="Ej. Bodega Central"
                      />
                    </label>
                    <label className="block text-[11px] font-black text-slate-950 uppercase tracking-widest">
                      Ubicación / Sede
                      <input
                        className="soft-input mt-2 w-full font-bold text-sm h-11 text-slate-950 placeholder:text-slate-400 placeholder:font-normal"
                        value={form.ubicacion || ""}
                        onChange={(e) => setForm({ ...form, ubicacion: e.target.value })}
                        placeholder="Ej. Zona Norte / Parque Industrial"
                      />
                    </label>
                    <label className="block text-[11px] font-black text-slate-950 uppercase tracking-widest">
                      Teléfono de Contacto
                      <input
                        className="soft-input mt-2 w-full font-bold text-sm h-11 text-slate-950 placeholder:text-slate-400 placeholder:font-normal"
                        value={form.telefono_contacto || ""}
                        onChange={(e) => setForm({ ...form, telefono_contacto: e.target.value })}
                        placeholder="Ej. 310 123 4567"
                      />
                    </label>
                  </div>

                  <div className="grid gap-5 md:grid-cols-2">
                    <div
                      className="block text-[11px] font-black text-slate-950 uppercase tracking-widest relative"
                      ref={ciudadAnchorRef}
                    >
                      Ciudad / Municipio
                      <button
                        ref={ciudadButtonRef}
                        type="button"
                        onClick={() => {
                          setOpenDropdown((prev) => (prev === "ciudad" ? null : "ciudad"));
                          setCiudadSearch("");
                        }}
                        className={`soft-input mt-2 w-full font-bold text-sm h-11 text-slate-950 flex items-center justify-between text-left transition-all ${openDropdown === "ciudad" ? "ring-2 ring-slate-900 border-slate-900" : ""}`}
                      >
                        <span className={form.ciudad ? "text-slate-950" : "text-slate-400 font-normal"}>
                          {form.ciudad || "Seleccionar Ciudad / Municipio"}
                        </span>
                        <svg
                          className={`h-4 w-4 text-slate-400 transition-transform ${openDropdown === "ciudad" ? "rotate-180" : ""}`}
                          fill="none"
                          stroke="currentColor"
                          viewBox="0 0 24 24"
                        >
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M19 9l-7 7-7-7" />
                        </svg>
                      </button>
                      {openDropdown === "ciudad" && (
                        <div
                          ref={ciudadDropdownRef}
                          className={`absolute left-0 right-0 rounded-2xl bg-white border border-slate-200 shadow-2xl z-[100] overflow-hidden animate-in fade-in transition-all duration-200 ring-1 ring-slate-100 ${ciudadButtonRef.current?.getBoundingClientRect().bottom > window.innerHeight - 300
                              ? "bottom-full mb-2 slide-in-from-bottom-2"
                              : "top-full mt-2 slide-in-from-top-2"
                            }`}
                          style={{ width: "100%", minWidth: "280px" }}
                        >
                          <div className="px-4 py-3 border-b border-slate-100 bg-white sticky top-0 z-10">
                            <div className="relative">
                              <svg
                                className="absolute left-0 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400"
                                fill="none"
                                stroke="currentColor"
                                viewBox="0 0 24 24"
                              >
                                <path
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                  strokeWidth="2.5"
                                  d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                                />
                              </svg>
                              <input
                                type="text"
                                className="w-full text-xs font-bold text-slate-900 border-0 border-b border-transparent focus:border-blue-500 focus:ring-0 pl-6 pr-0 py-1 transition-all placeholder:text-slate-400 placeholder:font-normal bg-transparent"
                                placeholder="Buscar ciudad o departamento..."
                                autoFocus
                                value={ciudadSearch}
                                onChange={(e) => setCiudadSearch(e.target.value)}
                              />
                            </div>
                          </div>

                          <div className="overflow-y-auto overflow-x-hidden scrollbar-thin scrollbar-thumb-slate-200 max-h-[250px]">
                            {filteredCiudades.length > 0 ? (
                              filteredCiudades.map((group) => (
                                <div key={group.departamento}>
                                  <div className="bg-slate-50/80 backdrop-blur-sm px-4 py-1.5 border-y border-slate-100 sticky top-0 z-[5]">
                                    <span className="text-[9px] font-black text-slate-400 uppercase tracking-widest">
                                      {group.departamento}
                                    </span>
                                  </div>
                                  {group.municipios.map((m) => (
                                    <button
                                      key={`${m}-${group.departamento}`}
                                      type="button"
                                      onClick={() => {
                                        setForm({ ...form, ciudad: `${m}, ${group.departamento}` });
                                        setOpenDropdown(null);
                                      }}
                                      className="w-full text-left px-5 py-2.5 hover:bg-blue-50 transition-colors border-b border-slate-100/50 last:border-0 group flex flex-col"
                                    >
                                      <span className="text-xs font-bold text-slate-700 group-hover:text-blue-700 transition-colors">
                                        {m}
                                      </span>
                                    </button>
                                  ))}
                                </div>
                              ))
                            ) : (
                              <div className="px-5 py-10 text-center flex flex-col items-center gap-2">
                                <svg
                                  className="h-8 w-8 text-slate-200"
                                  fill="none"
                                  stroke="currentColor"
                                  viewBox="0 0 24 24"
                                >
                                  <path
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    strokeWidth="1.5"
                                    d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"
                                  />
                                  <path
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    strokeWidth="1.5"
                                    d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"
                                  />
                                </svg>
                                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                                  Sin resultados
                                </p>
                              </div>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                    <label className="block text-[11px] font-black text-slate-950 uppercase tracking-widest">
                      Dirección Exacta
                      <input
                        className="soft-input mt-2 w-full font-bold text-sm h-11 text-slate-950 placeholder:text-slate-400 placeholder:font-normal"
                        value={form.direccion || ""}
                        onChange={(e) => setForm({ ...form, direccion: e.target.value })}
                        placeholder="Ej. Calle 100 # 15-20"
                      />
                    </label>
                  </div>

                  <div className="space-y-4">
                    <header className="flex items-center justify-between border-b border-slate-100 pb-2 relative">
                      <h3 className="text-[11px] font-black text-slate-950 uppercase tracking-widest">
                        Responsable (Etiqueta)
                      </h3>
                      <div className="relative" ref={encargadoAnchorRef}>
                        <button
                          ref={encargadoButtonRef}
                          type="button"
                          onClick={async () => {
                            if (!selectableUsers.length) {
                              await fetchUsers();
                            }
                            setOpenDropdown((prev) => (prev === "encargado" ? null : "encargado"));
                          }}
                          className={`p-1.5 rounded-lg transition-all border shadow-sm ${openDropdown === "encargado" ? "bg-slate-900 text-white border-slate-900" : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"}`}
                        >
                          <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              strokeWidth="2.5"
                              d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z"
                            />
                          </svg>
                        </button>
                      </div>
                    </header>

                    <div className="grid grid-cols-2 gap-2 min-h-[44px] p-2 bg-blue-50/30 rounded-xl border border-dashed border-blue-200">
                      {form.encargado ? (
                        form.encargado.split(", ").map((e, idx) => {
                          const namePart = e.split(" (")[0];
                          const rolePart = e.includes("(") ? `(${e.split(" (")[1]}` : "";
                          return (
                            <div
                              key={idx}
                              className="flex items-center justify-between bg-white border border-blue-200 pl-3 pr-1 py-1 rounded-lg shadow-sm group/badge"
                            >
                              <div className="flex flex-col truncate">
                                <span className="text-[10px] font-bold text-slate-800 truncate">
                                  {namePart.split(" ")[0]}
                                </span>
                                <span className="text-[9px] text-slate-950 uppercase font-black">{rolePart}</span>
                              </div>
                              <button
                                type="button"
                                onClick={() => {
                                  const list = form.encargado.split(", ").filter((_, i) => i !== idx);
                                  const idList = (form.responsable_ids || []).filter((_, i) => i !== idx);
                                  setForm({ ...form, encargado: list.join(", "), responsable_ids: idList });
                                }}
                                className="ml-1 p-1 hover:bg-rose-50 text-slate-300 hover:text-rose-500 rounded-md transition-colors"
                              >
                                <svg className="h-3 w-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    strokeWidth="3"
                                    d="M6 18L18 6M6 6l12 12"
                                  />
                                </svg>
                              </button>
                            </div>
                          );
                        })
                      ) : (
                        <div className="col-span-2 flex items-center justify-center">
                          <p className="text-[10px] text-slate-400 font-medium italic">Sin responsables técnicos</p>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="space-y-4">
                    <header className="flex items-center justify-between border-b border-slate-100 pb-2 relative">
                      <h3 className="text-[11px] font-black text-slate-950 uppercase tracking-widest">
                        Asignar Personal
                      </h3>
                      <div className="flex items-center gap-3">
                        <span className="text-[10px] font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full">
                          {form.personal_ids?.length || 0} Seleccionados
                        </span>
                        <div className="relative" ref={personalAnchorRef}>
                          <button
                            ref={personalButtonRef}
                            type="button"
                            onClick={async () => {
                              if (!selectableUsers.length) {
                                await fetchUsers();
                              }
                              setOpenDropdown((prev) => (prev === "personal" ? null : "personal"));
                            }}
                            className={`p-1.5 rounded-lg transition-all border shadow-sm ${openDropdown === "personal" ? "bg-slate-900 text-white border-slate-900" : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"}`}
                          >
                            <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth="2.5"
                                d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z"
                              />
                            </svg>
                          </button>
                        </div>
                      </div>
                    </header>

                    <div className="grid grid-cols-2 gap-2 min-h-[44px] p-2 bg-slate-50/50 rounded-xl border border-dashed border-slate-200">
                      {form.personal_ids && form.personal_ids.length > 0 ? (
                        form.personal_ids.map((uid) => {
                          const user = selectableUsers.find((u) => Number(u.id) === Number(uid));
                          if (!user) return null;
                          return (
                            <div
                              key={uid}
                              className="flex items-center justify-between bg-white border border-slate-300 pl-3 pr-1 py-1 rounded-lg shadow-sm animate-in fade-in zoom-in-95 group/badge"
                            >
                              <div className="flex flex-col truncate">
                                <span className="text-xs font-bold text-slate-800 truncate">{user.nombre}</span>
                                <span className="text-[9px] text-slate-950 uppercase font-black">({user.rol})</span>
                              </div>
                              <button
                                type="button"
                                onClick={() =>
                                  setForm({ ...form, personal_ids: form.personal_ids.filter((id) => id !== uid) })
                                }
                                className="ml-1 p-1 hover:bg-rose-50 text-slate-300 hover:text-rose-500 rounded-md transition-colors"
                              >
                                <svg className="h-3 w-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                  <path
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    strokeWidth="3"
                                    d="M6 18L18 6M6 6l12 12"
                                  />
                                </svg>
                              </button>
                            </div>
                          );
                        })
                      ) : (
                        <div className="col-span-2 flex items-center justify-center">
                          <p className="text-[10px] text-slate-400 font-medium italic">Sin personal asignado</p>
                        </div>
                      )}
                    </div>
                  </div>

                  {formError && (
                    <div className="rounded-xl bg-rose-50 p-4 border border-rose-100 flex items-center gap-3 animate-in fade-in">
                      <svg
                        className="h-5 w-5 text-rose-500 shrink-0"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                      >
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

                <div className="flex flex-wrap gap-3 pt-5 border-t border-slate-200 mt-4">
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="cta-button flex-1 shadow-xl shadow-emerald-500/20 py-3.5 font-black uppercase text-xs tracking-widest"
                  >
                    {isSubmitting ? "Sincronizando..." : isEditing ? "Actualizar Almacén" : "Guardar Almacén"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setIsModalOpen(false)}
                    className="ghost-button flex-1 py-3.5 font-black uppercase text-xs tracking-widest border-2"
                  >
                    Cancelar
                  </button>
                </div>
              </form>
            </div>
            {openDropdown === "encargado" && encargadoPos && (
              <div
                ref={encargadoDropdownRef}
                className={`absolute rounded-2xl bg-white border border-slate-200 shadow-2xl z-[450] overflow-hidden animate-in fade-in ring-1 ring-slate-100 ${encargadoPos.direction === "up" ? "slide-in-from-bottom-2" : "slide-in-from-top-2"}`}
                style={{
                  width: encargadoPos?.width ?? "18rem",
                  left: encargadoPos?.left ?? 0,
                  top: encargadoPos?.top ?? 0,
                  transform: encargadoPos?.direction === "up" ? "translateY(-100%)" : "translateY(0)",
                }}
              >
                <div className="px-4 py-2 border-b border-slate-100 bg-white">
                  <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">
                    Seleccionar Responsable
                  </span>
                </div>
                <div
                  className="overflow-y-auto overflow-x-hidden scrollbar-thin scrollbar-thumb-slate-200"
                  style={{ maxHeight: encargadoPos?.maxHeight ?? 240 }}
                >
                  {selectableUsers.length
                    ? selectableUsers
                      .filter((u) => !form.encargado?.includes(u.nombre))
                      .map((u) => (
                        <button
                          key={u.id}
                          type="button"
                          onClick={() => {
                            const entry = `${u.nombre} (${u.rol})`;
                            const newValue = form.encargado ? `${form.encargado}, ${entry}` : entry;
                            const newIds = [...(form.responsable_ids || []), u.id];
                            setForm({ ...form, encargado: newValue, responsable_ids: newIds });
                            setOpenDropdown(null);
                          }}
                          className="w-full flex items-center justify-between px-4 py-2.5 hover:bg-slate-50 transition-colors border-b border-slate-100/70 last:border-0"
                        >
                          <div className="text-left flex flex-col">
                            <span className="text-xs font-bold text-slate-800 leading-tight">{u.nombre}</span>
                            <span className="text-[9px] text-slate-400 uppercase font-black">{u.rol}</span>
                          </div>
                          <span className="text-[10px] text-slate-700 font-black uppercase tracking-wider">
                            + Seleccionar
                          </span>
                        </button>
                      ))
                    : (
                      <div className="px-4 py-6 text-center text-[11px] font-medium text-slate-400">
                        No hay usuarios disponibles para asignar.
                      </div>
                    )}
                </div>
              </div>
            )}

            {openDropdown === "personal" && personalPos && (
              <div
                ref={personalDropdownRef}
                className={`absolute rounded-2xl bg-white border border-slate-200 shadow-2xl z-[450] overflow-hidden animate-in fade-in ring-1 ring-slate-100 ${personalPos.direction === "up" ? "slide-in-from-bottom-2" : "slide-in-from-top-2"}`}
                style={{
                  width: personalPos?.width ?? "18rem",
                  left: personalPos?.left ?? 0,
                  top: personalPos?.top ?? 0,
                  transform: personalPos?.direction === "up" ? "translateY(-100%)" : "translateY(0)",
                }}
              >
                <div className="px-4 py-2 border-b border-slate-100 bg-white">
                  <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest">
                    Seleccionar Personal
                  </span>
                </div>
                <div
                  className="overflow-y-auto overflow-x-hidden scrollbar-thin scrollbar-thumb-slate-200"
                  style={{ maxHeight: personalPos?.maxHeight ?? 240 }}
                >
                  {selectableUsers.length
                    ? selectableUsers
                      .filter((u) => !form.personal_ids?.map((id) => Number(id)).includes(Number(u.id)))
                      .map((u) => (
                        <button
                          key={u.id}
                          type="button"
                          onClick={() => {
                            setForm({ ...form, personal_ids: [...(form.personal_ids || []), u.id] });
                            setOpenDropdown(null);
                          }}
                          className="w-full flex items-center justify-between px-4 py-2.5 hover:bg-slate-50 transition-colors border-b border-slate-100/70 last:border-0"
                        >
                          <div className="text-left flex flex-col">
                            <span className="text-xs font-bold text-slate-800 leading-tight">
                              {userSearchTerm ? u.nombre : u.nombre}
                            </span>
                            <span className="text-[9px] text-slate-400 uppercase font-black">{u.rol}</span>
                          </div>
                          <span className="text-[10px] text-slate-700 font-black uppercase tracking-wider">
                            + Agregar
                          </span>
                        </button>
                      ))
                    : (
                      <div className="px-4 py-6 text-center text-[11px] font-medium text-slate-400">
                        No hay usuarios disponibles para asignar.
                      </div>
                    )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {almacenToToggle && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/40 backdrop-blur-[2px] px-4">
          <div className="glass-card w-full max-w-sm p-0 text-center animate-in zoom-in-95 duration-200 overflow-hidden">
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
                ¿Seguro que deseas {almacenToToggle.activo ? "inactivar" : "activar"} la sede{" "}
                <b>{almacenToToggle.nombre}</b>?
              </p>
              <div className="mt-8 flex flex-col gap-3">
                <button
                  onClick={handleToggleStatus}
                  className={`w-full rounded-xl px-4 py-3 text-xs font-black uppercase tracking-widest text-white transition shadow-lg hover:scale-[1.02] ${almacenToToggle.activo ? "bg-amber-600 shadow-amber-500/40 hover:bg-amber-700" : "bg-emerald-600 shadow-emerald-500/40 hover:bg-emerald-700"}`}
                >
                  {isToggling ? "PROCESANDO..." : "SÍ, CONFIRMAR"}
                </button>
                <button
                  onClick={() => setAlmacenToToggle(null)}
                  className="w-full font-black uppercase text-[10px] text-slate-400 hover:text-slate-900 py-2"
                >
                  Omitir y Volver
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {almacenToDelete && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-900/40 backdrop-blur-[2px] px-4">
          <div className="glass-card w-full max-w-sm p-0 text-center animate-in zoom-in-95 duration-200 overflow-hidden">
            <div className="h-1.5 w-full bg-rose-600 shrink-0"></div>
            <div className="p-8">
              <h3 className="text-xl font-black text-slate-900 uppercase tracking-tighter">Eliminar Sede</h3>
              <p className="mt-4 text-sm text-slate-600 leading-relaxed font-bold">
                Se ejecutará `DELETE /api/almacenes/:id` para <b>{almacenToDelete.nombre}</b>.
              </p>
              <div className="mt-8 flex flex-col gap-3">
                <button
                  onClick={handleDeleteAlmacen}
                  className="w-full rounded-xl bg-rose-600 px-4 py-3 text-xs font-black uppercase tracking-widest text-white transition shadow-lg"
                >
                  {isDeletingAlmacen ? "PROCESANDO..." : "SÍ, ELIMINAR"}
                </button>
                <button
                  onClick={() => setAlmacenToDelete(null)}
                  className="w-full font-black uppercase text-[10px] text-slate-400 hover:text-slate-900 py-2"
                >
                  Cancelar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {toast ? (
        <div
          className={`fixed bottom-6 right-6 z-[100] rounded-xl px-6 py-4 shadow-2xl transition-all animate-in slide-in-from-bottom-5 fade-in duration-300 flex items-center gap-3 border ${toast.type === "success" ? "bg-emerald-600 text-white border-emerald-500" : "bg-rose-600 text-white border-rose-500"}`}
        >
          {toast.type === "success" ? (
            <svg
              className="h-5 w-5 opacity-100"
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <polyline points="20 6 9 17 4 12"></polyline>
            </svg>
          ) : (
            <svg
              className="h-5 w-5 opacity-100"
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <circle cx="12" cy="12" r="10"></circle>
              <line x1="12" y1="8" x2="12" y2="12"></line>
              <line x1="12" y1="16" x2="12.01" y2="16"></line>
            </svg>
          )}
          <span className="text-xs font-black uppercase tracking-widest">{toast.message}</span>
        </div>
      ) : null}
    </div>
  );
}
