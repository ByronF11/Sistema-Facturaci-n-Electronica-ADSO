const db = require("../config/database");
const seguridadRepository = require("../modules/seguridad/seguridad.repository");

function parseArgs(argv) {
  const args = {};

  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (!token.startsWith("--")) continue;

    const key = token.slice(2);
    const nextValue = argv[i + 1];
    const value = nextValue && !nextValue.startsWith("--") ? argv[++i] : true;
    args[key] = value;
  }

  return args;
}

function printUsage() {
  console.log("Uso:");
  console.log("  node src/scripts/reset-modulos.js");
  console.log("");
  console.log("Descripcion:");
  console.log("  Resincroniza el catalogo base de seguridad del sistema sin borrar datos operativos.");
  console.log("  Reaplica roles protegidos, permisos protegidos, relaciones rol-permiso y rol principal de usuarios.");
}

/**
 * Obtiene un resumen del catalogo de seguridad despues de la resincronizacion.
 *
 * @returns {Promise<{roles: number, permisos: number, relaciones: number, usuariosConRolPrincipal: number}>}
 */
async function getSecuritySummary() {
  const [[rolesRow]] = await db.pool.execute("SELECT COUNT(*) AS total FROM rol");
  const [[permissionsRow]] = await db.pool.execute("SELECT COUNT(*) AS total FROM permiso");
  const [[relationsRow]] = await db.pool.execute("SELECT COUNT(*) AS total FROM rol_permiso");
  const [[primaryRolesRow]] = await db.pool.execute(
    "SELECT COUNT(*) AS total FROM usuario_rol WHERE es_principal = 1",
  );

  return {
    roles: Number(rolesRow?.total || 0),
    permisos: Number(permissionsRow?.total || 0),
    relaciones: Number(relationsRow?.total || 0),
    usuariosConRolPrincipal: Number(primaryRolesRow?.total || 0),
  };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));

  if (args.help || args.h) {
    printUsage();
    return;
  }

  console.log("[RESET_MODULOS] Iniciando resincronizacion del catalogo de seguridad...");

  // Reaplica el catalogo protegido definido en RBAC sin tocar informacion comercial,
  // contable o transaccional del sistema.
  await seguridadRepository.syncCatalog();

  const summary = await getSecuritySummary();

  console.log("[RESET_MODULOS] Proceso completado correctamente.");
  console.log(`[RESET_MODULOS] Roles disponibles: ${summary.roles}`);
  console.log(`[RESET_MODULOS] Permisos disponibles: ${summary.permisos}`);
  console.log(`[RESET_MODULOS] Relaciones rol-permiso: ${summary.relaciones}`);
  console.log(`[RESET_MODULOS] Usuarios con rol principal sincronizado: ${summary.usuariosConRolPrincipal}`);
}

main()
  .catch((error) => {
    console.error(`[RESET_MODULOS] ${error.message}`);
    process.exitCode = 1;
  })
  .finally(async () => {
    try {
      await db.closePool();
    } catch (_error) {
      // Se omite el cierre redundante del pool para no ocultar el resultado principal.
    }
  });
