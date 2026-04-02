const db = require('../../config/database');
const env = require('../../config/environment');

const REQUIRED_TABLES = [
  'migrations',
  'usuario',
  'cliente',
  'impuesto',
  'producto',
  'almacen',
  'producto_stock',
  'movimiento_inventario',
  'factura',
  'detalle_factura',
  'pago',
  'nota_credito',
  'detalle_nota_credito',
  'reporte_historico',
  'cierre_mensual',
  'kpi_mensual',
];

const REQUIRED_EVENTS = ['e_ejecutar_cierre_mensual'];

function pickValue(row, ...keys) {
  for (const key of keys) {
    if (Object.prototype.hasOwnProperty.call(row, key)) return row[key];
  }
  return undefined;
}

async function getTableSet() {
  const [rows] = await db.pool.execute(
    'SELECT TABLE_NAME FROM information_schema.tables WHERE table_schema = ?',
    [env.db.name],
  );
  return new Set(rows.map((row) => pickValue(row, 'TABLE_NAME', 'table_name')));
}

async function getColumns(tableName) {
  const [rows] = await db.pool.execute(
    'SELECT COLUMN_NAME FROM information_schema.columns WHERE table_schema = ? AND table_name = ?',
    [env.db.name, tableName],
  );
  return new Set(rows.map((row) => pickValue(row, 'COLUMN_NAME', 'column_name')));
}

async function getEventSet() {
  const [rows] = await db.pool.execute(
    'SELECT EVENT_NAME FROM information_schema.events WHERE event_schema = ?',
    [env.db.name],
  );
  return new Set(rows.map((row) => pickValue(row, 'EVENT_NAME', 'event_name')));
}

async function verify() {
  try {
    console.log('='.repeat(60));
    console.log('VERIFICACION DE ESQUEMA DE BASE DE DATOS');
    console.log(`DB: ${env.db.name}`);
    console.log('='.repeat(60));

    const tableSet = await getTableSet();
    const missingTables = REQUIRED_TABLES.filter((t) => !tableSet.has(t));

    if (missingTables.length > 0) {
      throw new Error(`Tablas faltantes: ${missingTables.join(', ')}`);
    }

    const usuarioCols = await getColumns('usuario');
    if (!usuarioCols.has('contrasena_hash')) {
      throw new Error('La tabla usuario debe tener la columna contrasena_hash');
    }

    const auditoriaCols = await getColumns('reporte_historico');
    if (!auditoriaCols.has('accion')) {
      throw new Error('La tabla reporte_historico debe tener la columna accion');
    }
    if (!auditoriaCols.has('entidad')) {
      throw new Error('La tabla reporte_historico debe tener la columna entidad');
    }
    if (!auditoriaCols.has('entidad_id')) {
      throw new Error('La tabla reporte_historico debe tener la columna entidad_id');
    }

    const [fkRows] = await db.pool.execute(
      'SELECT COUNT(*) AS total FROM information_schema.referential_constraints WHERE constraint_schema = ?',
      [env.db.name],
    );

    const fkTotal = Number(pickValue(fkRows[0] || {}, 'total', 'TOTAL', 'Count(*)') || 0);

    if (fkTotal < 8) {
      throw new Error('Se detectaron menos llaves foraneas de las esperadas; revise migraciones');
    }

    const eventSet = await getEventSet();
    const missingEvents = REQUIRED_EVENTS.filter((e) => !eventSet.has(e));
    if (missingEvents.length > 0) {
      console.warn(`[MIGRATE_VERIFY] Eventos no instalados en este entorno: ${missingEvents.join(', ')}`);
      console.warn('[MIGRATE_VERIFY] El scheduler mensual queda pendiente para despliegue o configuracion DBA.');
    } else {
      console.log(`OK: eventos verificados (${REQUIRED_EVENTS.length})`);
    }

    console.log('OK: esquema base consistente');
    console.log(`OK: tablas verificadas (${REQUIRED_TABLES.length})`);
    console.log(`OK: llaves foraneas detectadas (${fkTotal})`);
  } finally {
    await db.closePool();
  }
}

verify().catch((error) => {
  console.error(`[MIGRATE_VERIFY] ${error.message}`);
  process.exit(1);
});
