const bcrypt = require('bcryptjs');
const db = require('../config/database');

async function setup() {
  const hash = await bcrypt.hash('Test1234', 12);
  
  await db.pool.execute(
    `INSERT INTO usuario (nombre, email, password, rol) 
     VALUES (?, ?, ?, ?) 
     ON DUPLICATE KEY UPDATE password = VALUES(password), rol = VALUES(rol)`,
    ['Test Admin', 'testadmin@test.com', hash, 'ADMIN']
  );
  console.log('Usuario testadmin@test.com creado con password Test1234');

  await db.pool.execute('UPDATE usuario SET intentos_fallidos = 0, bloqueado_hasta = NULL');
  console.log('Intentos fallidos reseteados');

  await db.closePool();
}

setup().catch(e => { console.error(e.message); process.exit(1); });
