const mysql = require("mysql2/promise");
const env = require("../config/environment");

async function resetDB() {
  const connection = await mysql.createConnection({
    host: env.db.host,
    user: env.db.user,
    password: env.db.password,
    port: env.db.port
  });
  await connection.query(`DROP DATABASE IF EXISTS ${env.db.name}`);
  await connection.query(`CREATE DATABASE ${env.db.name} CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
  console.log("Database reset!");
  await connection.end();
}
resetDB().catch(console.error);
