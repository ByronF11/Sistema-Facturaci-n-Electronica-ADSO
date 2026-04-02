const fs = require('fs');
const path = require('path');
const db = require('../config/database');

const ROOT = path.resolve(__dirname, '..', '..');
const MIGRATION_OUTPUT = path.join(ROOT, 'src', 'database', 'migrations', '000_baseline_v5', '01_schema.sql');
const WORKBENCH_OUTPUT = path.join(ROOT, '..', 'Base de Datos', 'systemfacturacion_db_workbench_v5.sql');

const TABLE_ORDER = [
  'almacen',
  'usuario',
  'rol',
  'permiso',
  'usuario_rol',
  'rol_permiso',
  'cliente',
  'proveedor',
  'impuesto',
  'producto',
  'sesion_caja',
  'producto_stock',
  'movimiento_inventario',
  'factura',
  'detalle_factura',
  'pago',
  'nota_credito',
  'detalle_nota_credito',
  'cliente_saldo_favor',
  'configuracion',
  'configuracion_sistema',
  'cierre_mensual',
  'historial_cierres',
  'kpi_mensual',
  'reporte_historico',
  'migrations',
];

const VIEW_ORDER = [
  'vw_sales_summary',
  'vw_sales_details',
  'vw_products_stock',
  'vw_inventory_movements',
  'vw_top_products',
  'vw_clients_summary',
  'vw_productos_agotandose',
  'vw_users_summary',
  'vw_corte_caja_tiempo_real',
  'vw_kpi_finanzas_mensuales',
  'vw_analitica_clientes_vip',
  'vw_auditoria_critica',
  'vw_facturas_humanas',
  'vw_detalle_factura_humana',
  'vw_pagos_humanos',
  'vw_notas_credito_humanas',
  'vw_usuario_roles_humanos',
  'vw_roles_permisos_humanos',
];

const PROCEDURE_ORDER = [
  'sp_ajustar_stock',
  'sp_recalcular_totales',
  'sp_cierre_caja_seguro',
  'sp_crear_factura',
  'sp_anular_factura',
  'sp_anular_factura_completa',
  'sp_crear_nota_credito',
  'sp_generar_nota_credito',
  'sp_registrar_pago',
  'sp_trasladar_stock',
  'sp_cerrar_mes',
  'sp_inflacion_precios_masivo',
];

const TRIGGER_ORDER = [
  'trg_detalle_bi',
  'trg_detalle_ai',
  'trg_detalle_ad',
  'trg_auditoria_precios',
  'trg_usuario_block',
];

const TABLE_DESCRIPTIONS = {
  almacen: 'Catálogo de almacenes físicos y puntos de operación.',
  usuario: 'Usuarios del sistema con credenciales, sesión y rol principal histórico.',
  rol: 'Catálogo formal de roles administrables.',
  permiso: 'Catálogo formal de permisos por módulo y acción.',
  usuario_rol: 'Asignación de roles a usuarios con soporte de rol principal.',
  rol_permiso: 'Asignación de permisos efectivos a cada rol.',
  cliente: 'Clientes del negocio con identificación, contacto y estado.',
  proveedor: 'Proveedores y sus datos comerciales/financieros.',
  impuesto: 'Impuestos aplicables a productos y facturación.',
  producto: 'Maestro de productos comercializados.',
  sesion_caja: 'Sesiones operativas de caja para POS.',
  producto_stock: 'Existencias por producto y almacén.',
  movimiento_inventario: 'Bitácora de movimientos de inventario.',
  factura: 'Cabecera de factura electrónica y administrativa.',
  detalle_factura: 'Detalle por línea de cada factura.',
  pago: 'Pagos aplicados a facturas.',
  nota_credito: 'Cabecera de notas crédito.',
  detalle_nota_credito: 'Detalle por línea de cada nota crédito.',
  cliente_saldo_favor: 'Saldos a favor generados por notas crédito.',
  configuracion: 'Parámetros funcionales heredados del sistema.',
  configuracion_sistema: 'Parámetros corporativos y de facturación visibles en frontend.',
  cierre_mensual: 'Cierre financiero por periodo contable.',
  historial_cierres: 'Histórico detallado y trazable de cierres mensuales.',
  kpi_mensual: 'KPIs agregados por periodo.',
  reporte_historico: 'Auditoría técnica y funcional del sistema.',
  migrations: 'Control interno del runner de migraciones.',
};

