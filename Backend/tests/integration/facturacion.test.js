const request = require('supertest');
const bcrypt = require('bcryptjs');
const app = require('../../src/app');
const db = require('../../src/config/database');

const RUN = process.env.RUN_INTEGRATION_TESTS === 'true';
const describeIntegration = RUN ? describe : describe.skip;

const SUPER_EMAIL = 'integration.super@fact.local';
const SUPER_PASSWORD = 'Integracion123!';
const ADMIN_EMAIL = 'integration.admin@fact.local';
const ADMIN_PASSWORD = 'Integracion123!';
const VENDEDOR_EMAIL = 'integration.vendedor@fact.local';
const VENDEDOR_PASSWORD = 'Integracion123!';

const created = {
  users: [],
  clientes: [],
  productos: [],
  almacenes: [],
  impuestos: [],
  facturas: [],
  notas: [],
};

let superToken;
let adminToken;
let vendedorToken;
let clienteId;
let productoId;
let almacenId;
let facturaId;

async function upsertUser({ email, nombre, rol, password }) {
  const hash = await bcrypt.hash(password, 10);

  const [existingRows] = await db.pool.execute('SELECT id FROM usuario WHERE email = ? LIMIT 1', [email]);

  if (existingRows.length > 0) {
    const id = existingRows[0].id;
    await db.pool.execute(
      'UPDATE usuario SET nombre = ?, rol = ?, activo = 1, contrasena_hash = ?, intentos_fallidos = 0, bloqueado_hasta = NULL WHERE id = ?',
      [nombre, rol, hash, id],
    );
    return id;
  }

  const [res] = await db.pool.execute(
    'INSERT INTO usuario (nombre, email, contrasena_hash, rol, activo, intentos_fallidos) VALUES (?, ?, ?, ?, 1, 0)',
    [nombre, email, hash, rol],
  );

  created.users.push(res.insertId);
  return res.insertId;
}

async function login(email, password) {
  const res = await request(app)
    .post('/api/auth/login')
    .send({ email, password });

  expect(res.status).toBe(200);
  expect(res.body.success).toBe(true);
  expect(res.body.data).toHaveProperty('accessToken');
  return res.body.data.accessToken;
}

