process.env.NODE_ENV = 'development';
const app = require('../app');
const { setServerState, SERVER_STATES } = require('../core/serverState');
const PORT = 9990;

async function run() {
  return new Promise((resolve) => {
    const server = app.listen(PORT, async () => {
      setServerState(SERVER_STATES ? SERVER_STATES.RUNNING : 'RUNNING');
      const base = `http://localhost:${PORT}`;
      let ok = 0, fail = 0;

      const lr = await fetch(`${base}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: 'testadmin@test.com', password: 'Test1234' })
      });
      const ld = await lr.json();
      const token = ld.data ? (ld.data.token || ld.data.accessToken) : null;
      if (!token) { console.log('FATAL: No token:', JSON.stringify(ld)); server.close(); resolve(); return; }
      console.log('LOGIN OK\n');

      const h = { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' };

      async function t(method, path, body, expectMin, expectMax) {
        try {
          const opts = { method, headers: h };
          if (body) opts.body = JSON.stringify(body);
          const res = await fetch(`${base}${path}`, opts);
          const text = await res.text();
          const data = text ? JSON.parse(text) : { success: true };
          const min = expectMin || 200;
          const max = expectMax || 299;
          const pass = res.status >= min && res.status <= max;
          if (pass) ok++; else fail++;
          const tag = pass ? '\x1b[32mPASS\x1b[0m' : '\x1b[31mFAIL\x1b[0m';
          console.log(`  ${res.status} ${tag}  ${method.padEnd(7)} ${path}`);
          if (!pass) console.log(`        -> ${data.message}`);
          return data;
        } catch (e) {
          fail++;
          console.log(`  ERR \x1b[31mFAIL\x1b[0m  ${method.padEnd(7)} ${path} -> ${e.message}`);
          return null;
        }
      }

      // === Health ===
      console.log('--- SISTEMA ---');
      await t('GET', '/health');

      // === Auth ===
      console.log('\n--- AUTH ---');
      await t('GET', '/api/auth/me');

      // === Impuestos (crear primero para FK de producto) ===
      console.log('\n--- IMPUESTOS ---');
      await t('GET', '/impuestos');
      const imp = await t('POST', '/impuestos', { nombre: 'IVA Test', porcentaje: 19 }, 200, 299);
      const impId = imp && imp.data ? imp.data.id : 1;
      await t('GET', `/impuestos/${impId}`);
      await t('PUT', `/impuestos/${impId}`, { nombre: 'IVA Actualizado' });

      // === Almacenes (crear primero para FK de inventario/factura) ===
      console.log('\n--- ALMACENES ---');
      await t('GET', '/almacenes');
      const alm = await t('POST', '/almacenes', { nombre: 'Bodega Test' }, 200, 299);
      const almId = alm && alm.data ? alm.data.id : 1;
      await t('GET', `/almacenes/${almId}`);
      await t('PUT', `/almacenes/${almId}`, { nombre: 'Bodega Actualizada' });

      // === Usuarios ===
      console.log('\n--- USUARIOS ---');
      await t('GET', '/usuarios');
      const usr = await t('POST', '/api/auth/register', { nombre: 'Vendedor Test', email: `v${Date.now()}@test.com`, password: 'Test1234!x', rol: 'VENDEDOR' }, 200, 299);
      const usrId = usr && usr.data ? usr.data.id : 1;
      await t('GET', `/usuarios/${usrId}`);
      await t('PUT', `/usuarios/${usrId}`, { nombre: 'Vendedor Actualizado' });

      // === Clientes ===
      console.log('\n--- CLIENTES ---');
      await t('GET', '/clientes');
      const cli = await t('POST', '/clientes', { nombre: 'Cliente Test', documento: `D${Date.now()}` }, 200, 299);
      const cliId = cli && cli.data ? cli.data.id : 1;
      await t('GET', `/clientes/${cliId}`);
      await t('PUT', `/clientes/${cliId}`, { nombre: 'Cliente Actualizado' });

      // === Productos ===
      console.log('\n--- PRODUCTOS ---');
      await t('GET', '/productos');
      const prod = await t('POST', '/productos', { nombre: 'Producto Test', descripcion: 'Desc', precio: 50000, impuesto_id: impId }, 200, 299);
      const prodId = prod && prod.data ? prod.data.id : 1;
      await t('GET', `/productos/${prodId}`);
      await t('PUT', `/productos/${prodId}`, { nombre: 'Producto Actualizado' });

      // === Inventario ===
      console.log('\n--- INVENTARIO ---');
      await t('GET', '/inventario/stock');
      await t('GET', '/inventario/movimientos');
      await t('POST', '/inventario/ajuste', { producto_id: prodId, almacen_id: almId, cantidad: 100, tipo: 'ENTRADA', referencia: 'Stock inicial test' }, 200, 299);
      await t('POST', '/inventario/traslado', null, 400, 422);

      // === Facturas ===
      console.log('\n--- FACTURAS ---');
      await t('GET', '/facturas');
      const fac = await t('POST', '/facturas', { cliente_id: cliId, almacen_id: almId }, 200, 299);
      const facId = fac && fac.data ? fac.data.id : 1;
      await t('GET', `/facturas/${facId}`);
      await t('POST', `/facturas/${facId}/detalles`, { producto_id: prodId, almacen_id: almId, cantidad: 2 }, 200, 299);
      await t('PUT', `/facturas/${facId}/confirmar`, null, 200, 299);
      await t('PUT', `/facturas/${facId}/anular`, null, 200, 409);

      // === Pagos ===
      console.log('\n--- PAGOS ---');
      await t('GET', '/pagos');
      await t('GET', `/pagos/factura/${facId}`);

      // === Notas de Credito ===
      console.log('\n--- NOTAS DE CREDITO ---');
      await t('GET', '/notas-credito');

      // === Reportes (todos) ===
      console.log('\n--- REPORTES ---');
      await t('GET', '/reportes/ventas-mensuales');
      await t('GET', '/reportes/productos-top');
      await t('GET', '/reportes/inventario');
      await t('GET', '/reportes/cartera');
      await t('GET', '/reportes/ventas/diarias');
      await t('GET', '/reportes/ventas/rango?desde=2026-01-01&hasta=2026-12-31');
      await t('GET', '/reportes/ventas-por-cliente');
      await t('GET', '/reportes/ventas-por-vendedor');
      await t('GET', '/reportes/inventario/stock-bajo');
      await t('GET', '/reportes/inventario/valoracion');
      await t('GET', '/reportes/clientes/top');
      await t('GET', '/reportes/clientes/cartera');
      await t('GET', '/reportes/dashboard/totales');

      // === Cierre ===
      console.log('\n--- CIERRE MENSUAL ---');
      await t('GET', '/cierre-mensual');

      // === DELETE (soft delete) ===
      console.log('\n--- ELIMINACION (soft delete) ---');
      await t('DELETE', `/usuarios/${usrId}`);
      await t('DELETE', `/clientes/${cliId}`);
      await t('DELETE', `/productos/${prodId}`);
      await t('DELETE', `/almacenes/${almId}`);
      await t('DELETE', `/impuestos/${impId}`);

      console.log(`\n${'='.repeat(50)}`);
      console.log(`  RESULTADO FINAL: \x1b[32m${ok} PASS\x1b[0m / \x1b[31m${fail} FAIL\x1b[0m / ${ok + fail} TOTAL`);
      console.log(`${'='.repeat(50)}\n`);

      server.close();
      resolve();
    });
  });
}

run().then(() => process.exit(0));
