process.env.NODE_ENV = 'development';
const app = require('../app');

const PORT = 9998;

async function testEndpoints() {
  const server = app.listen(PORT, async () => {
    const base = `http://localhost:${PORT}`;
    
    try {
      // 1. Login
      const passwords = ['Test1234'];
      let token = null;

      for (const pwd of passwords) {
        const loginRes = await fetch(`${base}/api/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: 'testadmin@test.com', password: pwd })
        });
        const loginData = await loginRes.json();
        if (loginData.success && loginData.data) {
          token = loginData.data.accessToken || loginData.data.token;
          if (token) {
            console.log(`LOGIN OK con password: ${pwd}`);
            break;
          }
        }
      }

      if (!token) {
        console.log('No se pudo obtener token. Probando con modulo auth...');
        for (const pwd of passwords) {
          const loginRes = await fetch(`${base}/api/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email: 'byron@example.com', password: pwd })
          });
          const loginData = await loginRes.json();
          console.log(`byron@example.com + ${pwd} =>`, loginData.success, loginData.message);
          if (loginData.success && loginData.data && loginData.data.accessToken) {
            token = loginData.data.accessToken;
            console.log('LOGIN OK');
            break;
          }
        }
      }

      if (!token) {
        console.log('FATAL: No se pudo obtener token');
        server.close();
        process.exit(1);
      }

      const headers = { 'Authorization': `Bearer ${token}` };

      // 2. Test endpoints
      const endpoints = [
        ['GET', '/usuarios'],
        ['GET', '/clientes'],
        ['GET', '/productos'],
        ['GET', '/almacenes'],
        ['GET', '/impuestos'],
        ['GET', '/inventario/stock'],
        ['GET', '/inventario/movimientos'],
        ['GET', '/facturas'],
        ['GET', '/pagos'],
        ['GET', '/notas-credito'],
        ['GET', '/reportes/ventas-mensuales'],
        ['GET', '/reportes/productos-top'],
        ['GET', '/reportes/inventario'],
        ['GET', '/reportes/cartera'],
        ['GET', '/reportes/dashboard/totales'],
        ['GET', '/cierre-mensual'],
      ];

      console.log('\n=== TESTING ENDPOINTS ===\n');
      
      for (const [method, path] of endpoints) {
        try {
          const res = await fetch(`${base}${path}`, { method, headers });
          const data = await res.json();
          const status = res.status;
          const ok = data.success ? 'OK' : 'FAIL';
          const msg = data.message || '';
          console.log(`${status} ${ok} ${method.padEnd(6)} ${path.padEnd(40)} ${msg}`);
          if (!data.success && status === 500) {
            console.log(`  ERROR: ${data.message}`);
          }
        } catch (e) {
          console.log(`ERR  ${method.padEnd(6)} ${path.padEnd(40)} ${e.message}`);
        }
      }

    } catch (e) {
      console.log('Test error:', e.message);
    }

    server.close();
    process.exit(0);
  });
}

testEndpoints();
