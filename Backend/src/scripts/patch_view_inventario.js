const db = require('../../config/database');

(async () => {
  try {
    await db.pool.execute('DROP VIEW IF EXISTS vw_stock_actual');
    console.log('  DROP vw_stock_actual: OK');

    await db.pool.execute(`
      CREATE VIEW vw_stock_actual AS
      SELECT
        ps.producto_id,
        p.nombre AS producto_nombre,
        ps.almacen_id,
        a.nombre AS almacen_nombre,
        ps.cantidad AS stock_actual,
        ps.producto_stock_minimo,
        p.precio_compra,
        p.precio_venta,
        p.stock_minimo,
        (ps.cantidad * p.precio_compra) AS valor_inventario
      FROM producto_stock ps
      JOIN producto p ON ps.producto_id = p.id
      JOIN almacen a ON ps.almacen_id = a.id
      WHERE p.activo = TRUE
    `);
    console.log('  CREATE vw_stock_actual: OK (usando precio_compra)');

    const [via_view] = await db.pool.execute(
      'SELECT COALESCE(SUM(valor_inventario), 0) AS total FROM vw_stock_actual'
    );
    const [via_direct] = await db.pool.execute(
      'SELECT COALESCE(SUM(ps.cantidad * p.precio_compra), 0) AS total FROM producto_stock ps JOIN producto p ON p.id = ps.producto_id WHERE p.activo = 1'
    );

    console.log('');
    console.log('=== VERIFICACION DE CONSISTENCIA ===');
    console.log('Inventario vw_stock_actual:  ', via_view[0].total);
    console.log('Inventario formula directa:  ', via_direct[0].total);
    const match = Number(via_view[0].total) === Number(via_direct[0].total);
    console.log('Son identicos:', match ? 'SI ✓' : 'NO ✗');

  } catch (err) {
    console.error('ERROR:', err.message);
  } finally {
    process.exit(0);
  }
})();
