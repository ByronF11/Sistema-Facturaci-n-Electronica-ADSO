/**
 * @file accessControl.js
 * @description Módulo Cliente (Frontend) para la resolución estática y dinámica 
 * de reglas RBAC. Intercepta y rutea vistas prohibidas.
 */

const ACCESS_RULES = Object.freeze({
  dashboard: {},
  usuarios: { requiredPermissions: ["usuarios.read", "usuarios.create", "usuarios.update", "usuarios.delete", "seguridad.asignaciones.update"] },
  roles: { requiredRoles: ["SUPERUSUARIO"] },
  permisos: { requiredRoles: ["SUPERUSUARIO"] },
  clientes: { requiredPermissions: ["clientes.read", "clientes.create", "clientes.update", "clientes.delete"] },
  proveedores: { requiredPermissions: ["proveedores.read", "proveedores.create", "proveedores.update", "proveedores.delete"] },
  productos: { requiredPermissions: ["productos.read", "productos.create", "productos.update", "productos.delete"] },
  almacenes: { requiredPermissions: ["almacenes.read", "almacenes.create", "almacenes.update", "almacenes.delete"] },
  impuestos: { requiredPermissions: ["impuestos.create", "impuestos.update", "impuestos.delete"] },
  inventario: { requiredPermissions: ["inventario.stock.read", "inventario.movimientos.read", "inventario.ajuste", "inventario.traslado"] },
  ventas: { requiredPermissions: ["facturas.create"] },
  facturas: { requiredPermissions: ["facturas.read", "facturas.create", "facturas.confirmar", "facturas.anular"] },
  pagos: { requiredPermissions: ["pagos.read", "pagos.create", "pagos.anular"] },
  "notas-credito": { requiredPermissions: ["notasCredito.read", "notasCredito.create", "notasCredito.anular"] },
  reportes: { requiredPermissionPrefixes: ["reportes."] },
  "cierre-mensual": { requiredPermissions: ["cierre.read", "cierre.create", "cierre.anular"] },
  configuracion: { requiredPermissions: ["configuracion.read", "configuracion.update"] },
});

const PATH_ACCESS_MAP = Object.freeze([
  { prefix: "/dashboard", accessKey: "dashboard" },
  { prefix: "/dashboard/cierre-mensual", accessKey: "cierre-mensual" },
  { prefix: "/dashboard/facturas", accessKey: "facturas" },
  { prefix: "/dashboard/pagos", accessKey: "pagos" },
  { prefix: "/dashboard/notas-credito", accessKey: "notas-credito" },
  { prefix: "/dashboard/reportes", accessKey: "reportes" },
  { prefix: "/usuarios", accessKey: "usuarios" },
  { prefix: "/roles", accessKey: "roles" },
  { prefix: "/permisos", accessKey: "permisos" },
  { prefix: "/clientes", accessKey: "clientes" },
  { prefix: "/proveedores", accessKey: "proveedores" },
  { prefix: "/productos", accessKey: "productos" },
  { prefix: "/almacenes", accessKey: "almacenes" },
  { prefix: "/impuestos", accessKey: "impuestos" },
  { prefix: "/inventario", accessKey: "inventario" },
  { prefix: "/ventas", accessKey: "ventas" },
  { prefix: "/facturas", accessKey: "facturas" },
  { prefix: "/pagos", accessKey: "pagos" },
  { prefix: "/notas-credito", accessKey: "notas-credito" },
  { prefix: "/reportes", accessKey: "reportes" },
  { prefix: "/cierre-mensual", accessKey: "cierre-mensual" },
  { prefix: "/configuracion", accessKey: "configuracion" },
]);

/**
 * Normaliza el nombre del rol para que la evaluación de acceso no dependa del formato de origen.
 *
 * @param {string} role - Rol recibido desde sesión o perfil.
 * @returns {string}
 */
function normalizeRole(role) {
  return String(role || "").trim().toUpperCase();
}

/**
 * Normaliza el permiso para comparar catálogos dinámicos y reglas del frontend.
 *
 * @param {string} permission - Código de permiso.
 * @returns {string}
 */
function normalizePermission(permission) {
  return String(permission || "").trim().toLowerCase();
}

/**
 * Limpia la ruta para que la validación ignore query strings, hashes y barras finales.
 *
 * @param {string} pathname - Ruta actual.
 * @returns {string}
 */
function normalizePathname(pathname = "") {
  const cleanPath = String(pathname || "").split("?")[0].split("#")[0].trim();
  if (!cleanPath) return "/";
  if (cleanPath === "/") return "/";
  return cleanPath.endsWith("/") ? cleanPath.slice(0, -1) : cleanPath;
}

/**
 * Validador atómico contra una lista de roles.
 * @param {Set<string>} roles - Roles actuales del usuario.
 * @param {string[]} requiredRoles - Roles exigidos por la vista.
 * @returns {boolean}
 */
function hasRole(roles, requiredRoles = []) {
  return requiredRoles.some((role) => roles.has(normalizeRole(role)));
}

/**
 * Validador atómico contra una lista de permisos específicos.
 * @param {Set<string>} permissions - Permisos habilitados.
 * @param {string[]} requiredPermissions - Permisos requeridos.
 * @returns {boolean}
 */