const VIEW_DESCRIPTIONS = {
  vw_facturas_humanas: 'Vista legible de facturas con nombres reales de cliente y usuario.',
  vw_detalle_factura_humana: 'Detalle legible de factura con nombres de producto y almacén.',
  vw_pagos_humanos: 'Vista operativa de pagos con factura y cliente en texto.',
  vw_notas_credito_humanas: 'Vista legible de notas crédito con cliente y factura.',
  vw_usuario_roles_humanos: 'Asignaciones usuario-rol con nombres reales.',
  vw_roles_permisos_humanos: 'Asignaciones rol-permiso con etiquetas legibles.',
};

const HUMAN_VIEWS_SQL = `
CREATE OR REPLACE VIEW vw_facturas_humanas AS
SELECT
  f.id AS factura_id,
  f.numero AS factura_numero,
  f.fecha_emision,
  f.estado,
  f.cliente_id,
  c.nombre AS cliente_nombre,
  c.numero_documento AS cliente_documento,
  f.usuario_id,
  u.nombre AS usuario_nombre,
  f.sesion_caja_id,
  f.subtotal,
  f.impuesto_total,
  f.total,
  COALESCE(SUM(CASE WHEN p.estado = 'ACTIVO' THEN p.monto ELSE 0 END), 0) AS total_pagado,
  f.total
    - COALESCE(SUM(CASE WHEN p.estado = 'ACTIVO' THEN p.monto ELSE 0 END), 0)
    - COALESCE((SELECT SUM(nc.total) FROM nota_credito nc WHERE nc.factura_id = f.id AND nc.estado = 'ACTIVA'), 0) AS saldo_pendiente,
  f.creado_en,
  f.updated_at
FROM factura f
JOIN cliente c ON c.id = f.cliente_id
JOIN usuario u ON u.id = f.usuario_id
LEFT JOIN pago p ON p.factura_id = f.id
GROUP BY
  f.id, f.numero, f.fecha_emision, f.estado, f.cliente_id, c.nombre, c.numero_documento,
  f.usuario_id, u.nombre, f.sesion_caja_id, f.subtotal, f.impuesto_total, f.total, f.creado_en, f.updated_at;

CREATE OR REPLACE VIEW vw_detalle_factura_humana AS
SELECT
  df.id AS detalle_id,
  df.factura_id,
  f.numero AS factura_numero,
  f.estado AS factura_estado,
  df.producto_id,
  p.nombre AS producto_nombre,
  df.almacen_id,
  a.nombre AS almacen_nombre,
  df.cantidad,
  df.precio_unitario,
  df.impuesto_porcentaje,
  df.total_linea,
  df.creado_en
FROM detalle_factura df
JOIN factura f ON f.id = df.factura_id
JOIN producto p ON p.id = df.producto_id
JOIN almacen a ON a.id = df.almacen_id;

CREATE OR REPLACE VIEW vw_pagos_humanos AS
SELECT
  p.id AS pago_id,
  p.factura_id,
  f.numero AS factura_numero,
  f.estado AS factura_estado,
  f.cliente_id,
  c.nombre AS cliente_nombre,
  p.usuario_id,
  u.nombre AS usuario_nombre,
  p.metodo_pago,
  p.monto,
  p.estado AS pago_estado,
  p.created_at
FROM pago p
JOIN factura f ON f.id = p.factura_id
JOIN cliente c ON c.id = f.cliente_id
JOIN usuario u ON u.id = p.usuario_id;

CREATE OR REPLACE VIEW vw_notas_credito_humanas AS
SELECT
  nc.id AS nota_credito_id,
  nc.factura_id,
  f.numero AS factura_numero,
  f.estado AS factura_estado,
  f.cliente_id,
  c.nombre AS cliente_nombre,
  nc.usuario_id,
  u.nombre AS usuario_nombre,
  nc.motivo,
  nc.total,
  nc.estado,
  nc.fecha
FROM nota_credito nc
JOIN factura f ON f.id = nc.factura_id
JOIN cliente c ON c.id = f.cliente_id
JOIN usuario u ON u.id = nc.usuario_id;

CREATE OR REPLACE VIEW vw_usuario_roles_humanos AS
SELECT
  ur.id AS usuario_rol_id,
  ur.usuario_id,
  u.nombre AS usuario_nombre,
  u.email AS usuario_email,
  ur.rol_id,
  r.codigo AS rol_codigo,
  r.nombre AS rol_nombre,
  ur.es_principal,
  ur.creado_en,
  ur.actualizado_en
FROM usuario_rol ur
JOIN usuario u ON u.id = ur.usuario_id
JOIN rol r ON r.id = ur.rol_id;

CREATE OR REPLACE VIEW vw_roles_permisos_humanos AS
SELECT
  rp.id AS rol_permiso_id,
  rp.rol_id,
  r.codigo AS rol_codigo,
  r.nombre AS rol_nombre,
  rp.permiso_id,
  p.codigo AS permiso_codigo,
  p.nombre AS permiso_nombre,
  p.modulo,
  rp.creado_en,
  rp.actualizado_en
FROM rol_permiso rp
JOIN rol r ON r.id = rp.rol_id
JOIN permiso p ON p.id = rp.permiso_id;
`.trim();

