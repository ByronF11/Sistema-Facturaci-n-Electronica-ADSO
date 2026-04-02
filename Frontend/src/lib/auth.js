/**
 * @file auth.js
 * @description Utilidades de sesión del frontend.
 * Gestiona el token de acceso y el contexto básico del usuario autenticado.
 */

export const ACCESS_TOKEN_KEY = "sfe_access_token";
export const ACCESS_ROLE_KEY = "sfe_access_role";

/**
 * Devuelve el almacenamiento de sesión solo en entorno navegador.
 *
 * @returns {Storage|null}
 */
function getStorage() {
  if (typeof window === "undefined") return null;
  return window.sessionStorage;
}

/**
 * Obtiene el token de acceso persistido para las peticiones protegidas.
 *
 * @returns {string|null}
 */
export function getAccessToken() {
  const storage = getStorage();
  if (!storage) return null;
  return storage.getItem(ACCESS_TOKEN_KEY);
}

/**
 * Persiste la sesión actual y deja una copia explícita del rol para la capa de UI.
 *
 * @param {{accessToken?: string}} session - Datos mínimos de sesión.
 * @returns {void}
 */
export function setSession({ accessToken }) {
  const storage = getStorage();
  if (!storage) return;

  if (accessToken) {
    storage.setItem(ACCESS_TOKEN_KEY, accessToken);
    try {
      const [, payload] = accessToken.split(".");
      const decoded = JSON.parse(window.atob(payload));
      const role = decoded?.rol || decoded?.role || "";
      if (role) {
        storage.setItem(ACCESS_ROLE_KEY, String(role));
      }
    } catch {
      storage.removeItem(ACCESS_ROLE_KEY);
    }
  }

  window.localStorage.removeItem(ACCESS_TOKEN_KEY);
  window.localStorage.removeItem(ACCESS_ROLE_KEY);
  window.localStorage.removeItem("sfe_refresh_token");
}

/**
 * Limpia completamente la sesión local activa.
 *
 * @returns {void}
 */
export function clearSession() {
  const storage = getStorage();
  if (!storage) return;

  storage.removeItem(ACCESS_TOKEN_KEY);
  storage.removeItem(ACCESS_ROLE_KEY);
  window.localStorage.removeItem(ACCESS_TOKEN_KEY);
  window.localStorage.removeItem(ACCESS_ROLE_KEY);
  window.localStorage.removeItem("sfe_refresh_token");
}

/**
 * Decodifica el payload del token para obtener perfil y claims de acceso.
 *
 * @returns {Record<string, unknown>|null}
 */
export function decodeAccessToken() {
  const token = getAccessToken();
  if (!token) return null;

  try {
    const [, payload] = token.split(".");
    return JSON.parse(window.atob(payload));
  } catch {
    return null;
  }
}

/**
 * Cierra sesión en backend y garantiza limpieza local aun cuando la red falle.
 *
 * @param {{redirect?: boolean}} options - Control de redirección al login.
 * @returns {Promise<void>}
 */
export async function logout({ redirect = true } = {}) {
  const token = getAccessToken();

  try {
    await fetch(`${process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000/api"}/auth/logout`, {
      method: "POST",
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      credentials: "include",
    });
  } catch {
    // La sesión local debe cerrarse incluso si el backend no responde.
  }

  clearSession();

  if (redirect && typeof window !== "undefined") {
    window.location.href = "/login";
  }
}
