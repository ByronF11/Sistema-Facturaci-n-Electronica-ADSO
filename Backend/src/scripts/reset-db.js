const path = require('path');
const { spawnSync } = require('child_process');
const db = require('../config/database');
const env = require('../config/environment');

function parseArgs(argv) {
  const args = { force: false };
  for (const token of argv) {
    if (token === '--force' || token === '-f') args.force = true;
  }
  return args;
}

function runNodeScript(scriptRelativePath) {
  const scriptPath = path.resolve(__dirname, scriptRelativePath);
  const result = spawnSync(process.execPath, [scriptPath], {
    stdio: 'inherit',
    cwd: path.resolve(__dirname, '..', '..'),
    env: process.env,
  });

  if (result.status !== 0) {
    throw new Error(`Fallo ejecutando ${scriptRelativePath}`);
  }
}

async function dropAllObjects(connection) {
  const [objects] = await connection.execute(
    `SELECT TABLE_NAME AS name, TABLE_TYPE AS type
     FROM information_schema.tables
     WHERE table_schema = ?
     ORDER BY TABLE_TYPE DESC, TABLE_NAME ASC`,
    [env.db.name],
  );

  const views = objects.filter((o) => o.type === 'VIEW').map((o) => o.name);
  const tables = objects.filter((o) => o.type === 'BASE TABLE').map((o) => o.name);

  if (views.length === 0 && tables.length === 0) {
    console.log('No hay objetos para eliminar.');
    return;
  }

  await connection.execute('SET FOREIGN_KEY_CHECKS = 0');
  try {
    for (const viewName of views) {
      await connection.query(`DROP VIEW IF EXISTS \`${viewName}\``);
      console.log(`  VIEW eliminada: ${viewName}`);
    }

    for (const tableName of tables) {
      await connection.query(`DROP TABLE IF EXISTS \`${tableName}\``);
      console.log(`  TABLE eliminada: ${tableName}`);
    }
  } finally {
    await connection.execute('SET FOREIGN_KEY_CHECKS = 1');
  }
}

async function main() {
  const args = parseArgs(process.argv.slice(2));

  if (!args.force) {
    console.error('Este comando es destructivo.');
    console.error('Use: npm run reset:db -- --force');
    process.exitCode = 1;
    return;
  }

  console.log('============================================================');
  console.log('RESET TOTAL DE BASE DE DATOS');
  console.log(`DB: ${env.db.name}`);
  console.log('============================================================');

  let connection;

  try {
    connection = await db.getConnection();
    console.log('Conexion a BD establecida.\n');

    await dropAllObjects(connection);

    console.log('\nObjetos eliminados correctamente.');
  } finally {
    if (connection) connection.release();
    await db.closePool();
  }

  console.log('\nReaplicando migraciones...');
  runNodeScript('../database/migrations/runner.js');

  console.log('\nReaplicando seeds...');
  runNodeScript('./seed-runner.js');

  console.log('\nRESET COMPLETADO: base de datos en estado inicial.');
}

main().catch((error) => {
  console.error(`\n[RESET_DB] ${error.message}`);
  process.exitCode = 1;
});