function ensureDir(filePath) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
}

function stripDefiner(sql) {
  return sql
    .replace(/DEFINER=`[^`]+`@`[^`]+`\s+/gi, '')
    .replace(/CREATE ALGORITHM=.*? VIEW/gi, 'CREATE VIEW');
}

function objectBlock(title, description, sql) {
  return [
    '',
    '-- ------------------------------------------------------------',
    `-- ${title}`,
    ...(description ? [`-- ${description}`] : []),
    '-- ------------------------------------------------------------',
    sql.trim().replace(/;\s*$/, '') + ';',
  ].join('\n');
}

async function getCreateTable(name) {
  const [rows] = await db.pool.query(`SHOW CREATE TABLE \`${name}\``);
  return rows[0]['Create Table'];
}

async function getCreateView(name) {
  const [rows] = await db.pool.query(`SHOW CREATE VIEW \`${name}\``);
  return stripDefiner(rows[0]['Create View']);
}

async function getCreateProcedure(name) {
  const [rows] = await db.pool.query(`SHOW CREATE PROCEDURE \`${name}\``);
  return stripDefiner(rows[0]['Create Procedure']);
}

async function getCreateTrigger(name) {
  const [rows] = await db.pool.query(`SHOW CREATE TRIGGER \`${name}\``);
  return stripDefiner(rows[0]['SQL Original Statement']);
}

