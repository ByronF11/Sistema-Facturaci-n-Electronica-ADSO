const path = require("path");
const fs = require("fs");
const env = require("../../config/environment");
const db = require("../../config/database");

const MIGRATIONS_DIR = path.resolve(__dirname);
const BASELINE_FOLDERS = ["000_baseline_v4", "000_baseline_v5"];
const BASELINE_ABSORBED_FOLDERS = {
  "000_baseline_v5": [
    "001_views",
    "003_audit_schema_patch",
    "004_factura_numero_normalization",
    "006_notas_credito_patch",
    "007_cierre_mensual_patch",
    "008_historial_cierres",
    "010_seguridad_rbac",
    "011_human_readable_views",
  ],
};

async function ensureMigrationsTable(connection) {
  const sql = `
    CREATE TABLE IF NOT EXISTS migrations (
      id INT AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(255) NOT NULL UNIQUE,
      executed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
  `;
  await connection.execute(sql);
}

async function getExecutedMigrations(connection) {
  const [rows] = await connection.execute("SELECT name FROM migrations ORDER BY id ASC");
  return rows.map((row) => row.name);
}

function getLatestBaselineFolder(folders) {
  const baselines = folders.filter((folder) => BASELINE_FOLDERS.includes(folder));
  return baselines.sort().slice(-1)[0] || null;
}

function collectMigrationFiles(executed = []) {
  const entries = fs.readdirSync(MIGRATIONS_DIR, { withFileTypes: true });

  let folders = entries
    .filter((e) => e.isDirectory())
    .map((e) => e.name)
    .sort();

  const latestBaseline = getLatestBaselineFolder(folders);
  const hasExecutedMigrations = executed.length > 0;

  if (latestBaseline) {
    if (hasExecutedMigrations) {
      folders = folders.filter((folder) => !BASELINE_FOLDERS.includes(folder));
    } else {
      const absorbed = new Set(BASELINE_ABSORBED_FOLDERS[latestBaseline] || []);
      folders = folders.filter((folder) => {
        if (BASELINE_FOLDERS.includes(folder)) return folder === latestBaseline;
        return !absorbed.has(folder);
      });
    }
  }

  const files = [];

  for (const folder of folders) {
    const folderPath = path.join(MIGRATIONS_DIR, folder);
    const sqlFiles = fs
      .readdirSync(folderPath)
      .filter((f) => f.endsWith(".sql"))
      .sort();

    for (const sqlFile of sqlFiles) {
      files.push({
        name: `${folder}/${sqlFile}`,
        path: path.join(folderPath, sqlFile)
      });
    }
  }

  return files;
}

function hasDelimiter(sql) {
  return /DELIMITER/i.test(sql);
}

function parseDelimiterStatements(sql) {
  const statements = [];
  const lines = sql.replace(/\r\n/g, "\n").replace(/\r/g, "\n").split("\n");
  let currentDelimiter = ";";
  let buffer = "";

  for (const line of lines) {
    const trimmed = line.trim();

    if (/^DELIMITER\s+(.+)$/i.test(trimmed)) {
      const match = trimmed.match(/^DELIMITER\s+(.+)$/i);
      if (buffer.trim()) {
        statements.push(buffer.trim());
        buffer = "";
      }
      currentDelimiter = match[1].trim();
      continue;
    }

    if (currentDelimiter !== ";" && trimmed.endsWith(currentDelimiter)) {
      const content = trimmed.slice(0, -currentDelimiter.length);
      if (content) buffer += content + "\n";
      if (buffer.trim()) {
        statements.push(buffer.trim());
        buffer = "";
      }
      continue;
    }

    if (currentDelimiter === ";" && trimmed.endsWith(";") && !trimmed.startsWith("--")) {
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
    let final = buffer.trim();
    if (final.endsWith(";")) final = final.slice(0, -1);
    if (final.length > 0) statements.push(final);
  }

  return statements
    .map((s) => {
      const lines = s.split("\n");
      const filtered = lines.filter((l) => !l.trim().startsWith("--"));
      return filtered.join("\n").trim();
    })
    .filter((s) => s.length > 0);
}

async function executeMigration(connection, file) {
  const rawSql = fs.readFileSync(file.path, "utf8").trim();

  if (!rawSql) {
    console.warn(`  \u26A0 Archivo vacio, omitido: ${file.name}`);
    return;
  }

  const useDelimiter = hasDelimiter(rawSql);

  if (!useDelimiter) {
    await connection.beginTransaction();
  }

  try {
    let statements;

    if (useDelimiter) {
      statements = parseDelimiterStatements(rawSql);
    } else {
      statements = rawSql
        .split(/;\s*$/m)
        .map((s) => s.trim())
        .filter((s) => s.length > 0);
    }

    for (const statement of statements) {
      await connection.query(statement);
    }

    await connection.execute("INSERT INTO migrations (name) VALUES (?)", [file.name]);

    if (!useDelimiter) {
      await connection.commit();
    }
    console.log(`  \u2714 Ejecutada: ${file.name}`);
  } catch (error) {
    if (!useDelimiter) {
      await connection.rollback();
    }
    console.error(`  \u274C Error en ${file.name}: ${error.message}`);
    throw error;
  }
}

async function run() {
  console.log("=".repeat(60));
  console.log("SISTEMA DE MIGRACIONES POR DOMINIOS");
  console.log(`Base de datos: ${env.db.name}`);
  console.log(`Directorio:    ${MIGRATIONS_DIR}`);
  console.log("=".repeat(60));

  let connection;

  try {
    connection = await db.getConnection();
    console.log("\nConexion a base de datos establecida.\n");

    await ensureMigrationsTable(connection);
    await connection.query("SET @cierre_usuario_id := ?", [env.cierreEventUserId]);

    const executed = await getExecutedMigrations(connection);
    const files = collectMigrationFiles(executed);

    if (files.length === 0) {
      console.log("No se encontraron archivos de migracion.");
      return;
    }

    console.log(`Archivos encontrados: ${files.length}`);
    console.log(`Migraciones ya aplicadas: ${executed.length}\n`);

    let currentFolder = "";
    let applied = 0;
    let skipped = 0;
    let failed = 0;

    for (const file of files) {
      const folder = file.name.split("/")[0];
      if (folder !== currentFolder) {
        currentFolder = folder;
        console.log(`\n--- ${folder} ---`);
      }

      if (executed.includes(file.name)) {
        console.log(`  \u26A0 Ya aplicada: ${file.name}`);
        skipped++;
        continue;
      }

      try {
        await executeMigration(connection, file);
        applied++;
      } catch (error) {
        failed++;
        console.error(`\n\u274C Migracion detenida por error en: ${file.name}`);
        console.error(`   Detalle: ${error.message}`);
        break;
      }
    }

    console.log("\n" + "=".repeat(60));
    console.log("RESUMEN");
    console.log(`  Ejecutadas: ${applied}`);
    console.log(`  Omitidas:   ${skipped}`);
    console.log(`  Fallidas:   ${failed}`);
    console.log("=".repeat(60));

    if (failed > 0) {
      process.exitCode = 1;
    }
  } catch (error) {
    console.error("\n\u274C Error fatal:", error.message);
    process.exitCode = 1;
  } finally {
    if (connection) {
      connection.release();
    }
    await db.closePool();
  }
}

run();