function hasPermission(permissions, requiredPermissions = []) {
  return requiredPermissions.some((permission) => permissions.has(normalizePermission(permission)));
}

/**
 * Evaluador de prefijos (Permite acceso general si se posee 'modulo.*').
 * @param {Set<string>} permissions - Permisos del usuario.
 * @param {string[]} prefixes - Raíz de dominio (Ej: 'reportes.').
 * @returns {boolean}
 */
function hasPermissionPrefix(permissions, prefixes = []) {
  const values = Array.from(permissions);
  return prefixes.some((prefix) => {
    const normalizedPrefix = normalizePermission(prefix);
    return values.some((permission) => permission.startsWith(normalizedPrefix));
  });
}

/**
 * Resuelve una regla estática anclada a `ACCESS_RULES`.
 * @param {string|Object} ruleOrKey 
 * @returns {Object|null}
 */
function resolveRule(ruleOrKey) {
  if (!ruleOrKey) return null;
  if (typeof ruleOrKey === "string") return ACCESS_RULES[ruleOrKey] || null;
  if (ruleOrKey.accessKey) return ACCESS_RULES[ruleOrKey.accessKey] || null;
  return ruleOrKey;
}

/**
 * Evalúa si el contexto actual satisface la política de acceso definida para un módulo o ruta.
 *
 * Se prioriza el bypass de SUPERUSUARIO y luego se valida por roles explícitos,
 * permisos exactos o prefijos de permisos según la regla configurada.
 *
 * @param {string|{accessKey?: string}} ruleOrKey - Clave o regla de acceso.
 * @param {{roles?: Set<string>, permissions?: Set<string>}} context - Contexto calculado desde sesión.
 * @returns {boolean}
 */
function canAccessRule(ruleOrKey, context) {
  const rule = resolveRule(ruleOrKey);
  const roles = context.roles || new Set();
  const permissions = context.permissions || new Set();

  if (!rule) return true;
  if (roles.has("SUPERUSUARIO")) return true;

  const hasNoRestrictions =
    !rule.requiredRoles?.length &&
    !rule.requiredPermissions?.length &&
    !rule.requiredPermissionPrefixes?.length;

  if (hasNoRestrictions) return true;
  if (rule.requiredRoles?.length && hasRole(roles, rule.requiredRoles)) return true;
  if (rule.requiredPermissions?.length && hasPermission(permissions, rule.requiredPermissions)) return true;
  if (rule.requiredPermissionPrefixes?.length && hasPermissionPrefix(permissions, rule.requiredPermissionPrefixes)) return true;

  return false;
}

/**
 * Navega el catálogo transaccional interceptando coincidencias por rama.
 * @param {string} pathname - Ubicación del navegador.
 * @returns {Object|null}
 */
function findRouteRule(pathname = "") {
  const normalizedPath = normalizePathname(pathname);
  const sorted = [...PATH_ACCESS_MAP].sort((a, b) => b.prefix.length - a.prefix.length);
  return sorted.find((rule) => normalizedPath === rule.prefix || normalizedPath.startsWith(`${rule.prefix}/`)) || null;
}

/**
 * Construye el contexto de acceso a partir del perfil autenticado.
 *
 * @param {{rol?: string, roles?: string[], permissions?: string[]}} profile - Perfil activo.
 * @returns {{roles: Set<string>, permissions: Set<string>}}
 */
export function buildAccessContext(profile) {
  return {
    roles: new Set([profile?.rol, ...(Array.isArray(profile?.roles) ? profile.roles : [])].map(normalizeRole).filter(Boolean)),
    permissions: new Set(
      (Array.isArray(profile?.permissions) ? profile.permissions : []).map(normalizePermission).filter(Boolean),
    ),
  };
}

/**
 * Determina si una ruta puede renderizarse para el contexto actual.
 *
 * @param {string} pathname - Ruta a validar.
 * @param {{roles?: Set<string>, permissions?: Set<string>}} context - Contexto de acceso.
 * @returns {boolean}
 */
export function canAccessPath(pathname, context) {
  const normalizedPath = normalizePathname(pathname);
  if (normalizedPath === "/" || normalizedPath === "/dashboard") return true;
  const matchedRoute = findRouteRule(normalizedPath);
  if (!matchedRoute) return true;
  return canAccessRule(matchedRoute.accessKey, context);
}

/**
 * Determina si un item de navegación debe mostrarse en el menú lateral.
 *
 * @param {{accessKey?: string}} item - Configuración del item.
 * @param {{roles?: Set<string>, permissions?: Set<string>}} context - Contexto de acceso.
 * @returns {boolean}
 */
export function canAccessNavItem(item, context) {
  return canAccessRule(item, context);
}

/**
 * Obtiene la primera ruta visible para usar como fallback seguro de navegación.
 *
 * @param {Array<{href?: string, accessKey?: string}>} items - Items de navegación.
 * @param {{roles?: Set<string>, permissions?: Set<string>}} context - Contexto de acceso.
 * @returns {string}
 */
export function getFirstAccessibleHref(items = [], context) {
  const firstVisibleItem = items.find((item) => item.href && canAccessNavItem(item, context));
  return firstVisibleItem?.href || "/dashboard";
}

export { ACCESS_RULES, PATH_ACCESS_MAP, normalizePathname };