describeIntegration('Integration - Cobertura extendida API', () => {
  beforeAll(async () => {
    await upsertUser({
      email: SUPER_EMAIL,
      nombre: 'Integration Superusuario',
      rol: 'SUPERUSUARIO',
      password: SUPER_PASSWORD,
    });

    await upsertUser({
      email: ADMIN_EMAIL,
      nombre: 'Integration Admin',
      rol: 'ADMIN',
      password: ADMIN_PASSWORD,
    });

    await upsertUser({
      email: VENDEDOR_EMAIL,
      nombre: 'Integration Vendedor',
      rol: 'VENDEDOR',
      password: VENDEDOR_PASSWORD,
    });

    superToken = await login(SUPER_EMAIL, SUPER_PASSWORD);
    adminToken = await login(ADMIN_EMAIL, ADMIN_PASSWORD);
    vendedorToken = await login(VENDEDOR_EMAIL, VENDEDOR_PASSWORD);
  });

  afterAll(async () => {
    try {
      for (const id of created.notas) {
        await db.pool.execute('DELETE FROM detalle_nota_credito WHERE nota_credito_id = ?', [id]);
        await db.pool.execute('DELETE FROM nota_credito WHERE id = ?', [id]);
      }

      for (const id of created.facturas) {
        await db.pool.execute('DELETE FROM detalle_factura WHERE factura_id = ?', [id]);
        await db.pool.execute('DELETE FROM pago WHERE factura_id = ?', [id]);
        await db.pool.execute('DELETE FROM factura WHERE id = ?', [id]);
      }

      for (const id of created.productos) {
        await db.pool.execute('DELETE FROM movimiento_inventario WHERE producto_id = ?', [id]);
      }

      for (const id of created.almacenes) {
        await db.pool.execute('DELETE FROM movimiento_inventario WHERE almacen_id = ?', [id]);
      }

      for (const id of created.productos) {
        await db.pool.execute('DELETE FROM producto_stock WHERE producto_id = ?', [id]);
      }

      for (const id of created.almacenes) {
        await db.pool.execute('DELETE FROM producto_stock WHERE almacen_id = ?', [id]);
      }

      for (const id of created.productos) {
        await db.pool.execute('DELETE FROM producto WHERE id = ?', [id]);
      }

      for (const id of created.almacenes) {
        await db.pool.execute('DELETE FROM almacen WHERE id = ?', [id]);
      }

      for (const id of created.clientes) {
        await db.pool.execute('DELETE FROM cliente WHERE id = ?', [id]);
      }

      for (const id of created.impuestos) {
        await db.pool.execute('DELETE FROM impuesto WHERE id = ?', [id]);
      }

      for (const id of created.users) {
        await db.pool.execute('DELETE FROM usuario WHERE id = ?', [id]);
      }
    } finally {
      await db.closePool();
    }
  });

  it('Health: endpoint canonico /api/health responde en formato local', async () => {
    const res = await request(app).get('/api/health');

    expect([200, 503]).toContain(res.status);
    expect(res.body).toHaveProperty('data.timestamp');
    expect(String(res.body.data.timestamp)).toMatch(/^[a-z]+\s\d{2}-\d{2}-\d{4}\s\d{2}:\d{2}$/i);
  });

  it('Legacy deshabilitado: /usuarios no debe estar disponible por defecto', async () => {
    const res = await request(app).get('/usuarios');
    expect(res.status).toBe(404);
  });

  it('Auth: me con token valido', async () => {
    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${superToken}`);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.email).toBe(SUPER_EMAIL);
    expect(res.body.data.rol).toBe('SUPERUSUARIO');
  });

  it('Auth: registro publico no permite rol SUPERUSUARIO', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({
        nombre: 'No Permitido',
        email: `noper.${Date.now()}@fact.local`,
        password: 'Valida123*',
        rol: 'SUPERUSUARIO',
      });

    expect([400, 422]).toContain(res.status);
    expect(res.body.success).toBe(false);
  });

  it('Usuarios: ADMIN desactiva y SUPERUSUARIO elimina fisicamente', async () => {
    const softEmail = `integration.user.soft.${Date.now()}@fact.local`;
    const hardEmail = `integration.user.hard.${Date.now()}@fact.local`;

    const createSoftRes = await request(app)
      .post('/api/auth/register')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ nombre: 'Usuario Soft Delete', email: softEmail, password: 'Temp1234!', rol: 'VENDEDOR' });

    expect(createSoftRes.status).toBe(201);
    const softId = createSoftRes.body.data.id;

    const delSoftRes = await request(app)
      .delete(`/api/usuarios/${softId}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(delSoftRes.status).toBe(200);
    expect(delSoftRes.body.message).toMatch(/desactivado/i);

    const getSoftRes = await request(app)
      .get(`/api/usuarios/${softId}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(getSoftRes.status).toBe(200);
    expect(Number(getSoftRes.body.data.activo)).toBe(0);

    const createHardRes = await request(app)
      .post('/api/auth/register')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ nombre: 'Usuario Hard Delete', email: hardEmail, password: 'Temp1234!', rol: 'AUDITOR' });

    expect(createHardRes.status).toBe(201);
    const hardId = createHardRes.body.data.id;

    const delHardRes = await request(app)
      .delete(`/api/usuarios/${hardId}`)
      .set('Authorization', `Bearer ${superToken}`);

    expect(delHardRes.status).toBe(200);
    expect(delHardRes.body.message).toMatch(/fisicamente/i);

    const getHardRes = await request(app)
      .get(`/api/usuarios/${hardId}`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(getHardRes.status).toBe(404);
  });

  it('Facturas/Pagos/Notas: flujo basico end-to-end', async () => {
    const impuestoRes = await request(app)
      .post('/api/impuestos')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ nombre: `IVA INT ${Date.now()}`, porcentaje: 19 });

    expect(impuestoRes.status).toBe(201);
    const impId = impuestoRes.body.data.id;
    created.impuestos.push(impId);

    const almacenRes = await request(app)
      .post('/api/almacenes')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ nombre: `Almacen INT ${Date.now()}`, ubicacion: 'QA' });

    expect(almacenRes.status).toBe(201);
    almacenId = almacenRes.body.data.id;
    created.almacenes.push(almacenId);

    const productoRes = await request(app)
      .post('/api/productos')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ nombre: `Producto INT ${Date.now()}`, descripcion: 'test', precio: 1000, impuesto_id: impId });

    expect(productoRes.status).toBe(201);
    productoId = productoRes.body.data.id;
    created.productos.push(productoId);

    await db.pool.execute(
      'INSERT INTO producto_stock (producto_id, almacen_id, cantidad, stock_minimo) VALUES (?, ?, 50, 5) ON DUPLICATE KEY UPDATE cantidad = VALUES(cantidad)',
      [productoId, almacenId],
    );

    const clienteRes = await request(app)
      .post('/api/clientes')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        nombre: `Cliente INT ${Date.now()}`,
        documento: `DOC-${Date.now()}`,
        email: `cliente.int.${Date.now()}@fact.local`,
        telefono: '3000000000',
        direccion: 'QA',
      });

    expect(clienteRes.status).toBe(201);
    clienteId = clienteRes.body.data.id;
    created.clientes.push(clienteId);

    const facturaRes = await request(app)
      .post('/api/facturas')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ cliente_id: clienteId });

    expect(facturaRes.status).toBe(201);
    facturaId = facturaRes.body.data.id;
    created.facturas.push(facturaId);

    const detalleRes = await request(app)
      .post(`/api/facturas/${facturaId}/detalles`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ producto_id: productoId, almacen_id: almacenId, cantidad: 2 });

    expect(detalleRes.status).toBe(201);

    const confirmarRes = await request(app)
      .put(`/api/facturas/${facturaId}/confirmar`)
      .set('Authorization', `Bearer ${adminToken}`);

    expect(confirmarRes.status).toBe(200);

    const pagoRes = await request(app)
      .post('/api/pagos')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ factura_id: facturaId, monto: 500, metodo_pago: 'EFECTIVO' });

    expect(pagoRes.status).toBe(201);

    const notaRes = await request(app)
      .post('/api/notas-credito')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ factura_id: facturaId, detalles: [{ producto_id: productoId, almacen_id: almacenId, cantidad: 1 }] });

    expect(notaRes.status).toBe(201);
    created.notas.push(notaRes.body.data.nota_credito_id);
  });

  it('Inventario y reportes: endpoints principales responden 200', async () => {
    const endpoints = [
      '/api/inventario/stock',
      '/api/inventario/movimientos',
      '/api/reportes/ventas-mensuales',
      '/api/reportes/productos-top',
      '/api/reportes/inventario',
      '/api/reportes/cartera',
      '/api/reportes/ventas-por-cliente',
      '/api/reportes/ventas-por-vendedor',
      '/api/reportes/ventas/diarias',
      '/api/reportes/ventas/rango?desde=2020-01-01&hasta=2099-12-31',
      '/api/reportes/inventario/stock-bajo',
      '/api/reportes/inventario/valoracion',
      '/api/reportes/clientes/top',
      '/api/reportes/clientes/cartera',
      '/api/reportes/dashboard/totales',
      '/api/reportes/facturas',
      '/api/reportes/stock',
      '/api/reportes/auditoria',
    ];

    for (const endpoint of endpoints) {
      const res = await request(app)
        .get(endpoint)
        .set('Authorization', `Bearer ${adminToken}`);

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
    }
  });

  it('Config IVA: ADMIN actualiza, VENDEDOR rechaza, valor invalido rechaza', async () => {
    await db.pool.execute(
      "INSERT INTO configuracion (clave, valor) VALUES ('IVA', '19') ON DUPLICATE KEY UPDATE valor = VALUES(valor)",
    );

    const okRes = await request(app)
      .patch('/api/configuracion/iva')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ valor: 15 });

    expect(okRes.status).toBe(200);
    expect(okRes.body.success).toBe(true);
    expect(okRes.body.data.clave).toBe('IVA');

    const forbiddenRes = await request(app)
      .patch('/api/configuracion/iva')
      .set('Authorization', `Bearer ${vendedorToken}`)
      .send({ valor: 10 });

    expect(forbiddenRes.status).toBe(403);

    const invalidRes = await request(app)
      .patch('/api/configuracion/iva')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ valor: 100 });

    expect(invalidRes.status).toBe(422);
  });

  it('Cierre mensual: permisos y consulta por periodo', async () => {
    const anio = 2099;
    const mes = 12;

    const cierreRes = await request(app)
      .post('/api/cierre-mensual')
      .set('Authorization', `Bearer ${superToken}`)
      .send({ anio, mes });

    expect([201, 409]).toContain(cierreRes.status);

    const periodoRes = await request(app)
      .get(`/api/cierre-mensual/${anio}/${mes}`)
      .set('Authorization', `Bearer ${superToken}`);

    expect([200, 404]).toContain(periodoRes.status);

    const adminCreateRes = await request(app)
      .post('/api/cierre-mensual')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ anio: 2098, mes: 11 });

    expect(adminCreateRes.status).toBe(403);
  });
});







