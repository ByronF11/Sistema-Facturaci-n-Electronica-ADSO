const ROLES = Object.freeze({
  SUPERUSUARIO: 'SUPERUSUARIO',
  ADMIN: 'ADMIN',
  VENDEDOR: 'VENDEDOR',
  AUDITOR: 'AUDITOR',
  CONTADOR: 'CONTADOR',
});

const BASE_PERMISSIONS = {
  'usuarios.read': [ROLES.ADMIN, ROLES.AUDITOR],
  'usuarios.create': [ROLES.ADMIN],
  'usuarios.update': [ROLES.ADMIN],
  'usuarios.delete': [ROLES.ADMIN],

  'seguridad.roles.read': [ROLES.ADMIN, ROLES.AUDITOR],
  'seguridad.roles.create': [],
  'seguridad.roles.update': [],
  'seguridad.roles.delete': [],
  'seguridad.permisos.read': [],
  'seguridad.permisos.create': [],
  'seguridad.permisos.update': [],
  'seguridad.permisos.delete': [],
  'seguridad.asignaciones.read': [ROLES.ADMIN, ROLES.AUDITOR],
  'seguridad.asignaciones.update': [ROLES.ADMIN],

  'clientes.read': [ROLES.ADMIN, ROLES.VENDEDOR, ROLES.AUDITOR, ROLES.CONTADOR],
  'clientes.create': [ROLES.ADMIN, ROLES.VENDEDOR],
  'clientes.update': [ROLES.ADMIN, ROLES.VENDEDOR],
  'clientes.delete': [ROLES.ADMIN],

  'productos.read': [ROLES.ADMIN, ROLES.VENDEDOR, ROLES.AUDITOR, ROLES.CONTADOR],
  'productos.create': [ROLES.ADMIN],
  'productos.update': [ROLES.ADMIN],
  'productos.delete': [ROLES.ADMIN],

  'almacenes.read': [ROLES.ADMIN, ROLES.VENDEDOR, ROLES.AUDITOR, ROLES.CONTADOR],
  'almacenes.create': [ROLES.ADMIN],
  'almacenes.update': [ROLES.ADMIN],
  'almacenes.delete': [ROLES.ADMIN],

  'impuestos.read': [ROLES.ADMIN, ROLES.AUDITOR, ROLES.CONTADOR],
  'impuestos.create': [ROLES.ADMIN, ROLES.CONTADOR],
  'impuestos.update': [ROLES.ADMIN, ROLES.CONTADOR],
  'impuestos.delete': [ROLES.ADMIN, ROLES.CONTADOR],

  'inventario.ajuste': [ROLES.ADMIN],
  'inventario.traslado': [ROLES.ADMIN],
  'inventario.stock.read': [ROLES.ADMIN, ROLES.VENDEDOR, ROLES.AUDITOR, ROLES.CONTADOR],
  'inventario.movimientos.read': [ROLES.ADMIN, ROLES.AUDITOR],

  'facturas.read': [ROLES.ADMIN, ROLES.VENDEDOR, ROLES.AUDITOR, ROLES.CONTADOR],
  'facturas.create': [ROLES.ADMIN, ROLES.VENDEDOR],
  'facturas.detalles.create': [ROLES.ADMIN, ROLES.VENDEDOR],
  'facturas.detalles.delete': [ROLES.ADMIN, ROLES.VENDEDOR],
  'facturas.confirmar': [ROLES.ADMIN, ROLES.VENDEDOR],
  'facturas.anular': [ROLES.ADMIN, ROLES.CONTADOR],

  'pagos.create': [ROLES.ADMIN, ROLES.VENDEDOR],
  'pagos.read': [ROLES.ADMIN, ROLES.VENDEDOR, ROLES.AUDITOR, ROLES.CONTADOR],
  'pagos.readByFactura': [ROLES.ADMIN, ROLES.VENDEDOR, ROLES.AUDITOR, ROLES.CONTADOR],
  'pagos.anular': [ROLES.ADMIN, ROLES.CONTADOR],

  'notasCredito.create': [ROLES.ADMIN, ROLES.CONTADOR],
  'notasCredito.read': [ROLES.ADMIN, ROLES.AUDITOR, ROLES.CONTADOR],
  'notasCredito.readByFactura': [ROLES.ADMIN, ROLES.AUDITOR, ROLES.CONTADOR],
  'notasCredito.anular': [ROLES.ADMIN, ROLES.CONTADOR],

  'reportes.ventasMensuales': [ROLES.ADMIN, ROLES.AUDITOR, ROLES.CONTADOR],
  'reportes.productosTop': [ROLES.ADMIN, ROLES.AUDITOR, ROLES.VENDEDOR, ROLES.CONTADOR],
  'reportes.inventario': [ROLES.ADMIN, ROLES.AUDITOR, ROLES.CONTADOR],
  'reportes.cartera': [ROLES.ADMIN, ROLES.AUDITOR, ROLES.CONTADOR],
  'reportes.ventasPorCliente': [ROLES.ADMIN, ROLES.CONTADOR],
  'reportes.ventasPorVendedor': [ROLES.ADMIN, ROLES.CONTADOR, ROLES.AUDITOR],
  'reportes.ventasDiarias': [ROLES.ADMIN, ROLES.CONTADOR, ROLES.VENDEDOR],
  'reportes.ventasRango': [ROLES.ADMIN, ROLES.CONTADOR],
  'reportes.stockBajo': [ROLES.ADMIN, ROLES.CONTADOR],
  'reportes.valoracion': [ROLES.ADMIN, ROLES.CONTADOR],
  'reportes.clientesTop': [ROLES.ADMIN, ROLES.CONTADOR],
  'reportes.clientesCartera': [ROLES.ADMIN, ROLES.CONTADOR],
  'reportes.dashboardTotales': [ROLES.ADMIN, ROLES.VENDEDOR, ROLES.AUDITOR, ROLES.CONTADOR],
  'reportes.dashboard': [ROLES.ADMIN, ROLES.VENDEDOR, ROLES.AUDITOR, ROLES.CONTADOR],
  'reportes.cierre': [ROLES.ADMIN, ROLES.AUDITOR, ROLES.CONTADOR],
  'reportes.facturas': [ROLES.ADMIN, ROLES.AUDITOR, ROLES.VENDEDOR, ROLES.CONTADOR],
  'reportes.stock': [ROLES.ADMIN, ROLES.AUDITOR, ROLES.VENDEDOR],
  'reportes.auditoria': [ROLES.ADMIN, ROLES.AUDITOR],

  'cierre.create': [ROLES.ADMIN, ROLES.CONTADOR],
  'cierre.read': [ROLES.ADMIN, ROLES.AUDITOR, ROLES.CONTADOR],
  'cierre.anular': [ROLES.ADMIN, ROLES.CONTADOR],

  'configuracion.read': [ROLES.ADMIN, ROLES.CONTADOR],
  'configuracion.update': [ROLES.ADMIN],

  'proveedores.read': [ROLES.ADMIN, ROLES.AUDITOR, ROLES.CONTADOR],
  'proveedores.create': [ROLES.ADMIN, ROLES.CONTADOR],
  'proveedores.update': [ROLES.ADMIN, ROLES.CONTADOR],
  'proveedores.delete': [ROLES.ADMIN],
};

const PERMISSIONS = Object.freeze(
  Object.fromEntries(
    Object.entries(BASE_PERMISSIONS).map(([permission, roles]) => [
      permission,
      [...new Set([ROLES.SUPERUSUARIO, ...roles])],
    ]),
  ),
);

function getPermissionRoles(permission) {
  return PERMISSIONS[permission] || [];
}

module.exports = {
  ROLES,
  PERMISSIONS,
  getPermissionRoles,
};
