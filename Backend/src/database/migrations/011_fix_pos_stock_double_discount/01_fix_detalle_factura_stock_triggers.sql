USE systemfacturacion_db;

DROP TRIGGER IF EXISTS `trg_detalle_bi`;
DROP TRIGGER IF EXISTS `trg_detalle_ad`;

DELIMITER $$

CREATE TRIGGER `trg_detalle_bi`
BEFORE INSERT ON `detalle_factura`
FOR EACH ROW
BEGIN
  IF NEW.precio_unitario IS NULL OR NEW.precio_unitario = 0 THEN
    SET NEW.precio_unitario = (
      SELECT precio_venta
      FROM producto
      WHERE id = NEW.producto_id
      LIMIT 1
    );
  END IF;

  IF NEW.impuesto_porcentaje IS NULL THEN
    SET NEW.impuesto_porcentaje = (
      SELECT COALESCE(i.porcentaje, 0)
      FROM producto p
      LEFT JOIN impuesto i ON i.id = p.impuesto_id
      WHERE p.id = NEW.producto_id
      LIMIT 1
    );
  END IF;

  SET NEW.total_linea = ROUND(NEW.cantidad * NEW.precio_unitario * (1 + (COALESCE(NEW.impuesto_porcentaje, 0) / 100)), 2);

  IF COALESCE(@skip_detalle_factura_stock, 0) = 0 THEN
    CALL sp_ajustar_stock(
      NEW.producto_id,
      NEW.almacen_id,
      -NEW.cantidad,
      'SALIDA',
      'VENTA',
      NULL,
      'Factura automatica'
    );
  END IF;
END$$

CREATE TRIGGER `trg_detalle_ad`
AFTER DELETE ON `detalle_factura`
FOR EACH ROW
BEGIN
  IF COALESCE(@skip_detalle_factura_stock, 0) = 0 THEN
    CALL sp_ajustar_stock(
      OLD.producto_id,
      OLD.almacen_id,
      OLD.cantidad,
      'ENTRADA',
      'REVERSION',
      NULL,
      'Eliminacion de item de factura'
    );
  END IF;

  CALL sp_recalcular_totales(OLD.factura_id);
END$$

DELIMITER ;