async function main() {
  const [tableRows] = await db.pool.query(
    `SELECT TABLE_NAME, TABLE_TYPE
     FROM information_schema.TABLES
     WHERE TABLE_SCHEMA = DATABASE()
     ORDER BY TABLE_NAME`
  );
  const [routineRows] = await db.pool.query(
    `SELECT ROUTINE_NAME, ROUTINE_TYPE
     FROM information_schema.ROUTINES
     WHERE ROUTINE_SCHEMA = DATABASE()
     ORDER BY ROUTINE_NAME`
  );
  const [triggerRows] = await db.pool.query(
    `SELECT TRIGGER_NAME
     FROM information_schema.TRIGGERS
     WHERE TRIGGER_SCHEMA = DATABASE()
     ORDER BY TRIGGER_NAME`
  );

  const baseTables = tableRows.filter((row) => row.TABLE_TYPE === 'BASE TABLE').map((row) => row.TABLE_NAME);
  const views = tableRows.filter((row) => row.TABLE_TYPE === 'VIEW').map((row) => row.TABLE_NAME);
  const procedures = routineRows.filter((row) => row.ROUTINE_TYPE === 'PROCEDURE').map((row) => row.ROUTINE_NAME);
  const triggers = triggerRows.map((row) => row.TRIGGER_NAME);

  const sortedTables = [...TABLE_ORDER.filter((name) => baseTables.includes(name)), ...baseTables.filter((name) => !TABLE_ORDER.includes(name)).sort()];
  const sortedViews = [...VIEW_ORDER.filter((name) => views.includes(name)), ...views.filter((name) => !VIEW_ORDER.includes(name)).sort()];
  const sortedProcedures = [...PROCEDURE_ORDER.filter((name) => procedures.includes(name)), ...procedures.filter((name) => !PROCEDURE_ORDER.includes(name)).sort()];
  const sortedTriggers = [...TRIGGER_ORDER.filter((name) => triggers.includes(name)), ...triggers.filter((name) => !TRIGGER_ORDER.includes(name)).sort()];

  const lines = [];
  lines.push('/*============================================================');
  lines.push('BASELINE CANÓNICO v5 — SISTEMA DE FACTURACIÓN ELECTRÓNICA');
  lines.push('============================================================');
  lines.push('Este archivo consolida el estado vigente del esquema relacional,');
  lines.push('las vistas operativas/analíticas, los procedimientos almacenados,');
  lines.push('los triggers de negocio y las vistas legibles para consulta humana.');
  lines.push('Generado automáticamente desde la base real para mantener');
  lines.push('consistencia técnica, trazabilidad y reutilización profesional.');
  lines.push('============================================================*/');
  lines.push('');
  lines.push('CREATE DATABASE IF NOT EXISTS systemfacturacion_db');
  lines.push('CHARACTER SET utf8mb4');
  lines.push('COLLATE utf8mb4_unicode_ci;');
  lines.push('');
  lines.push('USE systemfacturacion_db;');
  lines.push('');
  lines.push('SET FOREIGN_KEY_CHECKS = 0;');
  lines.push('');
  lines.push('-- Limpieza controlada de vistas legibles y analíticas');
  for (const viewName of [...VIEW_ORDER].reverse()) {
    lines.push(`DROP VIEW IF EXISTS \`${viewName}\`;`);
  }
  lines.push('');
  lines.push('-- Limpieza controlada de triggers de negocio');
  for (const triggerName of sortedTriggers.slice().reverse()) {
    lines.push(`DROP TRIGGER IF EXISTS \`${triggerName}\`;`);
  }
  lines.push('');
  lines.push('DELIMITER $$');
  for (const procName of sortedProcedures.slice().reverse()) {
    lines.push(`DROP PROCEDURE IF EXISTS \`${procName}\`$$`);
  }
  lines.push('DELIMITER ;');
  lines.push('');
  lines.push('-- Limpieza controlada de tablas físicas');
  for (const tableName of sortedTables.slice().reverse()) {
    lines.push(`DROP TABLE IF EXISTS \`${tableName}\`;`);
  }
  lines.push('');

  for (const tableName of sortedTables) {
    const createTable = await getCreateTable(tableName);
    lines.push(objectBlock(`TABLA: ${tableName.toUpperCase()}`, TABLE_DESCRIPTIONS[tableName], createTable));
  }

  lines.push('');
  lines.push('-- Reactivación temporal para construir vistas sobre tablas definitivas');
  lines.push('SET FOREIGN_KEY_CHECKS = 1;');

  for (const viewName of sortedViews) {
    const createView = await getCreateView(viewName);
    lines.push(objectBlock(`VIEW: ${viewName.toUpperCase()}`, VIEW_DESCRIPTIONS[viewName] || 'Vista de apoyo operativo, analítico o administrativo.', createView));
  }

  lines.push(objectBlock('VIEWS: CONSULTA HUMANA', 'Vistas adicionales orientadas a lectura administrativa con nombres reales en lugar de solo IDs.', HUMAN_VIEWS_SQL));

  lines.push('');
  lines.push('DELIMITER $$');
  for (const procedureName of sortedProcedures) {
    const createProcedure = await getCreateProcedure(procedureName);
    lines.push(objectBlock(`PROCEDURE: ${procedureName.toUpperCase()}`, 'Procedimiento almacenado vigente en la base real.', `${createProcedure}$$`));
  }
  lines.push('');
  for (const triggerName of sortedTriggers) {
    const createTrigger = await getCreateTrigger(triggerName);
    lines.push(objectBlock(`TRIGGER: ${triggerName.toUpperCase()}`, 'Trigger vigente de automatización y control de negocio.', `${createTrigger}$$`));
  }
  lines.push('DELIMITER ;');
  lines.push('');
  lines.push('/* FIN DEL BASELINE CANÓNICO v5 */');
  lines.push('');

  const sql = lines.join('\n');
  ensureDir(MIGRATION_OUTPUT);
  ensureDir(WORKBENCH_OUTPUT);
  fs.writeFileSync(MIGRATION_OUTPUT, sql, 'utf8');
  fs.writeFileSync(WORKBENCH_OUTPUT, sql, 'utf8');

  console.log(`Archivo generado: ${MIGRATION_OUTPUT}`);
  console.log(`Archivo generado: ${WORKBENCH_OUTPUT}`);
}

main()
  .catch(async (error) => {
    console.error('[generate-baseline-v5] Error:', error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    try { await db.closePool(); } catch (_) {}
  });
