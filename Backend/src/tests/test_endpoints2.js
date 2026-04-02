process.env.NODE_ENV = 'development';
const app = require('../app');
const PORT = 9997;

async function test() {
  const server = app.listen(PORT, async () => {
    const base = `http://localhost:${PORT}`;

    const loginRes = await fetch(`${base}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'testadmin@test.com', password: 'Test1234' })
    });
    const loginData = await loginRes.json();
    const token = loginData.data.token;
    const headers = { 'Authorization': `Bearer ${token}` };

    const endpoints = [
      ['GET', '/reportes/ventas/diarias'],
      ['GET', '/reportes/ventas/rango?desde=2026-01-01&hasta=2026-12-31'],
      ['GET', '/reportes/ventas-por-cliente'],
      ['GET', '/reportes/ventas-por-vendedor'],
      ['GET', '/reportes/inventario/stock-bajo'],
      ['GET', '/reportes/inventario/valoracion'],
      ['GET', '/reportes/clientes/top'],
      ['GET', '/reportes/clientes/cartera'],
      ['GET', '/api/auth/me'],
      ['GET', '/usuarios/1'],
      ['GET', '/clientes/1'],
      ['GET', '/productos/1'],
      ['GET', '/pagos/factura/1'],
      ['GET', '/health'],
    ];

    console.log('\n=== EXTENDED TEST ===\n');
    for (const [method, path] of endpoints) {
      try {
        const res = await fetch(`${base}${path}`, { method, headers });
        const data = await res.json();
        const ok = data.success ? 'OK' : 'FAIL';
        console.log(`${res.status} ${ok} ${method.padEnd(6)} ${path}`);
        if (!data.success && res.status >= 500) console.log(`  -> ${data.message}`);
      } catch (e) { console.log(`ERR  ${method} ${path} ${e.message}`); }
    }

    server.close();
    process.exit(0);
  });
}
test();
