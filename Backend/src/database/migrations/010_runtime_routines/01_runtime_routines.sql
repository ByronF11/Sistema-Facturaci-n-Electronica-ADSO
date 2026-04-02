-- ------------------------------------------------------------
-- MODULO 10: RUNTIME ROUTINES
-- Reinstala procedimientos y triggers operativos del sistema.
-- Se conserva como parche incremental mientras el baseline canónico
-- se absorbe en una futura versión consolidada.
-- ------------------------------------------------------------

ALTER TABLE detalle_factura
  MODIFY total_linea DECIMAL(16,2) NOT NULL DEFAULT 0.00;

DROP TRIGGER IF EXISTS `trg_detalle_ad`;
DROP TRIGGER IF EXISTS `trg_detalle_ai`;
DROP TRIGGER IF EXISTS `trg_detalle_bi`;
DROP TRIGGER IF EXISTS `trg_auditoria_precios`;
DROP TRIGGER IF EXISTS `trg_usuario_block`;

DELIMITER $$

DROP PROCEDURE IF EXISTS `sp_cierre_caja_seguro`$$
DROP PROCEDURE IF EXISTS `sp_trasladar_stock`$$
DROP PROCEDURE IF EXISTS `sp_anular_factura`$$
DROP PROCEDURE IF EXISTS `sp_crear_factura`$$
DROP PROCEDURE IF EXISTS `sp_recalcular_totales`$$
DROP PROCEDURE IF EXISTS `sp_ajustar_stock`$$

CREATE PROCEDURE `sp_ajustar_stock`(
  IN p_producto_id INT,
  IN p_almacen_id INT,
  IN p_delta DECIMAL(18,2),
  IN p_tipo VARCHAR(20),
  IN p_tipo_mov VARCHAR(50),
  IN p_usuario_id INT,
  IN p_motivo VARCHAR(255)
)
BEGIN
  DECLARE v_stock_ant DECIMAL(18,2) DEFAULT 0;
  DECLARE v_stock_nuevo DECIMAL(18,2) DEFAULT 0;

  INSERT INTO producto_stock (producto_id, almacen_id, cantidad, stock_minimo, stock_maximo)
  VALUES (p_producto_id, p_almacen_id, 0, 0, NULL)
  ON DUPLICATE KEY UPDATE producto_id = producto_id;

  SELECT cantidad
    INTO v_stock_ant
  FROM producto_stock
  WHERE producto_id = p_producto_id AND almacen_id = p_almacen_id
  FOR UPDATE;

  SET v_stock_nuevo = v_stock_ant + p_delta;

  IF v_stock_nuevo < 0 THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'ERROR: Existencia insuficiente para esta operacion.';
  END IF;

  UPDATE producto_stock
  SET cantidad = v_stock_nuevo
  WHERE producto_id = p_producto_id AND almacen_id = p_almacen_id;

  UPDATE producto p
  SET
    p.stock_actual = (
      SELECT COALESCE(SUM(ps.cantidad), 0)
      FROM producto_stock ps
      WHERE ps.producto_id = p.id
    ),
    p.stock_minimo = (
      SELECT COALESCE(MAX(ps.stock_minimo), 0)
      FROM producto_stock ps
      WHERE ps.producto_id = p.id
    )
  WHERE p.id = p_producto_id;

  INSERT INTO movimiento_inventario (
    producto_id, almacen_id, usuario_id, tipo, tipo_movimiento,
    cantidad, stock_anterior, stock_nuevo, motivo, referencia
  )
  VALUES (
    p_producto_id,
    p_almacen_id,
    p_usuario_id,
    p_tipo,
    p_tipo_mov,
    ABS(p_delta),
    v_stock_ant,
    v_stock_nuevo,
    p_motivo,
    NULL
  );
END$$

CREATE PROCEDURE `sp_recalcular_totales`(IN p_factura_id INT)
BEGIN
  DECLARE v_subtotal DECIMAL(16,2) DEFAULT 0;
  DECLARE v_impuesto DECIMAL(16,2) DEFAULT 0;
  DECLARE v_total DECIMAL(16,2) DEFAULT 0;

  SELECT
    COALESCE(SUM(cantidad * precio_unitario), 0),
    COALESCE(SUM(cantidad * precio_unitario * (impuesto_porcentaje / 100)), 0),
    COALESCE(SUM(total_linea), 0)
  INTO v_subtotal, v_impuesto, v_total
  FROM detalle_factura
  WHERE factura_id = p_factura_id;

  UPDATE factura
  SET subtotal = ROUND(v_subtotal, 2),
      impuesto_total = ROUND(v_impuesto, 2),
      total = ROUND(v_total, 2)
  WHERE id = p_factura_id;
END$$

