const path = require("path");
const fs = require("fs");
const env = require("../config/environment");
const db = require("../config/database");

const SEEDS_DIR = path.resolve(__dirname, "../database/seeds");

const SEED_ORDER_DEV = [
  "seed_taxes.sql",
  "seed_users.sql",
  "seed_clients.sql",
  "seed_warehouses.sql",
  "seed_products.sql",
  "seed_stock.sql",
  "seed_billing.sql",
  "seed_system_config.sql",
];

const SEED_ORDER_PROD = [
  "seed_system_config.sql",
  "seed_taxes.sql",
  "seed_users_super.sql",
];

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
      buffer += content + "\n";
      if (buffer.trim()) {
        statements.push(buffer.trim());
        buffer = "";
      }
      continue;
    }

    if (currentDelimiter === ";" && trimmed.endsWith(";")) {
      buffer += line + "\n";
      if (buffer.trim()) {
        statements.push(buffer.trim().replace(/;$/, ""));
        buffer = "";
      }
      continue;
    }

    buffer += line + "\n";
  }

  if (buffer.trim()) {
    const final = buffer.trim().replace(/;$/, "");
    if (final.length > 0) statements.push(final);
  }

  return statements
    .map((s) => s
      .split("\n")
      .filter((l) => !l.trim().startsWith("--"))
      .join("\n")
      .trim())
    .filter((s) => s.length > 0);
}

async function executeSeed(connection, fileName) {
  const filePath = path.join(SEEDS_DIR, fileName);

  if (!fs.existsSync(filePath)) {
    console.warn(`  ⚠ Archivo no encontrado: ${fileName}`);
    return;
  }

  const rawSql = fs.readFileSync(filePath, "utf8").trim();

  if (!rawSql) {
    console.warn(`  ⚠ Archivo vacio: ${fileName}`);
    return;
  }

  try {
    const statements = parseSqlStatements(rawSql);

    for (const statement of statements) {
      await connection.query(statement);
    }

    console.log(`  ✔ Seed ejecutado: ${fileName}`);
  } catch (error) {
    console.error(`  ❌ Error en ${fileName}: ${error.message}`);
    throw error;
  }
}

async function run() {
  console.log("=".repeat(50));
  console.log("SISTEMA DE SEEDS - DATOS INICIALES");
  console.log(`Base de datos: ${env.db.name}`);
  console.log(`Entorno: ${env.nodeEnv}`);
  console.log("=".repeat(50));

  const seedOrder = env.nodeEnv === "production" ? SEED_ORDER_PROD : SEED_ORDER_DEV;

  let connection;

  try {
    connection = await db.getConnection();
    console.log("Conexion establecida.\n");

    await connection.beginTransaction();

    let executed = 0;
    let errors = 0;

    for (const seedFile of seedOrder) {
      try {
        await executeSeed(connection, seedFile);
        executed++;
      } catch (error) {
        errors++;
        console.error(`\n❌ Seed detenido por error en: ${seedFile}`);
        await connection.rollback();
        console.log("Rollback ejecutado.");
        break;
      }
    }

    if (errors === 0) {
      await connection.commit();
      console.log("\nCommit ejecutado.");
    }

    console.log("\n" + "=".repeat(50));
    console.log("RESUMEN");
    console.log(`  Ejecutados: ${executed}`);
    console.log(`  Errores:    ${errors}`);
    console.log("=".repeat(50));

    if (errors > 0) process.exitCode = 1;
  } catch (error) {
    console.error("\n❌ Error fatal:", error.message);
    process.exitCode = 1;
  } finally {
    if (connection) connection.release();
    await db.closePool();
  }
}

run();
