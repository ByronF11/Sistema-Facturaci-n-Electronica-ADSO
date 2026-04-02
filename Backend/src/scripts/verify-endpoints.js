const request = require('supertest');
const app = require('../app');
const db = require('../config/database');
const { cleanupQaArtifacts } = require('./cleanup-qa-artifacts');

const BASE_URL = '/api';

function nowTag() {
  return Date.now().toString();
}

function pickBestStockEntry(items = []) {
  const candidates = Array.isArray(items)
    ? items.filter((item) => Number(item?.producto_id) > 0 && Number(item?.almacen_id) > 0)
    : [];

  if (candidates.length === 0) return null;

  return [...candidates].sort((a, b) => Number(b?.cantidad || 0) - Number(a?.cantidad || 0))[0];
}

async function run() {
  await cleanupQaArtifacts();
  const results = [];

  function record(ok, name, status, detail = '') {
    results.push({ ok, name, status, detail });
  }

  async function call(name, fn, expectedStatuses = [200]) {
    try {
      const res = await fn();
      const ok = expectedStatuses.includes(res.status);
      record(ok, name, res.status, ok ? '' : `Esperado ${expectedStatuses.join(',')}`);
      return res;
    } catch (error) {
      record(false, name, 0, error.message);
      return null;
    }
  }

  // 1) Health
  await call('GET /api/health', () => request(app).get(`${BASE_URL}/health`), [200, 503]);

  // 2) Auth base
  const regEmail = `qa.reg.${nowTag()}@facturacion-qa.com`;
  await call('POST /api/auth/register', () => request(app)
    .post(`${BASE_URL}/auth/register`)
    .send({ nombre: 'QA Registro', email: regEmail, password: 'Valida123*!', rol: 'VENDEDOR' }), [401]);

  const superLogin = await call('POST /api/auth/login (superuser)', () => request(app)
    .post(`${BASE_URL}/auth/login`)
    .send({ email: 'superuser@facturacion.com', password: 'SuperUser123*!' }), [200]);

  if (!superLogin || !superLogin.body?.data?.accessToken) {
    throw new Error('No se pudo autenticar superuser. Abortando verificacion.');
  }

  let superToken = superLogin.body.data.accessToken;
  const superRefresh = superLogin.body.data.refreshToken;

  await call('GET /api/auth/me', () => request(app)
    .get(`${BASE_URL}/auth/me`)
    .set('Authorization', `Bearer ${superToken}`), [200]);

  const refreshRes = await call('POST /api/auth/refresh', () => request(app)
    .post(`${BASE_URL}/auth/refresh`)
    .send({ refreshToken: superRefresh }), [200]);

  if (refreshRes?.body?.data?.accessToken) superToken = refreshRes.body.data.accessToken;

  await call('POST /api/auth/logout', () => request(app)
    .post(`${BASE_URL}/auth/logout`)
    .set('Authorization', `Bearer ${superToken}`), [200]);

  // Re-login tras logout
  const superLogin2 = await call('POST /api/auth/login (superuser re-login)', () => request(app)
    .post(`${BASE_URL}/auth/login`)
    .send({ email: 'superuser@facturacion.com', password: 'SuperUser123*!' }), [200]);
  superToken = superLogin2.body.data.accessToken;

  const auth = (r) => r.set('Authorization', `Bearer ${superToken}`);

  // 3) Usuarios CRUD
  const uEmail = `qa.user.${nowTag()}@facturacion-qa.com`;
  const uCreate = await call('POST /api/auth/register', () => auth(request(app)
    .post(`${BASE_URL}/auth/register`)
    .send({ nombre: 'QA Usuario', email: uEmail, password: 'Valida123*!', rol: 'AUDITOR' })), [201]);
  const usuarioId = uCreate?.body?.data?.id;

  await call('GET /api/usuarios', () => auth(request(app).get(`${BASE_URL}/usuarios`)), [200]);
  if (usuarioId) {
    await call('GET /api/usuarios/:id', () => auth(request(app).get(`${BASE_URL}/usuarios/${usuarioId}`)), [200]);
    await call('PUT /api/usuarios/:id', () => auth(request(app)
      .put(`${BASE_URL}/usuarios/${usuarioId}`)
      .send({ nombre: 'QA Usuario Editado' })), [200]);
  }

  // 3.1) Seguridad formal: roles, permisos y asignaciones
  const rolesList = await call('GET /api/roles', () => auth(request(app).get(`${BASE_URL}/roles`)), [200]);
  const permisosList = await call('GET /api/permisos', () => auth(request(app).get(`${BASE_URL}/permisos`)), [200]);

  const customRoleCode = `QA_ROLE_${nowTag()}`;
  const roleCreate = await call('POST /api/roles', () => auth(request(app)
    .post(`${BASE_URL}/roles`)
    .send({ codigo: customRoleCode, nombre: 'Rol QA Seguridad', descripcion: 'Rol temporal de verificacion' })), [201]);
  const roleId = roleCreate?.body?.data?.id;

  if (roleId) {
    await call('GET /api/roles/:id', () => auth(request(app).get(`${BASE_URL}/roles/${roleId}`)), [200]);
    await call('PUT /api/roles/:id', () => auth(request(app)
      .put(`${BASE_URL}/roles/${roleId}`)
      .send({ descripcion: 'Rol temporal QA editado' })), [200]);
  }

  const firstPermissionId = permisosList?.body?.data?.find?.((permiso) => permiso.activo)?.id;
  if (roleId && firstPermissionId) {
    await call('GET /api/roles/:id/permisos', () => auth(request(app).get(`${BASE_URL}/roles/${roleId}/permisos`)), [200]);
    await call('POST /api/roles/:id/permisos', () => auth(request(app)
      .post(`${BASE_URL}/roles/${roleId}/permisos`)
      .send({ permiso_id: firstPermissionId })), [200]);
  }

  if (usuarioId) {
    await call('GET /api/usuarios/:id/roles', () => auth(request(app).get(`${BASE_URL}/usuarios/${usuarioId}/roles`)), [200]);
    if (roleId) {
      await call('POST /api/usuarios/:id/roles', () => auth(request(app)
        .post(`${BASE_URL}/usuarios/${usuarioId}/roles`)
        .send({ rol_id: roleId })), [200]);
      await call('DELETE /api/usuarios/:id/roles/:rolId', () => auth(request(app)
        .delete(`${BASE_URL}/usuarios/${usuarioId}/roles/${roleId}`)), [200]);
    }
    await call('DELETE /api/usuarios/:id', () => auth(request(app).delete(`${BASE_URL}/usuarios/${usuarioId}`)), [200]);
  }

  if (roleId && firstPermissionId) {
    await call('DELETE /api/roles/:id/permisos/:permisoId', () => auth(request(app)
      .delete(`${BASE_URL}/roles/${roleId}/permisos/${firstPermissionId}`)), [200]);
  }

  if (roleId) {
    await call('DELETE /api/roles/:id', () => auth(request(app).delete(`${BASE_URL}/roles/${roleId}`)), [200]);
  }

  // 4) Impuestos CRUD
  const iCreate = await call('POST /api/impuestos', () => auth(request(app)
    .post(`${BASE_URL}/impuestos`)
    .send({ nombre: `IVA QA ${nowTag()}`, porcentaje: 19 })), [201]);
  const impuestoId = iCreate?.body?.data?.id;

  await call('GET /api/impuestos', () => auth(request(app).get(`${BASE_URL}/impuestos`)), [200]);
  if (impuestoId) {
    await call('GET /api/impuestos/:id', () => auth(request(app).get(`${BASE_URL}/impuestos/${impuestoId}`)), [200]);
    await call('PUT /api/impuestos/:id', () => auth(request(app)
      .put(`${BASE_URL}/impuestos/${impuestoId}`)
      .send({ porcentaje: 18 })), [200]);
    await call('DELETE /api/impuestos/:id', () => auth(request(app).delete(`${BASE_URL}/impuestos/${impuestoId}`)), [200]);
  }

  // 5) Almacenes CRUD
  const aCreate = await call('POST /api/almacenes', () => auth(request(app)
    .post(`${BASE_URL}/almacenes`)
    .send({ nombre: `Almacen QA ${nowTag()}`, ubicacion: 'QA' })), [201]);
  const almacenId = aCreate?.body?.data?.id;

  await call('GET /api/almacenes', () => auth(request(app).get(`${BASE_URL}/almacenes`)), [200]);
  if (almacenId) {
    await call('GET /api/almacenes/:id', () => auth(request(app).get(`${BASE_URL}/almacenes/${almacenId}`)), [200]);
    await call('PUT /api/almacenes/:id', () => auth(request(app)
      .put(`${BASE_URL}/almacenes/${almacenId}`)
      .send({ ubicacion: 'QA-EDIT' })), [200]);
    await call('PATCH /api/almacenes/:id/estado', () => auth(request(app)
      .patch(`${BASE_URL}/almacenes/${almacenId}/estado`)
      .send({ activo: 0 })), [200]);
  }

  // 6) Productos CRUD
  const pCreate = await call('POST /api/productos', () => auth(request(app)
    .post(`${BASE_URL}/productos`)
    .send({ nombre: `Producto QA ${nowTag()}`, descripcion: 'QA', precio: 12345, impuesto_id: 1 })), [201]);
  const productoId = pCreate?.body?.data?.id;

  await call('GET /api/productos', () => auth(request(app).get(`${BASE_URL}/productos`)), [200]);
  if (productoId) {
    await call('GET /api/productos/:id', () => auth(request(app).get(`${BASE_URL}/productos/${productoId}`)), [200]);
    await call('PUT /api/productos/:id', () => auth(request(app)
      .put(`${BASE_URL}/productos/${productoId}`)
      .send({ precio_venta: 15500, stock_actual: 5.5, stock_minimo: 3 })), [200]);
  }

  // 7) Clientes CRUD
  const cCreate = await call('POST /api/clientes', () => auth(request(app)
    .post(`${BASE_URL}/clientes`)
    .send({
      nombre: `Cliente QA ${nowTag()}`,
      tipo_documento: 'CC',
      numero_documento: `DOCQA${nowTag()}`,
      email: `cliente.qa.${nowTag()}@facturacion-qa.com`,
      telefono: '3000000011',
      direccion: 'QA-DIR',
    })), [201]);
  const clienteId = cCreate?.body?.data?.id;

  await call('GET /api/clientes', () => auth(request(app).get(`${BASE_URL}/clientes`)), [200]);
  if (clienteId) {
    await call('GET /api/clientes/:id', () => auth(request(app).get(`${BASE_URL}/clientes/${clienteId}`)), [200]);
    await call('PUT /api/clientes/:id', () => auth(request(app)
      .put(`${BASE_URL}/clientes/${clienteId}`)
      .send({ telefono: '3000000099' })), [200]);
  }

  // 8) Inventario
  const stockRes = await call('GET /api/inventario/stock', () => auth(request(app).get(`${BASE_URL}/inventario/stock`)), [200]);
  await call('GET /api/inventario/movimientos', () => auth(request(app).get(`${BASE_URL}/inventario/movimientos`)), [200]);
  await call('POST /api/inventario/ajuste', () => auth(request(app)
    .post(`${BASE_URL}/inventario/ajuste`)
    .send({ producto_id: 1, almacen_id: 1, cantidad: 1, tipo: 'ENTRADA', referencia: 'QA-AJUSTE' })), [201, 200]);

  const stockItems = stockRes?.body?.data?.items || [];
  const stockEntry = pickBestStockEntry(stockItems) || stockItems[0];
  let productoFlujoId = Number(stockEntry?.producto_id || 1);
  let almacenFlujoId = Number(stockEntry?.almacen_id || 1);

  const almacenesRes = await call('GET /api/almacenes (inventory flow)', () => auth(request(app).get(`${BASE_URL}/almacenes`)), [200]);
  const almacenesRaw = almacenesRes?.body?.data?.items || almacenesRes?.body?.data || [];
  const almacenesActivos = (Array.isArray(almacenesRaw) ? almacenesRaw : []).filter((item) => Number(item.activo) === 1);
  const almacenDestino = almacenesActivos.find((item) => Number(item.id) !== almacenFlujoId);

  if (stockEntry && almacenDestino) {
    await call('POST /api/inventario/traslado', () => auth(request(app)
      .post(`${BASE_URL}/inventario/traslado`)
      .send({
        producto_id: productoFlujoId,
        almacen_origen_id: almacenFlujoId,
        almacen_destino_id: Number(almacenDestino.id),
        cantidad: 1,
        referencia: 'QA-TRASLADO'
      })), [201, 200]);
  } else {
    record(true, 'POST /api/inventario/traslado', 0, 'SKIP: no hay stock/origen-destino valido para traslado');
  }

  const stockFacturaRes = await call('GET /api/inventario/stock (factura flow)', () => auth(request(app).get(`${BASE_URL}/inventario/stock`)), [200]);
  const stockFacturaItems = stockFacturaRes?.body?.data?.items || [];
  const stockFacturaEntry = pickBestStockEntry(stockFacturaItems) || stockFacturaItems[0];
  productoFlujoId = Number(stockFacturaEntry?.producto_id || productoFlujoId || 1);
  almacenFlujoId = Number(stockFacturaEntry?.almacen_id || almacenFlujoId || 1);

  // 9) Facturas
  const fCreate = await call('POST /api/facturas', () => auth(request(app)
    .post(`${BASE_URL}/facturas`)
    .send({ cliente_id: clienteId || 1 })), [201]);
  const facturaId = fCreate?.body?.data?.id;

  await call('GET /api/facturas', () => auth(request(app).get(`${BASE_URL}/facturas`)), [200]);
  if (facturaId) {
    await call('GET /api/facturas/:id', () => auth(request(app).get(`${BASE_URL}/facturas/${facturaId}`)), [200]);

    const dAdd = await call('POST /api/facturas/:id/detalles', () => auth(request(app)
      .post(`${BASE_URL}/facturas/${facturaId}/detalles`)
      .send({ producto_id: productoFlujoId, almacen_id: almacenFlujoId, cantidad: 1 })), [200, 201]);

    const detalleId = dAdd?.body?.data?.detalles?.[0]?.id || dAdd?.body?.data?.detalle?.id;

    await call('PUT /api/facturas/:id/confirmar', () => auth(request(app)
      .put(`${BASE_URL}/facturas/${facturaId}/confirmar`)), [200]);

    if (detalleId) {
      await call('DELETE /api/facturas/:id/detalles/:detalleId', () => auth(request(app)
        .delete(`${BASE_URL}/facturas/${facturaId}/detalles/${detalleId}`)), [200, 409]);
    }
  }

  // factura para anular
  const f2 = await call('POST /api/facturas (anular flow)', () => auth(request(app)
    .post(`${BASE_URL}/facturas`)
    .send({ cliente_id: clienteId || 1 })), [201]);
  const factura2Id = f2?.body?.data?.id;
  if (factura2Id) {
    await call('PUT /api/facturas/:id/anular', () => auth(request(app)
      .put(`${BASE_URL}/facturas/${factura2Id}/anular`)
      .send({ motivo: 'QA-ANULACION' })), [200, 409]);
  }

  // 10) Pagos
  const facturaPagoId = 2;
  const pagosFactura = await call('GET /api/pagos/factura/:id', () => auth(request(app).get(`${BASE_URL}/pagos/factura/${facturaPagoId}`)), [200]);
  await call('GET /api/pagos', () => auth(request(app).get(`${BASE_URL}/pagos`)), [200]);

  let pagoId;
  const saldoPendiente = Number(pagosFactura?.body?.data?.resumen?.saldo_pendiente || 0);
  if (saldoPendiente > 0) {
    const montoPago = Math.min(1000, saldoPendiente);
    const pPago = await call('POST /api/pagos', () => auth(request(app)
      .post(`${BASE_URL}/pagos`)
      .send({ factura_id: facturaPagoId, monto: montoPago, metodo_pago: 'EFECTIVO' })), [201]);
    pagoId = pPago?.body?.data?.id || pPago?.body?.data?.pago_id;
  } else {
    record(true, 'POST /api/pagos', 0, 'SKIP: factura sin saldo pendiente para prueba de pago');
  }

  if (pagoId) {
    await call('GET /api/pagos/:id', () => auth(request(app).get(`${BASE_URL}/pagos/${pagoId}`)), [200]);
  }
  // 11) Notas credito
  if (facturaId) {
    const nCreate = await call('POST /api/notas-credito', () => auth(request(app)
      .post(`${BASE_URL}/notas-credito`)
      .send({
        factura_id: facturaId,
        motivo: 'DEVOLUCION',
        detalles: [{ producto_id: productoFlujoId, almacen_id: almacenFlujoId, cantidad: 1 }]
      })), [201]);

    const notaId = nCreate?.body?.data?.nota_credito_id || nCreate?.body?.data?.id;
    await call('GET /api/notas-credito', () => auth(request(app).get(`${BASE_URL}/notas-credito`)), [200]);
    if (notaId) {
      await call('GET /api/notas-credito/:id', () => auth(request(app).get(`${BASE_URL}/notas-credito/${notaId}`)), [200]);
    }
    await call('GET /api/notas-credito/factura/:id', () => auth(request(app).get(`${BASE_URL}/notas-credito/factura/${facturaId}`)), [200]);
  }

  // 12) Reportes
  const reportes = [
    '/reportes/ventas-mensuales',
    '/reportes/productos-top',
    '/reportes/inventario',
    '/reportes/cartera',
    '/reportes/ventas-por-cliente',
    '/reportes/ventas-por-vendedor',
    '/reportes/ventas/diarias',
    '/reportes/ventas/rango?desde=2020-01-01&hasta=2099-12-31',
    '/reportes/inventario/stock-bajo',
    '/reportes/inventario/valoracion',
    '/reportes/clientes/top',
    '/reportes/clientes/cartera',
    '/reportes/dashboard/totales',
    '/reportes/facturas',
    '/reportes/stock',
    '/reportes/auditoria',
  ];

  for (const r of reportes) {
    await call(`GET /api${r}`, () => auth(request(app).get(`${BASE_URL}${r}`)), [200]);
  }

  // 13) Cierre mensual
  const y = 2097;
  const m = 11;
  await call('POST /api/cierre-mensual', () => auth(request(app)
    .post(`${BASE_URL}/cierre-mensual`)
    .send({ anio: y, mes: m })), [201, 409]);
  await call('GET /api/cierre-mensual', () => auth(request(app).get(`${BASE_URL}/cierre-mensual`)), [200]);
  await call('GET /api/cierre-mensual/:anio/:mes', () => auth(request(app).get(`${BASE_URL}/cierre-mensual/${y}/${m}`)), [200, 404]);

  // 14) Deletes pendientes
  if (clienteId) {
    await call('DELETE /api/clientes/:id', () => auth(request(app).delete(`${BASE_URL}/clientes/${clienteId}`)), [200, 409]);
  }
  if (productoId) {
    await call('DELETE /api/productos/:id', () => auth(request(app).delete(`${BASE_URL}/productos/${productoId}`)), [200]);
  }
  if (almacenId) {
    await call('DELETE /api/almacenes/:id', () => auth(request(app).delete(`${BASE_URL}/almacenes/${almacenId}`)), [200]);
  }

  // Summary
  const passed = results.filter((r) => r.ok);
  const failed = results.filter((r) => !r.ok);

  console.log('\n================ RESUMEN ENDPOINTS ================');
  console.log(`Total: ${results.length}`);
  console.log(`PASS:  ${passed.length}`);
  console.log(`FAIL:  ${failed.length}`);

  if (failed.length > 0) {
    console.log('\n--- FALLIDOS ---');
    for (const f of failed) {
      console.log(`[FAIL] ${f.name} -> status=${f.status} ${f.detail}`);
    }
    process.exitCode = 1;
  } else {
    console.log('\nTodos los endpoints verificados en esta bateria pasaron.');
  }

  await cleanupQaArtifacts();
  await db.closePool();
}

run().catch(async (error) => {
  console.error('[VERIFY_ENDPOINTS] Error fatal:', error.message);
  try {
    await cleanupQaArtifacts();
    await db.closePool();
  } catch (_e) {}
  process.exit(1);
});