CREATE PROCEDURE `sp_crear_factura`(
  IN p_cliente_id INT,
  IN p_usuario_id INT,
  IN p_motivo VARCHAR(255),
  IN p_detalles JSON
)
BEGIN
  DECLARE v_fac_id INT;
  DECLARE v_i INT DEFAULT 0;
  DECLARE v_count INT DEFAULT 0;
  DECLARE v_p_id INT;
  DECLARE v_a_id INT;
  DECLARE v_q DECIMAL(18,2);
  DECLARE v_p DECIMAL(14,2);
  DECLARE v_imp DECIMAL(5,2);

  SET v_count = JSON_LENGTH(p_detalles);

  IF v_count IS NULL OR v_count = 0 THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'ERROR: No hay detalles en la factura.';
  END IF;

  INSERT INTO factura (numero, cliente_id, usuario_id, estado, es_pos)
  VALUES (CONCAT('TMP-SP-', UNIX_TIMESTAMP()), p_cliente_id, p_usuario_id, 'BORRADOR', 0);

  SET v_fac_id = LAST_INSERT_ID();

  WHILE v_i < v_count DO
    SET v_p_id = CAST(JSON_UNQUOTE(JSON_EXTRACT(p_detalles, CONCAT('$[', v_i, '].producto_id'))) AS UNSIGNED);
    SET v_a_id = CAST(JSON_UNQUOTE(JSON_EXTRACT(p_detalles, CONCAT('$[', v_i, '].almacen_id'))) AS UNSIGNED);
    SET v_q = CAST(JSON_UNQUOTE(JSON_EXTRACT(p_detalles, CONCAT('$[', v_i, '].cantidad'))) AS DECIMAL(18,2));
    SET v_p = CAST(JSON_UNQUOTE(JSON_EXTRACT(p_detalles, CONCAT('$[', v_i, '].precio_unitario'))) AS DECIMAL(14,2));
    SET v_imp = CAST(JSON_UNQUOTE(JSON_EXTRACT(p_detalles, CONCAT('$[', v_i, '].impuesto_porcentaje'))) AS DECIMAL(5,2));

    IF v_a_id IS NULL OR v_a_id = 0 THEN
      SET v_a_id = 1;
    END IF;

    IF v_p IS NULL OR v_p = 0 THEN
      SELECT precio_venta INTO v_p
      FROM producto
      WHERE id = v_p_id;
    END IF;

    IF v_imp IS NULL THEN
      SELECT COALESCE(i.porcentaje, 0) INTO v_imp
      FROM producto p
      LEFT JOIN impuesto i ON i.id = p.impuesto_id
      WHERE p.id = v_p_id;
    END IF;

    INSERT INTO detalle_factura (
      factura_id, producto_id, almacen_id, cantidad, precio_unitario, impuesto_porcentaje, total_linea
    )
    VALUES (
      v_fac_id,
      v_p_id,
      v_a_id,
      v_q,
      v_p,
      COALESCE(v_imp, 0),
      ROUND(v_q * v_p * (1 + (COALESCE(v_imp, 0) / 100)), 2)
    );

    SET v_i = v_i + 1;
  END WHILE;

  CALL sp_recalcular_totales(v_fac_id);
  UPDATE factura SET estado = 'CONFIRMADA' WHERE id = v_fac_id;

  SELECT v_fac_id AS factura_id;
END$$

CREATE PROCEDURE `sp_anular_factura`(
  IN p_factura_id INT,
  IN p_usuario_id INT,
  IN p_motivo VARCHAR(255)
)
BEGIN
  DECLARE v_estado VARCHAR(20);
  DECLARE done INT DEFAULT 0;
  DECLARE v_producto_id INT;
  DECLARE v_almacen_id INT;
  DECLARE v_cantidad DECIMAL(18,2);

  DECLARE cur CURSOR FOR
    SELECT producto_id, almacen_id, cantidad
    FROM detalle_factura
    WHERE factura_id = p_factura_id;

  DECLARE CONTINUE HANDLER FOR NOT FOUND SET done = 1;

  SELECT estado
    INTO v_estado
  FROM factura
  WHERE id = p_factura_id
  FOR UPDATE;

  IF v_estado IS NULL THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'ERROR: La factura no existe.';
  END IF;

  IF v_estado = 'ANULADA' THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'ERROR: La factura ya fue anulada previamente.';
  END IF;

  OPEN cur;

  loop_items: LOOP
    FETCH cur INTO v_producto_id, v_almacen_id, v_cantidad;
    IF done = 1 THEN
      LEAVE loop_items;
    END IF;

    CALL sp_ajustar_stock(
      v_producto_id,
      v_almacen_id,
      v_cantidad,
      'ENTRADA',
      'ANULACION',
      p_usuario_id,
      CONCAT('Anulacion de factura ', p_factura_id)
    );
  END LOOP;

  CLOSE cur;

  DELETE FROM pago WHERE factura_id = p_factura_id;

  UPDATE factura
  SET estado = 'ANULADA'
  WHERE id = p_factura_id;

  INSERT INTO reporte_historico (tipo_reporte, descripcion, usuario_id, contenido_json)
  VALUES (
    'VENTAS',
    CONCAT('Anulacion de factura ', p_factura_id),
    p_usuario_id,
    JSON_OBJECT('factura', p_factura_id, 'motivo', p_motivo)
  );

  SELECT p_factura_id AS factura_id, 'ANULADA' AS estado;
