/**
 * @file api.js
 * @description Cliente HTTP base del frontend.
 * Inyecta sesión, resuelve renovación de token y traduce errores a mensajes de negocio.
 */

import { getAccessToken, logout, setSession } from "./auth";
import { formatBusinessMessage } from "@/utils/uiFormatters";

export const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000/api";

/**
 * Interpreta la respuesta HTTP y devuelve JSON o texto según el contenido.
 * @param {Response} response 
 * @returns {Promise<any>}
 */
async function parseResponse(response) {
  const contentType = response.headers.get("content-type") || "";
  return contentType.includes("application/json") ? response.json() : response.text();
}

/**
 * Normaliza errores del backend para exponerlos en formato consistente.
 * @param {Response} response 
 * @param {any} payload 
 * @returns {Error}
 */
function buildError(response, payload) {
  let backendMessage = typeof payload === "string" ? payload : payload?.message || "Error inesperado";

  if (payload?.errors && typeof payload.errors === "object") {
    const details = Object.entries(payload.errors)
      .map(([field, msg]) => `${field}: ${msg}`)
      .join(", ");
    if (details) backendMessage = `${backendMessage} (${details})`;
  } else if (Array.isArray(payload?.details)) {
    const details = payload.details.join(", ");
    if (details) backendMessage = `${backendMessage} (${details})`;
  }

  const fallbackMessage =
    response.status === 401
      ? "Acceso restringido: valide nuevamente su sesión."
      : response.status === 403
        ? "Acceso restringido: consulte sus permisos asignados en el sistema."
        : "No fue posible completar la operación solicitada.";
  const customMessage = formatBusinessMessage(backendMessage, fallbackMessage);
  const error = new Error(customMessage);
  error.status = response.status;
  error.payload = payload;
  return error;
}

/**
 * Solicita un nuevo token de acceso cuando la sesión sigue vigente en cookies.
 * @returns {Promise<string>} Nuevo token de acceso.
 */
async function tryRefreshToken() {
  const response = await fetch(`${API_BASE_URL}/auth/refresh`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    credentials: "include",
    cache: "no-store",
    body: JSON.stringify({}),
  });

  if (!response.ok) {
    throw new Error("No se pudo renovar la sesión");
  }

  const payload = await parseResponse(response);
  const accessToken = payload?.data?.accessToken;
  if (!accessToken) {
    throw new Error("Respuesta de renovación inválida");
  }

  setSession({ accessToken });
  return accessToken;
}

/**
 * Ejecuta peticiones autenticadas contra la API del sistema.
 * @param {string} path - URL sufija de la API.
 * @param {Object} options - Parámetros de petición (method, body, headers, retryOnAuth).
 * @returns {Promise<any>}
 */
export async function apiFetch(path, { method = "GET", body, headers, retryOnAuth = true } = {}) {
  const token = getAccessToken();
  const requestHeaders = {
    "Content-Type": "application/json",
    ...(headers || {}),
  };

  if (token) {
    requestHeaders.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE_URL}${path}`, {
    method,
    headers: requestHeaders,
    credentials: "include",
    cache: "no-store",
    body: body ? JSON.stringify(body) : undefined,
  });

  const payload = await parseResponse(response);

  if (!response.ok) {
    if (response.status === 401 && retryOnAuth) {
      try {
        await tryRefreshToken();
        return apiFetch(path, { method, body, headers, retryOnAuth: false });
      } catch {
        await logout();
        return;
      }
    }

    throw buildError(response, payload);
  }

  return payload;
}
