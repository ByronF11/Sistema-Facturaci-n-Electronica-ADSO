const db = require('../config/database');
const env = require('../config/environment');
const bcrypt = require('bcryptjs');

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i++) {
    const token = argv[i];
    if (!token.startsWith('--')) continue;
    const key = token.slice(2);
    const value = argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[++i] : true;
    args[key] = value;
  }
  return args;
}

function printUsage() {
  console.log('Uso:');
  console.log('  node src/scripts/reset-superadmin-password.js --email <correo> --password <nueva_clave>');
  console.log('Opciones:');
  console.log('  --email      Correo del SUPERUSUARIO. Opcional: usa SUPERUSUARIO_EMAIL del .env');
  console.log('  --password   Nueva clave (requerida)');
}

async function findUserByEmail(email) {
  const [rows] = await db.pool.execute(
    'SELECT id, email, rol, activo FROM usuario WHERE email = ? LIMIT 1',
    [email],
  );
  return rows[0] || null;
}

async function updatePassword(userId, hashedPassword) {
  await db.pool.execute(
    `UPDATE usuario
     SET contrasena_hash = ?,
         intentos_fallidos = 0,
         bloqueado_hasta = NULL,
         refresh_token = NULL,
         activo = 1
     WHERE id = ?`,
    [hashedPassword, userId],
  );
}

async function main() {
  const args = parseArgs(process.argv.slice(2));

  if (args.help || args.h) {
    printUsage();
    return;
  }

  const email = args.email || env.superUsuario.email;
  const newPassword = args.password;

  if (!email) {
    throw new Error('Debe indicar --email o configurar SUPERUSUARIO_EMAIL en .env');
  }

  if (!newPassword || String(newPassword).length < 8) {
    throw new Error('Debe indicar --password con al menos 8 caracteres');
  }

  const user = await findUserByEmail(email);
  if (!user) {
    throw new Error(`No existe usuario con email ${email}`);
  }

  const role = String(user.rol || '').trim().toUpperCase();
  if (role !== 'SUPERUSUARIO') {
    throw new Error(`El usuario ${email} no tiene rol SUPERUSUARIO. Rol actual: ${user.rol}`);
  }

  const hashed = await bcrypt.hash(String(newPassword), 12);
  await updatePassword(user.id, hashed);

  console.log('Clave de SUPERUSUARIO actualizada correctamente.');
  console.log(`Usuario: ${email}`);
}

main()
  .catch((error) => {
    console.error(`[RESET_SUPERUSUARIO] ${error.message}`);
    process.exitCode = 1;
  })
  .finally(async () => {
    try {
      await db.closePool();
    } catch (_e) {
      // noop
    }
  });
