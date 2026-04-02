const { ROLES, PERMISSIONS } = require("./rbac");

const ROLE_CATALOG = Object.freeze([
  {
    codigo: ROLES.SUPERUSUARIO,
    nombre: "Superusuario",
    descripcion: "Control total del sistema y recuperacion operativa.",
    protegido: true,
  },
  {
    codigo: ROLES.ADMIN,
    nombre: "Administrador",
    descripcion: "Gestion integral de catalogos, procesos y operacion general del negocio.",
    protegido: true,
  },
  {
    codigo: ROLES.VENDEDOR,
    nombre: "Vendedor",
    descripcion: "Operacion comercial, ventas, facturas y recaudo.",
    protegido: true,
  },
  {
    codigo: ROLES.AUDITOR,
    nombre: "Auditor",
    descripcion: "Consulta, trazabilidad y verificacion sin capacidad de operacion transaccional.",
    protegido: true,
  },
  {
    codigo: ROLES.CONTADOR,
    nombre: "Contador",
    descripcion: "Control tributario, recaudo, notas credito, cierres y analitica financiera.",
    protegido: true,
  },
]);

const MODULE_LABELS = Object.freeze({
  usuarios: "Usuarios",
  seguridad: "Seguridad",
  clientes: "Clientes",
  productos: "Productos",
  almacenes: "Almacenes",
  impuestos: "Impuestos",
  inventario: "Inventario",
  facturas: "Facturacion",
  pagos: "Pagos",
  notasCredito: "Notas credito",
  reportes: "Reportes",
  cierre: "Cierre mensual",
  configuracion: "Configuracion",
  proveedores: "Proveedores",
});

function toHumanLabel(code) {
  return String(code || "")
    .replace(/[._]/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

function resolveModule(code) {
  return String(code || "").split(".")[0] || "general";
}

const PERMISSION_CATALOG = Object.freeze(
  Object.keys(PERMISSIONS).map((codigo) => {
    const modulo = resolveModule(codigo);
    return {
      codigo,
      nombre: toHumanLabel(codigo),
      descripcion: `Permite ejecutar la accion ${toHumanLabel(codigo).toLowerCase()} en el sistema.`,
      modulo,
      modulo_nombre: MODULE_LABELS[modulo] || toHumanLabel(modulo),
      protegido: true,
    };
  }),
);

const ROLE_PERMISSION_RELATIONS = Object.freeze(
  Object.entries(PERMISSIONS).flatMap(([permisoCodigo, roles]) =>
    roles.map((rolCodigo) => ({
      rolCodigo,
      permisoCodigo,
    })),
  ),
);

module.exports = {
  ROLE_CATALOG,
  PERMISSION_CATALOG,
  ROLE_PERMISSION_RELATIONS,
};
