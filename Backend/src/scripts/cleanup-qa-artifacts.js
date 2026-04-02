const db = require("../config/database");

const QA_PATTERNS = Object.freeze({
  roleCode: "^QA_ROLE_",
  userEmail: "^qa\\.(reg|user)\\.",
  clientName: "^Cliente QA ",
  clientEmail: "^cliente\\.qa\\.",
  clientDocument: "^DOCQA",
  productName: "^Producto QA ",
  warehouseName: "^Almacen QA ",
  taxName: "^IVA QA ",
  auditText: "QA_ROLE_|Cliente QA |Producto QA |Almacen QA |IVA QA |DOCQA|cliente\\.qa\\.|qa\\.(reg|user)\\.",
});

function collectIds(rows = []) {
  return rows.map((row) => Number(row.id)).filter(Boolean);
}

async function deleteByIds(connection, table, column, ids) {
  if (!ids.length) return;
  const placeholders = ids.map(() => "?").join(", ");
  await connection.query(`DELETE FROM ${table} WHERE ${column} IN (${placeholders})`, ids);
}

async function cleanupQaArtifacts() {
  const connection = await db.pool.getConnection();

  try {
    await connection.beginTransaction();

    const [qaUsers] = await connection.query(
      "SELECT id FROM usuario WHERE email REGEXP ?",
      [QA_PATTERNS.userEmail],
    );
    const userIds = collectIds(qaUsers);
    await deleteByIds(connection, "usuario_rol", "usuario_id", userIds);
    await deleteByIds(connection, "usuario", "id", userIds);

    const [qaRoles] = await connection.query(
      "SELECT id FROM rol WHERE codigo REGEXP ? OR nombre = 'Rol QA Seguridad'",
      [QA_PATTERNS.roleCode],
    );
    const roleIds = collectIds(qaRoles);
    await deleteByIds(connection, "rol_permiso", "rol_id", roleIds);
    await deleteByIds(connection, "usuario_rol", "rol_id", roleIds);
    await deleteByIds(connection, "rol", "id", roleIds);

    const [qaProducts] = await connection.query(
      "SELECT id FROM producto WHERE nombre REGEXP ?",
      [QA_PATTERNS.productName],
    );
    const productIds = collectIds(qaProducts);

    if (productIds.length) {
      await deleteByIds(connection, "producto_stock", "producto_id", productIds);
      await deleteByIds(connection, "movimiento_inventario", "producto_id", productIds);
      await deleteByIds(connection, "detalle_factura", "producto_id", productIds);
      await deleteByIds(connection, "detalle_nota_credito", "producto_id", productIds);
      await deleteByIds(connection, "producto", "id", productIds);
    }

    const [qaTaxes] = await connection.query(
      "SELECT id FROM impuesto WHERE nombre REGEXP ?",
      [QA_PATTERNS.taxName],
    );
    const taxIds = collectIds(qaTaxes);
    await deleteByIds(connection, "impuesto", "id", taxIds);

    const [qaWarehouses] = await connection.query(
      "SELECT id FROM almacen WHERE nombre REGEXP ?",
      [QA_PATTERNS.warehouseName],
    );
    const warehouseIds = collectIds(qaWarehouses);

    if (warehouseIds.length) {
      await deleteByIds(connection, "producto_stock", "almacen_id", warehouseIds);
      await deleteByIds(connection, "movimiento_inventario", "almacen_id", warehouseIds);
      await connection.query(
        `UPDATE usuario SET almacen_id = NULL WHERE almacen_id IN (${warehouseIds.map(() => "?").join(", ")})`,
        warehouseIds,
      );
      await deleteByIds(connection, "almacen", "id", warehouseIds);
    }

    const [qaClients] = await connection.query(
      "SELECT id FROM cliente WHERE nombre REGEXP ? OR email REGEXP ? OR numero_documento REGEXP ?",
      [QA_PATTERNS.clientName, QA_PATTERNS.clientEmail, QA_PATTERNS.clientDocument],
    );
    const clientIds = collectIds(qaClients);

    if (clientIds.length) {
      const [qaInvoices] = await connection.query(
        `SELECT id FROM factura WHERE cliente_id IN (${clientIds.map(() => "?").join(", ")})`,
        clientIds,
      );
      const invoiceIds = collectIds(qaInvoices);

      if (invoiceIds.length) {
        const [qaNotes] = await connection.query(
          `SELECT id FROM nota_credito WHERE factura_id IN (${invoiceIds.map(() => "?").join(", ")})`,
          invoiceIds,
        );
        const noteIds = collectIds(qaNotes);

        await deleteByIds(connection, "detalle_nota_credito", "nota_credito_id", noteIds);
        await deleteByIds(connection, "cliente_saldo_favor", "nota_credito_id", noteIds);
        await deleteByIds(connection, "nota_credito", "id", noteIds);

        await deleteByIds(connection, "pago", "factura_id", invoiceIds);
        await deleteByIds(connection, "detalle_factura", "factura_id", invoiceIds);
        await deleteByIds(connection, "cliente_saldo_favor", "factura_id", invoiceIds);
        await deleteByIds(connection, "factura", "id", invoiceIds);
      }

      await deleteByIds(connection, "cliente_saldo_favor", "cliente_id", clientIds);
      await deleteByIds(connection, "cliente", "id", clientIds);
    }

    await connection.query(
      `DELETE FROM reporte_historico
       WHERE descripcion REGEXP ?
          OR tipo_reporte REGEXP ?
          OR entidad REGEXP ?
          OR contenido_json REGEXP ?`,
      [QA_PATTERNS.auditText, QA_PATTERNS.auditText, QA_PATTERNS.auditText, QA_PATTERNS.auditText],
    );

    await connection.commit();
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

module.exports = {
  cleanupQaArtifacts,
};

if (require.main === module) {
  cleanupQaArtifacts()
    .then(async () => {
      console.log("Artefactos QA eliminados correctamente.");
      await db.closePool();
    })
    .catch(async (error) => {
      console.error("[CLEANUP_QA] Error:", error.message);
      try {
        await db.closePool();
      } catch (_error) {}
      process.exit(1);
    });
}
