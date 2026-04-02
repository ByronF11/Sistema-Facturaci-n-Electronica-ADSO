const fs = require("fs");
const path = require("path");
const db = require("../config/database");
const seguridadRepository = require("../modules/seguridad/seguridad.repository");

const BASELINE_SEED_FILE = path.resolve(
  __dirname,
  "../database/migrations/002_seeds/01_seeds.sql",
);

function parseArgs(argv) {
  const args = { force: false };

  for (const token of argv) {
    if (token === "--force" || token === "-f") {
      args.force = true;
    }
  }

  return args;
}

function printUsage() {
  console.log("Uso:");
  console.log("  npm run reset:baseline -- --force");
  console.log("");
  console.log("Descripcion:");
  console.log("  Restaura los datos funcionales iniciales del sistema sin recrear el esquema.");
  console.log("  Conserva la estructura de la base de datos y repone el dataset maestro oficial.");
}

function parseSqlStatements(sql) {
  const statements = [];
  const lines = sql.replace(/\r\n/g, "\n").replace(/\r/g, "\n").split("\n");
  let currentDelimiter = ";";
  let buffer = "";

  for (const line of lines) {
    const trimmed = line.trim();
    const delimiterMatch = trimmed.match(/^DELIMITER\s+(.+)$/i);

    if (delimiterMatch) {
      if (buffer.trim()) {
        statements.push(buffer.trim());
        buffer = "";
      }
      currentDelimiter = delimiterMatch[1].trim();
      continue;
    }

    if (currentDelimiter !== ";" && trimmed.endsWith(currentDelimiter)) {
      const content = line.slice(0, line.length - currentDelimiter.length);
      buffer += `${content}\n`;
      if (buffer.trim()) {
        statements.push(buffer.trim());
        buffer = "";
      }
      continue;
    }

    if (currentDelimiter === ";" && trimmed.endsWith(";")) {
      buffer += `${line}\n`;
      if (buffer.trim()) {
        statements.push(buffer.trim().replace(/;$/, ""));
        buffer = "";
      }
      continue;
    }

    buffer += `${line}\n`;
  }

  if (buffer.trim()) {
    const finalStatement = buffer.trim().replace(/;$/, "");
    if (finalStatement.length > 0) {
      statements.push(finalStatement);
    }
  }

  return statements
    .map((statement) =>
      statement
        .split("\n")
        .filter((line) => !line.trim().startsWith("--"))
        .join("\n")
        .trim(),
    )
    .filter((statement) => statement.length > 0);
}

async function executeBaselineSeed() {
  if (!fs.existsSync(BASELINE_SEED_FILE)) {
    throw new Error(`No se encontro la semilla canonica: ${BASELINE_SEED_FILE}`);
  }

  const rawSql = fs.readFileSync(BASELINE_SEED_FILE, "utf8").trim();
  if (!rawSql) {
    throw new Error("La semilla canonica esta vacia.");
  }

  const statements = parseSqlStatements(rawSql);
  const connection = await db.getConnection();

  try {
    for (const statement of statements) {
      await connection.query(statement);
    }
  } finally {
    connection.release();
  }
}

async function getSummary() {
  const [[usersRow]] = await db.pool.execute("SELECT COUNT(*) AS total FROM usuario");
  const [[clientsRow]] = await db.pool.execute("SELECT COUNT(*) AS total FROM cliente");
  const [[productsRow]] = await db.pool.execute("SELECT COUNT(*) AS total FROM producto");
  const [[facturasRow]] = await db.pool.execute("SELECT COUNT(*) AS total FROM factura");
  const [[pagosRow]] = await db.pool.execute("SELECT COUNT(*) AS total FROM pago");

  return {
    usuarios: Number(usersRow?.total || 0),
    clientes: Number(clientsRow?.total || 0),
    productos: Number(productsRow?.total || 0),
    facturas: Number(facturasRow?.total || 0),
    pagos: Number(pagosRow?.total || 0),
  };
}

async function main() {
  const args = parseArgs(process.argv.slice(2));

  if (!args.force) {
    console.error("Este comando restaura el dataset inicial y elimina cambios operativos posteriores.");
    console.error("Use: npm run reset:baseline -- --force");
    process.exitCode = 1;
    return;
  }

  console.log("[RESET_BASELINE] Restaurando datos iniciales del sistema...");

  // Reaplica el dataset oficial sin recrear tablas ni vistas. Esto devuelve catalogos,
  // seguridad, inventario, cartera y cierres al estado funcional de demostracion.
  await executeBaselineSeed();

  // Se resincroniza el catalogo RBAC por si hubo cambios manuales posteriores en seguridad.
  await seguridadRepository.syncCatalog();

  const summary = await getSummary();

  console.log("[RESET_BASELINE] Restauracion completada.");
  console.log(`[RESET_BASELINE] Usuarios: ${summary.usuarios}`);
  console.log(`[RESET_BASELINE] Clientes: ${summary.clientes}`);
  console.log(`[RESET_BASELINE] Productos: ${summary.productos}`);
  console.log(`[RESET_BASELINE] Facturas: ${summary.facturas}`);
  console.log(`[RESET_BASELINE] Pagos: ${summary.pagos}`);
}

main()
  .catch((error) => {
    console.error(`[RESET_BASELINE] ${error.message}`);
    process.exitCode = 1;
  })
  .finally(async () => {
    try {
      await db.closePool();
    } catch (_error) {
      // Se omite el cierre redundante para no tapar el resultado principal.
    }
  });