END$$

CREATE PROCEDURE `sp_trasladar_stock`(
  IN p_producto_id INT,
  IN p_almacen_origen_id INT,
  IN p_almacen_destino_id INT,
  IN p_cantidad DECIMAL(18,2),
  IN p_usuario_id INT,
  IN p_referencia VARCHAR(255)
)
BEGIN
  CALL sp_ajustar_stock(
    p_producto_id,
    p_almacen_origen_id,
    -p_cantidad,
    'SALIDA',
    'TRASLADO',
    p_usuario_id,
    CONCAT('Traslado salida: ', COALESCE(p_referencia, 'SIN_REFERENCIA'))
  );

  CALL sp_ajustar_stock(
    p_producto_id,
    p_almacen_destino_id,
    p_cantidad,
    'ENTRADA',
    'TRASLADO',
    p_usuario_id,
    CONCAT('Traslado entrada: ', COALESCE(p_referencia, 'SIN_REFERENCIA'))
  );

  SELECT p_producto_id AS producto_id,
         p_almacen_origen_id AS almacen_origen_id,
         p_almacen_destino_id AS almacen_destino_id,
         p_cantidad AS cantidad;
END$$

CREATE PROCEDURE `sp_cierre_caja_seguro`(
  IN p_sesion_id INT,
  IN p_monto_declarado DECIMAL(16,2),
  IN p_usuario_id INT
)
BEGIN
  DECLARE v_estado VARCHAR(20);
  DECLARE v_apertura DECIMAL(16,2) DEFAULT 0;
  DECLARE v_efectivo DECIMAL(16,2) DEFAULT 0;

  SELECT estado, monto_apertura
    INTO v_estado, v_apertura
  FROM sesion_caja
  WHERE id = p_sesion_id
  FOR UPDATE;

  IF v_estado IS NULL THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'ERROR: La sesion de caja no existe.';
  END IF;

  IF v_estado = 'CERRADA' THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'ERROR: La caja ya esta cerrada.';
  END IF;

  SELECT COALESCE(SUM(p.monto), 0)
    INTO v_efectivo
  FROM pago p
  JOIN factura f ON f.id = p.factura_id
  WHERE f.sesion_caja_id = p_sesion_id
    AND p.estado = 'ACTIVO'
    AND p.metodo_pago = 'EFECTIVO';

  UPDATE sesion_caja
  SET estado = 'CERRADA',
      monto_ventas_esperado = ROUND(v_efectivo, 2),
      monto_cierre = ROUND(p_monto_declarado, 2),
      fecha_cierre = NOW(),
      notas = CONCAT('Cierre seguro. Esperado: ', ROUND(v_apertura + v_efectivo, 2), ' | Declarado: ', ROUND(p_monto_declarado, 2))
  WHERE id = p_sesion_id;

  INSERT INTO reporte_historico (tipo_reporte, descripcion, usuario_id, contenido_json)
  VALUES (
    'CAJA',
    CONCAT('Cierre de caja #', p_sesion_id),
    p_usuario_id,
    JSON_OBJECT(
      'sesion_id', p_sesion_id,
      'monto_apertura', v_apertura,
      'efectivo_recibido', v_efectivo,
      'total_esperado_en_caja', ROUND(v_apertura + v_efectivo, 2),
      'monto_declarado', ROUND(p_monto_declarado, 2)
    )
  );
END$$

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

CREATE TRIGGER `trg_detalle_ai`
AFTER INSERT ON `detalle_factura`
FOR EACH ROW
BEGIN
  CALL sp_recalcular_totales(NEW.factura_id);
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

CREATE TRIGGER `trg_auditoria_precios`
AFTER UPDATE ON `producto`
FOR EACH ROW
BEGIN
  IF OLD.precio_venta <> NEW.precio_venta THEN
    INSERT INTO reporte_historico (tipo_reporte, descripcion, usuario_id, contenido_json)
    VALUES (
      'PRECIOS',
      CONCAT('Actualizacion precio: ', NEW.nombre),
      NEW.usuario_id,
      JSON_OBJECT('antes', OLD.precio_venta, 'ahora', NEW.precio_venta)
    );
  END IF;
END$$

CREATE TRIGGER `trg_usuario_block`
AFTER UPDATE ON `usuario`
FOR EACH ROW
BEGIN
  IF OLD.bloqueado_hasta IS NULL AND NEW.bloqueado_hasta IS NOT NULL THEN
    INSERT INTO reporte_historico (tipo_reporte, descripcion, contenido_json)
    VALUES (
      'SEGURIDAD',
      CONCAT('Usuario bloqueado: ', NEW.email),
      JSON_OBJECT('hasta', NEW.bloqueado_hasta)
    );
  END IF;
END$$

DELIMITER ;
