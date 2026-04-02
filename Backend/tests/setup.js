const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

process.env.DB_NAME = process.env.DB_NAME_TEST || process.env.DB_NAME + '_test';

const jwt = require('jsonwebtoken');

function generateTestToken(payload = {}) {
  const defaults = {
    user_id: 1,
    email: 'superadmin@facturacion.com',
    role: 'superadmin'
  };
  return jwt.sign({ ...defaults, ...payload }, process.env.JWT_SECRET, { expiresIn: '1h' });
}

function generateTokenForRole(role, userId = 99) {
  return jwt.sign(
    { user_id: userId, email: `${role}@test.com`, role },
    process.env.JWT_SECRET,
    { expiresIn: '1h' }
  );
}

const db = require('../src/config/database');

async function cleanTestTables() {
  const tables = [
    'reporte_historico',
    'pago',
    'detalle_factura',
    'nota_credito',
    'factura',
    'movimiento_inventario',
    'producto_stock'
  ];
  for (const table of tables) {
    try {
      await db.pool.execute(`DELETE FROM ${table}`);
    } catch (e) {}
  }
}

async function closeDatabase() {
  await db.closePool();
}

module.exports = {
  generateTestToken,
  generateTokenForRole,
  cleanTestTables,
  closeDatabase,
  db
};
