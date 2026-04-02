/*============================================================
BASELINE CANÓNICO v5 — SISTEMA DE FACTURACIÓN ELECTRÓNICA
============================================================
Este archivo consolida el estado vigente del esquema relacional,
las vistas operativas/analíticas, los procedimientos almacenados,
los triggers de negocio y las vistas legibles para consulta humana.
Generado automáticamente desde la base real para mantener
consistencia técnica, trazabilidad y reutilización profesional.
============================================================*/

CREATE DATABASE IF NOT EXISTS systemfacturacion_db
CHARACTER SET utf8mb4
COLLATE utf8mb4_unicode_ci;

USE systemfacturacion_db;

SET FOREIGN_KEY_CHECKS = 0;

-- Limpieza controlada de vistas legibles y analíticas
DROP VIEW IF EXISTS `vw_roles_permisos_humanos`;
DROP VIEW IF EXISTS `vw_usuario_roles_humanos`;
DROP VIEW IF EXISTS `vw_notas_credito_humanas`;
DROP VIEW IF EXISTS `vw_pagos_humanos`;
DROP VIEW IF EXISTS `vw_detalle_factura_humana`;
DROP VIEW IF EXISTS `vw_facturas_humanas`;
DROP VIEW IF EXISTS `vw_auditoria_critica`;
DROP VIEW IF EXISTS `vw_analitica_clientes_vip`;
DROP VIEW IF EXISTS `vw_kpi_finanzas_mensuales`;
DROP VIEW IF EXISTS `vw_corte_caja_tiempo_real`;
DROP VIEW IF EXISTS `vw_users_summary`;
DROP VIEW IF EXISTS `vw_productos_agotandose`;
DROP VIEW IF EXISTS `vw_clients_summary`;
DROP VIEW IF EXISTS `vw_top_products`;
DROP VIEW IF EXISTS `vw_inventory_movements`;
DROP VIEW IF EXISTS `vw_products_stock`;
DROP VIEW IF EXISTS `vw_sales_details`;
DROP VIEW IF EXISTS `vw_sales_summary`;

-- Limpieza controlada de triggers de negocio
DROP TRIGGER IF EXISTS `trg_det_bi_basal`;
DROP TRIGGER IF EXISTS `trg_det_ai_basal`;
DROP TRIGGER IF EXISTS `trg_usuario_block`;
DROP TRIGGER IF EXISTS `trg_auditoria_precios`;
DROP TRIGGER IF EXISTS `trg_detalle_ad`;
DROP TRIGGER IF EXISTS `trg_detalle_ai`;
DROP TRIGGER IF EXISTS `trg_detalle_bi`;

DELIMITER $$
DROP PROCEDURE IF EXISTS `sp_inflacion_precios_masivo`$$
DROP PROCEDURE IF EXISTS `sp_cerrar_mes`$$
DROP PROCEDURE IF EXISTS `sp_trasladar_stock`$$
DROP PROCEDURE IF EXISTS `sp_registrar_pago`$$
DROP PROCEDURE IF EXISTS `sp_generar_nota_credito`$$
DROP PROCEDURE IF EXISTS `sp_crear_nota_credito`$$
DROP PROCEDURE IF EXISTS `sp_anular_factura_completa`$$
DROP PROCEDURE IF EXISTS `sp_anular_factura`$$
DROP PROCEDURE IF EXISTS `sp_crear_factura`$$
DROP PROCEDURE IF EXISTS `sp_cierre_caja_seguro`$$
DROP PROCEDURE IF EXISTS `sp_recalcular_totales`$$
DROP PROCEDURE IF EXISTS `sp_ajustar_stock`$$
DELIMITER ;

-- Limpieza controlada de tablas físicas
DROP TABLE IF EXISTS `migrations`;
DROP TABLE IF EXISTS `reporte_historico`;
DROP TABLE IF EXISTS `kpi_mensual`;
DROP TABLE IF EXISTS `historial_cierres`;
DROP TABLE IF EXISTS `cierre_mensual`;
DROP TABLE IF EXISTS `configuracion_sistema`;
DROP TABLE IF EXISTS `configuracion`;
DROP TABLE IF EXISTS `cliente_saldo_favor`;
DROP TABLE IF EXISTS `detalle_nota_credito`;
DROP TABLE IF EXISTS `nota_credito`;
DROP TABLE IF EXISTS `pago`;
DROP TABLE IF EXISTS `detalle_factura`;
DROP TABLE IF EXISTS `factura`;
DROP TABLE IF EXISTS `movimiento_inventario`;
DROP TABLE IF EXISTS `producto_stock`;
DROP TABLE IF EXISTS `sesion_caja`;
DROP TABLE IF EXISTS `producto`;
DROP TABLE IF EXISTS `impuesto`;
DROP TABLE IF EXISTS `proveedor`;
DROP TABLE IF EXISTS `cliente`;
DROP TABLE IF EXISTS `rol_permiso`;
DROP TABLE IF EXISTS `usuario_rol`;
DROP TABLE IF EXISTS `permiso`;
DROP TABLE IF EXISTS `rol`;
DROP TABLE IF EXISTS `usuario`;
DROP TABLE IF EXISTS `almacen`;


-- ------------------------------------------------------------
-- TABLA: ALMACEN
-- Catálogo de almacenes físicos y puntos de operación.
-- ------------------------------------------------------------
CREATE TABLE `almacen` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `usuario_id` int unsigned DEFAULT NULL,
  `codigo` varchar(30) NOT NULL,
  `nombre` varchar(100) NOT NULL,
  `ubicacion` varchar(150) DEFAULT NULL,
  `direccion` varchar(200) DEFAULT NULL,
  `ciudad` varchar(100) DEFAULT NULL,
  `encargado` varchar(100) DEFAULT NULL,
  `telefono_contacto` varchar(20) DEFAULT NULL,
  `personal` json DEFAULT NULL,
  `id_usuario_encargado` int unsigned DEFAULT NULL,
  `activo` tinyint NOT NULL DEFAULT '1',
  `creado_en` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `actualizado_en` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `codigo` (`codigo`),
  KEY `fk_almacen_user` (`usuario_id`),
  CONSTRAINT `fk_almacen_user` FOREIGN KEY (`usuario_id`) REFERENCES `usuario` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB AUTO_INCREMENT=20 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ------------------------------------------------------------
-- TABLA: USUARIO
-- Usuarios del sistema con credenciales, sesión y rol principal histórico.
-- ------------------------------------------------------------
CREATE TABLE `usuario` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `nombre` varchar(80) NOT NULL,
  `email` varchar(120) NOT NULL,
  `contrasena_hash` varchar(255) NOT NULL,
  `rol` enum('superusuario','admin','vendedor','contador','auditor') NOT NULL DEFAULT 'vendedor',
  `almacen_id` int unsigned DEFAULT NULL,
  `activo` tinyint NOT NULL DEFAULT '1' COMMENT '1: Activo, 0: Inactivo',
  `intentos_fallidos` int DEFAULT '0',
  `bloqueado_hasta` datetime DEFAULT NULL,
  `refresh_token` varchar(255) DEFAULT NULL,
  `creado_en` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `actualizado_en` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_usuario_email` (`email`),
  KEY `fk_usuario_almacen_basal` (`almacen_id`),
  CONSTRAINT `fk_usuario_almacen_basal` FOREIGN KEY (`almacen_id`) REFERENCES `almacen` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB AUTO_INCREMENT=41 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ------------------------------------------------------------
-- TABLA: ROL
-- Catálogo formal de roles administrables.
-- ------------------------------------------------------------
CREATE TABLE `rol` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `codigo` varchar(80) COLLATE utf8mb4_unicode_ci NOT NULL,
  `nombre` varchar(120) COLLATE utf8mb4_unicode_ci NOT NULL,
  `descripcion` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `activo` tinyint(1) NOT NULL DEFAULT '1',
  `protegido` tinyint(1) NOT NULL DEFAULT '0',
  `creado_en` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `actualizado_en` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `codigo` (`codigo`),
  KEY `idx_rol_codigo` (`codigo`)
) ENGINE=InnoDB AUTO_INCREMENT=62 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ------------------------------------------------------------
-- TABLA: PERMISO
-- Catálogo formal de permisos por módulo y acción.
-- ------------------------------------------------------------
CREATE TABLE `permiso` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `codigo` varchar(120) COLLATE utf8mb4_unicode_ci NOT NULL,
  `nombre` varchar(160) COLLATE utf8mb4_unicode_ci NOT NULL,
  `descripcion` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `modulo` varchar(80) COLLATE utf8mb4_unicode_ci NOT NULL,
  `activo` tinyint(1) NOT NULL DEFAULT '1',
  `protegido` tinyint(1) NOT NULL DEFAULT '0',
  `creado_en` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `actualizado_en` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `codigo` (`codigo`),
  KEY `idx_permiso_codigo` (`codigo`),
  KEY `idx_permiso_modulo` (`modulo`)
) ENGINE=InnoDB AUTO_INCREMENT=804 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ------------------------------------------------------------
-- TABLA: USUARIO_ROL
-- Asignación de roles a usuarios con soporte de rol principal.
-- ------------------------------------------------------------
CREATE TABLE `usuario_rol` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `usuario_id` int unsigned NOT NULL,
  `rol_id` int unsigned NOT NULL,
  `es_principal` tinyint(1) NOT NULL DEFAULT '0',
  `creado_en` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `actualizado_en` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_usuario_rol` (`usuario_id`,`rol_id`),
  KEY `idx_usuario_rol_usuario` (`usuario_id`),
  KEY `idx_usuario_rol_rol` (`rol_id`),
  CONSTRAINT `fk_usuario_rol_rol` FOREIGN KEY (`rol_id`) REFERENCES `rol` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_usuario_rol_usuario` FOREIGN KEY (`usuario_id`) REFERENCES `usuario` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=19 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ------------------------------------------------------------
-- TABLA: ROL_PERMISO
-- Asignación de permisos efectivos a cada rol.
-- ------------------------------------------------------------
CREATE TABLE `rol_permiso` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `rol_id` int unsigned NOT NULL,
  `permiso_id` int unsigned NOT NULL,
  `creado_en` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `actualizado_en` timestamp NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_rol_permiso` (`rol_id`,`permiso_id`),
  KEY `idx_rol_permiso_rol` (`rol_id`),
  KEY `idx_rol_permiso_permiso` (`permiso_id`),
  CONSTRAINT `fk_rol_permiso_permiso` FOREIGN KEY (`permiso_id`) REFERENCES `permiso` (`id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_rol_permiso_rol` FOREIGN KEY (`rol_id`) REFERENCES `rol` (`id`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=1635 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ------------------------------------------------------------
-- TABLA: CLIENTE
-- Clientes del negocio con identificación, contacto y estado.
-- ------------------------------------------------------------
CREATE TABLE `cliente` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `tipo_documento` enum('NIT','CC','CE','PASAPORTE') NOT NULL DEFAULT 'CC',
  `numero_documento` varchar(20) NOT NULL,
  `dv` int DEFAULT NULL,
  `nombre` varchar(80) NOT NULL,
  `email` varchar(120) NOT NULL,
  `telefono` varchar(20) DEFAULT NULL,
  `direccion` varchar(150) DEFAULT NULL,
  `ciudad` varchar(100) DEFAULT NULL,
  `activo` tinyint DEFAULT '1',
  `creado_en` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `actualizado_en` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_cliente_email` (`email`),
  UNIQUE KEY `uk_cliente_documento` (`tipo_documento`,`numero_documento`),
  KEY `idx_cliente_doc_basal` (`numero_documento`),
  KEY `idx_cliente_num` (`numero_documento`)
) ENGINE=InnoDB AUTO_INCREMENT=19 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ------------------------------------------------------------
-- TABLA: PROVEEDOR
-- Proveedores y sus datos comerciales/financieros.
-- ------------------------------------------------------------
CREATE TABLE `proveedor` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `nombre` varchar(150) COLLATE utf8mb4_unicode_ci NOT NULL,
  `tipo_documento` enum('NIT','CC','CE','PASAPORTE') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'NIT',
  `numero_documento` varchar(20) COLLATE utf8mb4_unicode_ci NOT NULL,
  `dv` int DEFAULT NULL COMMENT 'Digito de verificacion para NIT',
  `email` varchar(120) COLLATE utf8mb4_unicode_ci NOT NULL,
  `telefono` varchar(30) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `direccion` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `ciudad` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT 'Municipio, Departamento (DIVIPOLA)',
  `plazo_pago` int unsigned DEFAULT '30' COMMENT 'Dias de plazo para pago de facturas',
  `banco` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `tipo_cuenta` enum('AHORROS','CORRIENTE') COLLATE utf8mb4_unicode_ci DEFAULT 'AHORROS',
  `numero_cuenta` varchar(50) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `nombre_asesor` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `telefono_asesor` varchar(30) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `categoria` enum('INSUMOS','SERVICIOS_PUBLICOS','PAPELERIA','ASEO','MANTENIMIENTO','TECNOLOGIA','OTROS') COLLATE utf8mb4_unicode_ci DEFAULT 'INSUMOS',
  `dias_pedido` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL COMMENT 'Dias de visita (Ej: Lunes, Miercoles)',
  `activo` tinyint NOT NULL DEFAULT '1',
  `creado_en` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `actualizado_en` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_proveedor_documento` (`tipo_documento`,`numero_documento`),
  UNIQUE KEY `uk_proveedor_email` (`email`),
  KEY `idx_proveedor_nombre` (`nombre`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ------------------------------------------------------------
-- TABLA: IMPUESTO
-- Impuestos aplicables a productos y facturación.
-- ------------------------------------------------------------
CREATE TABLE `impuesto` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `nombre` varchar(80) NOT NULL,
  `porcentaje` decimal(5,2) NOT NULL,
  `activo` tinyint NOT NULL DEFAULT '1',
  `creado_en` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `actualizado_en` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=45 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ------------------------------------------------------------
-- TABLA: PRODUCTO
-- Maestro de productos comercializados.
-- ------------------------------------------------------------
CREATE TABLE `producto` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `nombre` varchar(80) NOT NULL,
  `descripcion` varchar(200) DEFAULT NULL,
  `sku` varchar(50) DEFAULT NULL,
  `categoria` varchar(100) DEFAULT NULL,
  `precio` decimal(14,2) NOT NULL DEFAULT '0.00',
  `precio_compra` decimal(14,2) DEFAULT '0.00',
  `precio_venta` decimal(14,2) NOT NULL,
  `stock_actual` decimal(18,2) NOT NULL DEFAULT '0.00',
  `stock_minimo` decimal(18,2) NOT NULL DEFAULT '0.00',
  `impuesto_id` int unsigned DEFAULT NULL,
  `usuario_id` int unsigned DEFAULT NULL,
  `activo` tinyint NOT NULL DEFAULT '1',
  `creado_en` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `actualizado_en` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_producto_nombre` (`nombre`),
  KEY `fk_prod_usuario_basal` (`usuario_id`),
  KEY `fk_prod_impuesto_basal` (`impuesto_id`),
  CONSTRAINT `fk_prod_impuesto_basal` FOREIGN KEY (`impuesto_id`) REFERENCES `impuesto` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_prod_usuario_basal` FOREIGN KEY (`usuario_id`) REFERENCES `usuario` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB AUTO_INCREMENT=30 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ------------------------------------------------------------
-- TABLA: SESION_CAJA
-- Sesiones operativas de caja para POS.
-- ------------------------------------------------------------
CREATE TABLE `sesion_caja` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `usuario_id` int unsigned NOT NULL,
  `monto_apertura` decimal(16,2) NOT NULL,
  `monto_cierre` decimal(16,2) DEFAULT NULL,
  `monto_ventas_esperado` decimal(16,2) DEFAULT '0.00',
  `estado` enum('ABIERTA','CERRADA') DEFAULT 'ABIERTA',
  `fecha_apertura` datetime DEFAULT CURRENT_TIMESTAMP,
  `fecha_cierre` datetime DEFAULT NULL,
  `notas` text,
  PRIMARY KEY (`id`),
  KEY `fk_sesion_usuario_basal` (`usuario_id`),
  CONSTRAINT `fk_sesion_usuario_basal` FOREIGN KEY (`usuario_id`) REFERENCES `usuario` (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=4 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ------------------------------------------------------------
-- TABLA: PRODUCTO_STOCK
-- Existencias por producto y almacén.
-- ------------------------------------------------------------
CREATE TABLE `producto_stock` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `producto_id` int unsigned NOT NULL,
  `almacen_id` int unsigned NOT NULL,
  `cantidad` decimal(18,2) NOT NULL DEFAULT '0.00',
  `stock_minimo` decimal(18,2) NOT NULL DEFAULT '0.00',
  `stock_maximo` decimal(18,2) DEFAULT NULL,
  `actualizado_en` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_stock_producto_almacen` (`producto_id`,`almacen_id`),
  KEY `fk_stock_almacen_basal` (`almacen_id`),
  CONSTRAINT `fk_stock_almacen_basal` FOREIGN KEY (`almacen_id`) REFERENCES `almacen` (`id`) ON DELETE RESTRICT,
  CONSTRAINT `fk_stock_producto_basal` FOREIGN KEY (`producto_id`) REFERENCES `producto` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=309 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ------------------------------------------------------------
-- TABLA: MOVIMIENTO_INVENTARIO
-- Bitácora de movimientos de inventario.
-- ------------------------------------------------------------
CREATE TABLE `movimiento_inventario` (
  `id` bigint unsigned NOT NULL AUTO_INCREMENT,
  `producto_id` int unsigned NOT NULL,
  `almacen_id` int unsigned NOT NULL,
  `usuario_id` int unsigned DEFAULT NULL,
  `tipo` enum('ENTRADA','SALIDA','AJUSTE','TRASLADO') NOT NULL,
  `tipo_movimiento` varchar(50) NOT NULL,
  `cantidad` decimal(18,2) NOT NULL,
  `stock_anterior` decimal(18,2) DEFAULT '0.00',
  `stock_nuevo` decimal(18,2) DEFAULT '0.00',
  `motivo` varchar(255) DEFAULT NULL,
  `referencia` varchar(50) DEFAULT NULL,
  `creado_en` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `fk_mov_producto_basal` (`producto_id`),
  KEY `fk_mov_almacen_basal` (`almacen_id`),
  KEY `fk_mov_usuario_basal` (`usuario_id`),
  KEY `idx_movimiento_v4` (`tipo_movimiento`),
  CONSTRAINT `fk_mov_almacen_basal` FOREIGN KEY (`almacen_id`) REFERENCES `almacen` (`id`),
  CONSTRAINT `fk_mov_producto_basal` FOREIGN KEY (`producto_id`) REFERENCES `producto` (`id`),
  CONSTRAINT `fk_mov_usuario_basal` FOREIGN KEY (`usuario_id`) REFERENCES `usuario` (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=47 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ------------------------------------------------------------
-- TABLA: FACTURA
-- Cabecera de factura electrónica y administrativa.
-- ------------------------------------------------------------
CREATE TABLE `factura` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `numero` varchar(40) NOT NULL,
  `fecha_emision` date DEFAULT (curdate()),
  `cliente_id` int unsigned NOT NULL,
  `usuario_id` int unsigned NOT NULL,
  `sesion_caja_id` int unsigned DEFAULT NULL,
  `subtotal` decimal(16,2) NOT NULL DEFAULT '0.00',
  `impuesto_total` decimal(16,2) NOT NULL DEFAULT '0.00',
  `total` decimal(16,2) NOT NULL DEFAULT '0.00',
  `estado` enum('BORRADOR','EMITIDA','PAGADA','CONFIRMADA','ANULADA') NOT NULL DEFAULT 'BORRADOR',
  `es_pos` tinyint(1) DEFAULT '0',
  `creado_en` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `tiene_nota_credito` tinyint(1) NOT NULL DEFAULT '0',
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_factura_numero` (`numero`),
  KEY `fk_factura_cliente_basal` (`cliente_id`),
  KEY `fk_factura_usuario_basal` (`usuario_id`),
  KEY `fk_factura_sesion_basal` (`sesion_caja_id`),
  KEY `idx_fact_date_basal` (`fecha_emision`),
  KEY `idx_factura_emision` (`fecha_emision`),
  KEY `idx_factura_estado` (`estado`),
  CONSTRAINT `fk_factura_cliente_basal` FOREIGN KEY (`cliente_id`) REFERENCES `cliente` (`id`),
  CONSTRAINT `fk_factura_sesion_basal` FOREIGN KEY (`sesion_caja_id`) REFERENCES `sesion_caja` (`id`),
  CONSTRAINT `fk_factura_usuario_basal` FOREIGN KEY (`usuario_id`) REFERENCES `usuario` (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=18 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ------------------------------------------------------------
-- TABLA: DETALLE_FACTURA
-- Detalle por línea de cada factura.
-- ------------------------------------------------------------
CREATE TABLE `detalle_factura` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `factura_id` int unsigned NOT NULL,
  `producto_id` int unsigned NOT NULL,
  `almacen_id` int unsigned NOT NULL,
  `cantidad` decimal(18,2) NOT NULL,
  `precio_unitario` decimal(14,2) NOT NULL,
  `impuesto_porcentaje` decimal(5,2) DEFAULT '19.00',
  `total_linea` decimal(16,2) NOT NULL,
  `creado_en` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `fk_det_factura_basal` (`factura_id`),
  KEY `fk_det_producto_basal` (`producto_id`),
  KEY `fk_det_almacen_basal` (`almacen_id`),
  CONSTRAINT `fk_det_almacen_basal` FOREIGN KEY (`almacen_id`) REFERENCES `almacen` (`id`),
  CONSTRAINT `fk_det_factura_basal` FOREIGN KEY (`factura_id`) REFERENCES `factura` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_det_producto_basal` FOREIGN KEY (`producto_id`) REFERENCES `producto` (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=12 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ------------------------------------------------------------
-- TABLA: PAGO
-- Pagos aplicados a facturas.
-- ------------------------------------------------------------
CREATE TABLE `pago` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `factura_id` int unsigned NOT NULL,
  `monto` decimal(16,2) NOT NULL,
  `metodo_pago` enum('EFECTIVO','TARJETA','TRANSFERENCIA','NEQUI','DAVIPLATA') NOT NULL DEFAULT 'EFECTIVO',
  `usuario_id` int unsigned NOT NULL,
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `estado` enum('ACTIVO','ANULADO') NOT NULL DEFAULT 'ACTIVO',
  PRIMARY KEY (`id`),
  KEY `fk_pago_factura_basal` (`factura_id`),
  KEY `fk_pago_usuario_basal` (`usuario_id`),
  CONSTRAINT `fk_pago_factura_basal` FOREIGN KEY (`factura_id`) REFERENCES `factura` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_pago_usuario_basal` FOREIGN KEY (`usuario_id`) REFERENCES `usuario` (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=4 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ------------------------------------------------------------
-- TABLA: NOTA_CREDITO
-- Cabecera de notas crédito.
-- ------------------------------------------------------------
CREATE TABLE `nota_credito` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `factura_id` int unsigned NOT NULL,
  `usuario_id` int unsigned NOT NULL,
  `motivo` varchar(255) NOT NULL,
  `monto` decimal(16,2) NOT NULL,
  `fecha` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `total` decimal(16,2) NOT NULL DEFAULT '0.00',
  `estado` enum('ACTIVA','ANULADA') NOT NULL DEFAULT 'ACTIVA',
  PRIMARY KEY (`id`),
  KEY `fk_nota_factura_basal` (`factura_id`),
  KEY `fk_nota_usuario_basal` (`usuario_id`),
  CONSTRAINT `fk_nota_factura_basal` FOREIGN KEY (`factura_id`) REFERENCES `factura` (`id`),
  CONSTRAINT `fk_nota_usuario_basal` FOREIGN KEY (`usuario_id`) REFERENCES `usuario` (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ------------------------------------------------------------
-- TABLA: DETALLE_NOTA_CREDITO
-- Detalle por línea de cada nota crédito.
-- ------------------------------------------------------------
CREATE TABLE `detalle_nota_credito` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `nota_credito_id` int unsigned NOT NULL,
  `producto_id` int unsigned NOT NULL,
  `almacen_id` int unsigned NOT NULL,
  `cantidad` decimal(18,2) NOT NULL,
  `precio_unitario` decimal(14,2) NOT NULL,
  `impuesto_porcentaje` decimal(5,2) DEFAULT '0.00',
  `total_linea` decimal(16,2) NOT NULL,
  `creado_en` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `fk_det_nc_nota_v4` (`nota_credito_id`),
  KEY `fk_det_nc_producto_v4` (`producto_id`),
  KEY `fk_det_nc_almacen_v4` (`almacen_id`),
  CONSTRAINT `fk_det_nc_almacen_v4` FOREIGN KEY (`almacen_id`) REFERENCES `almacen` (`id`),
  CONSTRAINT `fk_det_nc_nota_v4` FOREIGN KEY (`nota_credito_id`) REFERENCES `nota_credito` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_det_nc_producto_v4` FOREIGN KEY (`producto_id`) REFERENCES `producto` (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ------------------------------------------------------------
-- TABLA: CLIENTE_SALDO_FAVOR
-- Saldos a favor generados por notas crédito.
-- ------------------------------------------------------------
CREATE TABLE `cliente_saldo_favor` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `cliente_id` int unsigned NOT NULL,
  `factura_id` int unsigned NOT NULL,
  `nota_credito_id` int unsigned NOT NULL,
  `monto` decimal(16,2) NOT NULL,
  `saldo_disponible` decimal(16,2) NOT NULL,
  `estado` enum('ACTIVO','APLICADO','ANULADO') COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'ACTIVO',
  `creado_en` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `actualizado_en` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `fk_saldo_favor_cliente` (`cliente_id`),
  KEY `fk_saldo_favor_factura` (`factura_id`),
  KEY `fk_saldo_favor_nota` (`nota_credito_id`),
  CONSTRAINT `fk_saldo_favor_cliente` FOREIGN KEY (`cliente_id`) REFERENCES `cliente` (`id`),
  CONSTRAINT `fk_saldo_favor_factura` FOREIGN KEY (`factura_id`) REFERENCES `factura` (`id`),
  CONSTRAINT `fk_saldo_favor_nota` FOREIGN KEY (`nota_credito_id`) REFERENCES `nota_credito` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ------------------------------------------------------------
-- TABLA: CONFIGURACION
-- Parámetros funcionales heredados del sistema.
-- ------------------------------------------------------------
CREATE TABLE `configuracion` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `clave` varchar(60) NOT NULL,
  `valor` varchar(255) NOT NULL,
  `actualizado_en` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `clave` (`clave`)
) ENGINE=InnoDB AUTO_INCREMENT=13 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ------------------------------------------------------------
-- TABLA: CONFIGURACION_SISTEMA
-- Parámetros corporativos y de facturación visibles en frontend.
-- ------------------------------------------------------------
CREATE TABLE `configuracion_sistema` (
  `id` tinyint unsigned NOT NULL,
  `nombre_empresa` varchar(150) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'Sistema de Facturacion',
  `nit_rut` varchar(40) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT '',
  `direccion` varchar(180) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT '',
  `telefono` varchar(40) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT '',
  `email_contacto` varchar(120) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT '',
  `prefijo_factura` varchar(12) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'FAC',
  `numero_inicial` int NOT NULL DEFAULT '1',
  `resolucion_legal` text COLLATE utf8mb4_unicode_ci,
  `vigencia_resolucion` date DEFAULT NULL,
  `url_logo` longtext COLLATE utf8mb4_unicode_ci,
  `pie_factura` text COLLATE utf8mb4_unicode_ci,
  `actualizado_en` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ------------------------------------------------------------
-- TABLA: CIERRE_MENSUAL
-- Cierre financiero por periodo contable.
-- ------------------------------------------------------------
CREATE TABLE `cierre_mensual` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `anio` int NOT NULL,
  `mes` int NOT NULL,
  `total_ventas` decimal(16,2) NOT NULL DEFAULT '0.00',
  `total_costos` decimal(16,2) NOT NULL DEFAULT '0.00',
  `total_impuestos` decimal(16,2) NOT NULL DEFAULT '0.00',
  `utilidad_bruta` decimal(16,2) NOT NULL DEFAULT '0.00',
  `cerrado_por` int unsigned NOT NULL,
  `estado` enum('CERRADO','ANULADO') NOT NULL DEFAULT 'CERRADO',
  `creado_en` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_cierre_periodo` (`anio`,`mes`),
  KEY `fk_cierre_usuario_v4` (`cerrado_por`),
  CONSTRAINT `fk_cierre_usuario_v4` FOREIGN KEY (`cerrado_por`) REFERENCES `usuario` (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=2 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ------------------------------------------------------------
-- TABLA: HISTORIAL_CIERRES
-- Histórico detallado y trazable de cierres mensuales.
-- ------------------------------------------------------------
CREATE TABLE `historial_cierres` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `cierre_mensual_id` int unsigned NOT NULL,
  `anio` smallint NOT NULL,
  `mes` tinyint NOT NULL,
  `periodo_desde` date NOT NULL,
  `periodo_hasta` date NOT NULL,
  `ingresos_reales` decimal(16,2) NOT NULL DEFAULT '0.00',
  `ventas_totales` decimal(16,2) NOT NULL DEFAULT '0.00',
  `total_facturado` decimal(16,2) NOT NULL DEFAULT '0.00',
  `total_notas_credito` decimal(16,2) NOT NULL DEFAULT '0.00',
  `impuestos_recaudados` decimal(16,2) NOT NULL DEFAULT '0.00',
  `impuestos_detalle` json DEFAULT NULL,
  `pendientes_borrador` int NOT NULL DEFAULT '0',
  `pendientes_pendiente` int NOT NULL DEFAULT '0',
  `total_facturas` int NOT NULL DEFAULT '0',
  `cerrado_por` int unsigned NOT NULL,
  `creado_en` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_historial_cierre_mensual` (`cierre_mensual_id`),
  KEY `idx_historial_periodo` (`anio`,`mes`),
  KEY `fk_historial_cierres_usuario` (`cerrado_por`),
  CONSTRAINT `fk_historial_cierres_cierre` FOREIGN KEY (`cierre_mensual_id`) REFERENCES `cierre_mensual` (`id`),
  CONSTRAINT `fk_historial_cierres_usuario` FOREIGN KEY (`cerrado_por`) REFERENCES `usuario` (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=2 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ------------------------------------------------------------
-- TABLA: KPI_MENSUAL
-- KPIs agregados por periodo.
-- ------------------------------------------------------------
CREATE TABLE `kpi_mensual` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `anio` int NOT NULL,
  `mes` int NOT NULL,
  `total_facturas` int NOT NULL DEFAULT '0',
  `ingresos_brutos` decimal(16,2) NOT NULL DEFAULT '0.00',
  `impuestos_recaudados` decimal(16,2) NOT NULL DEFAULT '0.00',
  `ingresos_netos` decimal(16,2) NOT NULL DEFAULT '0.00',
  `utilidad_real` decimal(16,2) NOT NULL DEFAULT '0.00',
  `creado_en` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_kpi_periodo` (`anio`,`mes`)
) ENGINE=InnoDB AUTO_INCREMENT=2 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ------------------------------------------------------------
-- TABLA: REPORTE_HISTORICO
-- Auditoría técnica y funcional del sistema.
-- ------------------------------------------------------------
CREATE TABLE `reporte_historico` (
  `id` int unsigned NOT NULL AUTO_INCREMENT,
  `accion` varchar(120) DEFAULT NULL,
  `entidad` varchar(120) DEFAULT NULL,
  `entidad_id` int unsigned DEFAULT NULL,
  `tipo_reporte` varchar(80) NOT NULL,
  `descripcion` text,
  `usuario_id` int unsigned DEFAULT NULL,
  `fecha_generado` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
  `contenido_json` json DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `fk_rep_usuario_basal` (`usuario_id`),
  CONSTRAINT `fk_rep_usuario_basal` FOREIGN KEY (`usuario_id`) REFERENCES `usuario` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB AUTO_INCREMENT=13 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- ------------------------------------------------------------
-- TABLA: MIGRATIONS
-- Control interno del runner de migraciones.
-- ------------------------------------------------------------
CREATE TABLE `migrations` (
  `id` int NOT NULL AUTO_INCREMENT,
  `name` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `executed_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `name` (`name`)
) ENGINE=InnoDB AUTO_INCREMENT=13 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Reactivación temporal para construir vistas sobre tablas definitivas
SET FOREIGN_KEY_CHECKS = 1;

-- ------------------------------------------------------------
-- VIEW: VW_SALES_SUMMARY
-- Vista de apoyo operativo, analítico o administrativo.
-- ------------------------------------------------------------
CREATE VIEW `vw_sales_summary` AS select `f`.`id` AS `factura_id`,`c`.`id` AS `cliente_id`,`c`.`nombre` AS `cliente_nombre`,`c`.`numero_documento` AS `cliente_documento`,`u`.`id` AS `vendedor_id`,`u`.`nombre` AS `vendedor_nombre`,`f`.`estado` AS `estado`,`f`.`subtotal` AS `subtotal`,`f`.`impuesto_total` AS `impuestos`,`f`.`total` AS `total`,coalesce(`pg`.`total_pagado`,0.00) AS `total_pagado`,((`f`.`total` - coalesce(`pg`.`total_pagado`,0.00)) - coalesce(`nc`.`total_notas`,0.00)) AS `saldo_pendiente`,coalesce(`nc`.`total_notas`,0.00) AS `total_notas_credito`,`f`.`creado_en` AS `fecha_venta`,`f`.`updated_at` AS `updated_at` from ((((`factura` `f` join `cliente` `c` on((`f`.`cliente_id` = `c`.`id`))) join `usuario` `u` on((`f`.`usuario_id` = `u`.`id`))) left join (select `pago`.`factura_id` AS `factura_id`,sum(`pago`.`monto`) AS `total_pagado` from `pago` where (`pago`.`estado` = 'ACTIVO') group by `pago`.`factura_id`) `pg` on((`f`.`id` = `pg`.`factura_id`))) left join (select `nota_credito`.`factura_id` AS `factura_id`,sum(`nota_credito`.`total`) AS `total_notas` from `nota_credito` where (`nota_credito`.`estado` = 'ACTIVA') group by `nota_credito`.`factura_id`) `nc` on((`f`.`id` = `nc`.`factura_id`))) order by `f`.`creado_en` desc;

-- ------------------------------------------------------------
-- VIEW: VW_SALES_DETAILS
-- Vista de apoyo operativo, analítico o administrativo.
-- ------------------------------------------------------------
CREATE VIEW `vw_sales_details` AS select `df`.`id` AS `detalle_id`,`df`.`factura_id` AS `factura_id`,`f`.`estado` AS `factura_estado`,`p`.`id` AS `producto_id`,`p`.`nombre` AS `producto_nombre`,`df`.`cantidad` AS `cantidad`,`df`.`precio_unitario` AS `precio_unitario`,`df`.`impuesto_porcentaje` AS `impuesto_porcentaje`,(`df`.`cantidad` * `df`.`precio_unitario`) AS `subtotal_linea`,(((`df`.`cantidad` * `df`.`precio_unitario`) * `df`.`impuesto_porcentaje`) / 100) AS `impuesto_linea`,`df`.`total_linea` AS `total_linea`,`c`.`nombre` AS `cliente_nombre`,`f`.`creado_en` AS `fecha_factura` from (((`detalle_factura` `df` join `factura` `f` on((`df`.`factura_id` = `f`.`id`))) join `producto` `p` on((`df`.`producto_id` = `p`.`id`))) join `cliente` `c` on((`f`.`cliente_id` = `c`.`id`))) order by `df`.`factura_id`,`df`.`id`;

-- ------------------------------------------------------------
-- VIEW: VW_PRODUCTS_STOCK
-- Vista de apoyo operativo, analítico o administrativo.
-- ------------------------------------------------------------
CREATE VIEW `vw_products_stock` AS select `p`.`id` AS `producto_id`,`p`.`nombre` AS `producto_nombre`,`p`.`descripcion` AS `descripcion`,`p`.`precio_venta` AS `precio_venta`,`i`.`nombre` AS `impuesto_nombre`,`i`.`porcentaje` AS `impuesto_porcentaje`,`a`.`id` AS `almacen_id`,`a`.`nombre` AS `almacen_nombre`,coalesce(`ps`.`cantidad`,0) AS `stock_actual`,coalesce(`ps`.`stock_minimo`,0) AS `stock_minimo`,(case when (coalesce(`ps`.`cantidad`,0) <= 0) then 'SIN_STOCK' when (coalesce(`ps`.`cantidad`,0) <= coalesce(`ps`.`stock_minimo`,0)) then 'STOCK_BAJO' else 'DISPONIBLE' end) AS `estado_stock`,`p`.`activo` AS `producto_activo`,`a`.`activo` AS `almacen_activo` from (((`producto` `p` left join `impuesto` `i` on((`p`.`impuesto_id` = `i`.`id`))) left join `producto_stock` `ps` on((`p`.`id` = `ps`.`producto_id`))) left join `almacen` `a` on((`ps`.`almacen_id` = `a`.`id`)));

-- ------------------------------------------------------------
-- VIEW: VW_INVENTORY_MOVEMENTS
-- Vista de apoyo operativo, analítico o administrativo.
-- ------------------------------------------------------------
CREATE VIEW `vw_inventory_movements` AS select `mi`.`id` AS `movimiento_id`,`p`.`id` AS `producto_id`,`p`.`nombre` AS `producto_nombre`,`a`.`id` AS `almacen_id`,`a`.`nombre` AS `almacen_nombre`,`mi`.`tipo` AS `tipo`,`mi`.`cantidad` AS `cantidad`,`mi`.`referencia` AS `referencia`,`u`.`id` AS `usuario_id`,`u`.`nombre` AS `usuario_nombre`,`u`.`rol` AS `usuario_rol`,`mi`.`creado_en` AS `fecha_movimiento` from (((`movimiento_inventario` `mi` join `producto` `p` on((`mi`.`producto_id` = `p`.`id`))) join `almacen` `a` on((`mi`.`almacen_id` = `a`.`id`))) left join `usuario` `u` on((`mi`.`usuario_id` = `u`.`id`))) order by `mi`.`creado_en` desc;

-- ------------------------------------------------------------
-- VIEW: VW_TOP_PRODUCTS
-- Vista de apoyo operativo, analítico o administrativo.
-- ------------------------------------------------------------
CREATE VIEW `vw_top_products` AS select `p`.`id` AS `producto_id`,`p`.`nombre` AS `producto_nombre`,`p`.`precio_venta` AS `precio_actual`,sum(`df`.`cantidad`) AS `total_unidades_vendidas`,sum(`df`.`total_linea`) AS `total_ingresos`,count(distinct `df`.`factura_id`) AS `total_facturas`,round(avg(`df`.`precio_unitario`),2) AS `precio_promedio_venta` from ((`detalle_factura` `df` join `producto` `p` on((`df`.`producto_id` = `p`.`id`))) join `factura` `f` on((`df`.`factura_id` = `f`.`id`))) where (`f`.`estado` in ('CONFIRMADA','PAGADA')) group by `p`.`id`,`p`.`nombre`,`p`.`precio_venta` order by `total_unidades_vendidas` desc;

-- ------------------------------------------------------------
-- VIEW: VW_CLIENTS_SUMMARY
-- Vista de apoyo operativo, analítico o administrativo.
-- ------------------------------------------------------------
CREATE VIEW `vw_clients_summary` AS select `c`.`id` AS `cliente_id`,`c`.`nombre` AS `cliente_nombre`,`c`.`numero_documento` AS `documento`,`c`.`email` AS `email`,`c`.`telefono` AS `telefono`,`c`.`activo` AS `activo`,coalesce(`fs`.`total_compras`,0) AS `total_compras`,coalesce(`fs`.`total_gastado`,0.00) AS `total_gastado`,coalesce(`fs`.`promedio_compra`,0.00) AS `promedio_por_compra`,`fs`.`ultima_compra` AS `ultima_compra` from (`cliente` `c` left join (select `factura`.`cliente_id` AS `cliente_id`,count(`factura`.`id`) AS `total_compras`,sum(`factura`.`total`) AS `total_gastado`,round(avg(`factura`.`total`),2) AS `promedio_compra`,max(`factura`.`creado_en`) AS `ultima_compra` from `factura` where (`factura`.`estado` in ('CONFIRMADA','PAGADA')) group by `factura`.`cliente_id`) `fs` on((`c`.`id` = `fs`.`cliente_id`))) order by coalesce(`fs`.`total_gastado`,0.00) desc;

-- ------------------------------------------------------------
-- VIEW: VW_PRODUCTOS_AGOTANDOSE
-- Vista de apoyo operativo, analítico o administrativo.
-- ------------------------------------------------------------
CREATE VIEW `vw_productos_agotandose` AS select `p`.`nombre` AS `producto_nombre`,`ps`.`cantidad` AS `stock_actual`,`ps`.`stock_minimo` AS `stock_minimo`,(`ps`.`stock_minimo` - `ps`.`cantidad`) AS `cantidad_a_resurtir` from (`producto_stock` `ps` join `producto` `p` on((`ps`.`producto_id` = `p`.`id`))) where ((`ps`.`cantidad` <= `ps`.`stock_minimo`) and (`p`.`activo` = 1));

-- ------------------------------------------------------------
-- VIEW: VW_USERS_SUMMARY
-- Vista de apoyo operativo, analítico o administrativo.
-- ------------------------------------------------------------
CREATE VIEW `vw_users_summary` AS select `u`.`id` AS `id`,`u`.`nombre` AS `nombre`,`u`.`email` AS `email`,`u`.`rol` AS `rol`,`u`.`activo` AS `activo`,`u`.`creado_en` AS `created_at`,`u`.`actualizado_en` AS `updated_at` from `usuario` `u` order by `u`.`creado_en` desc;

-- ------------------------------------------------------------
-- VIEW: VW_CORTE_CAJA_TIEMPO_REAL
-- Vista de apoyo operativo, analítico o administrativo.
-- ------------------------------------------------------------
CREATE VIEW `vw_corte_caja_tiempo_real` AS select `sc`.`id` AS `sesion_id`,`u`.`nombre` AS `cajero`,`sc`.`estado` AS `estado`,`sc`.`monto_apertura` AS `monto_apertura`,coalesce(sum(`p`.`monto`),0) AS `total_ventas_registradas`,(`sc`.`monto_apertura` + coalesce(sum(`p`.`monto`),0)) AS `total_esperado_en_caja`,`sc`.`fecha_apertura` AS `fecha_apertura` from (((`sesion_caja` `sc` join `usuario` `u` on((`sc`.`usuario_id` = `u`.`id`))) left join `factura` `f` on(((`f`.`sesion_caja_id` = `sc`.`id`) and (`f`.`estado` in ('EMITIDA','PAGADA','CONFIRMADA'))))) left join `pago` `p` on((`p`.`factura_id` = `f`.`id`))) group by `sc`.`id`,`u`.`nombre`,`sc`.`estado`,`sc`.`monto_apertura`,`sc`.`fecha_apertura`;

-- ------------------------------------------------------------
-- VIEW: VW_KPI_FINANZAS_MENSUALES
-- Vista de apoyo operativo, analítico o administrativo.
-- ------------------------------------------------------------
CREATE VIEW `vw_kpi_finanzas_mensuales` AS select date_format(`f`.`creado_en`,'%Y-%m') AS `mes`,count(`f`.`id`) AS `total_facturas`,sum(`f`.`total`) AS `ingresos_brutos`,sum(`f`.`impuesto_total`) AS `impuestos_recaudados`,sum(`f`.`subtotal`) AS `ingresos_netos`,sum((`f`.`subtotal` - coalesce(`d_costo`.`costo_total`,0))) AS `utilidad_real` from (`factura` `f` left join (select `df`.`factura_id` AS `factura_id`,sum((`df`.`cantidad` * `p`.`precio_compra`)) AS `costo_total` from (`detalle_factura` `df` join `producto` `p` on((`df`.`producto_id` = `p`.`id`))) group by `df`.`factura_id`) `d_costo` on((`d_costo`.`factura_id` = `f`.`id`))) where (`f`.`estado` in ('PAGADA','CONFIRMADA')) group by date_format(`f`.`creado_en`,'%Y-%m') order by `mes` desc;

-- ------------------------------------------------------------
-- VIEW: VW_ANALITICA_CLIENTES_VIP
-- Vista de apoyo operativo, analítico o administrativo.
-- ------------------------------------------------------------
CREATE VIEW `vw_analitica_clientes_vip` AS select `c`.`id` AS `cliente_id`,`c`.`nombre` AS `cliente_nombre`,count(`f`.`id`) AS `compras_realizadas`,sum(`f`.`total`) AS `total_gastado`,sum((`f`.`subtotal` - coalesce(`d_costo`.`costo_total`,0))) AS `ganancia_neta_dejada`,round(((sum((`f`.`subtotal` - coalesce(`d_costo`.`costo_total`,0))) / sum(`f`.`subtotal`)) * 100),2) AS `margen_rentabilidad_porc` from ((`cliente` `c` join `factura` `f` on((`f`.`cliente_id` = `c`.`id`))) left join (select `df`.`factura_id` AS `factura_id`,sum((`df`.`cantidad` * `p`.`precio_compra`)) AS `costo_total` from (`detalle_factura` `df` join `producto` `p` on((`df`.`producto_id` = `p`.`id`))) group by `df`.`factura_id`) `d_costo` on((`d_costo`.`factura_id` = `f`.`id`))) where (`f`.`estado` in ('PAGADA','CONFIRMADA')) group by `c`.`id`,`c`.`nombre` order by `ganancia_neta_dejada` desc;

-- ------------------------------------------------------------
-- VIEW: VW_AUDITORIA_CRITICA
-- Vista de apoyo operativo, analítico o administrativo.
-- ------------------------------------------------------------
CREATE VIEW `vw_auditoria_critica` AS select `rh`.`id` AS `auditoria_id`,`rh`.`fecha_generado` AS `fecha`,`rh`.`tipo_reporte` AS `tipo`,`u`.`nombre` AS `usuario_responsable`,`rh`.`descripcion` AS `accion_realizada`,`rh`.`contenido_json` AS `datos_tecnicos` from (`reporte_historico` `rh` left join `usuario` `u` on((`rh`.`usuario_id` = `u`.`id`))) order by `rh`.`fecha_generado` desc;

-- ------------------------------------------------------------
-- VIEWS: CONSULTA HUMANA
-- Vistas adicionales orientadas a lectura administrativa con nombres reales en lugar de solo IDs.
-- ------------------------------------------------------------
CREATE OR REPLACE VIEW vw_facturas_humanas AS
SELECT
  f.id AS factura_id,
  f.numero AS factura_numero,
  f.fecha_emision,
  f.estado,
  f.cliente_id,
  c.nombre AS cliente_nombre,
  c.numero_documento AS cliente_documento,
  f.usuario_id,
  u.nombre AS usuario_nombre,
  f.sesion_caja_id,
  f.subtotal,
  f.impuesto_total,
  f.total,
  COALESCE(SUM(CASE WHEN p.estado = 'ACTIVO' THEN p.monto ELSE 0 END), 0) AS total_pagado,
  f.total
    - COALESCE(SUM(CASE WHEN p.estado = 'ACTIVO' THEN p.monto ELSE 0 END), 0)
    - COALESCE((SELECT SUM(nc.total) FROM nota_credito nc WHERE nc.factura_id = f.id AND nc.estado = 'ACTIVA'), 0) AS saldo_pendiente,
  f.creado_en,
  f.updated_at
FROM factura f
JOIN cliente c ON c.id = f.cliente_id
JOIN usuario u ON u.id = f.usuario_id
LEFT JOIN pago p ON p.factura_id = f.id
GROUP BY
  f.id, f.numero, f.fecha_emision, f.estado, f.cliente_id, c.nombre, c.numero_documento,
  f.usuario_id, u.nombre, f.sesion_caja_id, f.subtotal, f.impuesto_total, f.total, f.creado_en, f.updated_at;

CREATE OR REPLACE VIEW vw_detalle_factura_humana AS
SELECT
  df.id AS detalle_id,
  df.factura_id,
  f.numero AS factura_numero,
  f.estado AS factura_estado,
  df.producto_id,
  p.nombre AS producto_nombre,
  df.almacen_id,
  a.nombre AS almacen_nombre,
  df.cantidad,
  df.precio_unitario,
  df.impuesto_porcentaje,
  df.total_linea,
  df.creado_en
FROM detalle_factura df
JOIN factura f ON f.id = df.factura_id
JOIN producto p ON p.id = df.producto_id
JOIN almacen a ON a.id = df.almacen_id;

CREATE OR REPLACE VIEW vw_pagos_humanos AS
SELECT
  p.id AS pago_id,
  p.factura_id,
  f.numero AS factura_numero,
  f.estado AS factura_estado,
  f.cliente_id,
  c.nombre AS cliente_nombre,
  p.usuario_id,
  u.nombre AS usuario_nombre,
  p.metodo_pago,
  p.monto,
  p.estado AS pago_estado,
  p.created_at
FROM pago p
JOIN factura f ON f.id = p.factura_id
JOIN cliente c ON c.id = f.cliente_id
JOIN usuario u ON u.id = p.usuario_id;

CREATE OR REPLACE VIEW vw_notas_credito_humanas AS
SELECT
  nc.id AS nota_credito_id,
  nc.factura_id,
  f.numero AS factura_numero,
  f.estado AS factura_estado,
  f.cliente_id,
  c.nombre AS cliente_nombre,
  nc.usuario_id,
  u.nombre AS usuario_nombre,
  nc.motivo,
  nc.total,
  nc.estado,
  nc.fecha
FROM nota_credito nc
JOIN factura f ON f.id = nc.factura_id
JOIN cliente c ON c.id = f.cliente_id
JOIN usuario u ON u.id = nc.usuario_id;

CREATE OR REPLACE VIEW vw_usuario_roles_humanos AS
SELECT
  ur.id AS usuario_rol_id,
  ur.usuario_id,
  u.nombre AS usuario_nombre,
  u.email AS usuario_email,
  ur.rol_id,
  r.codigo AS rol_codigo,
  r.nombre AS rol_nombre,
  ur.es_principal,
  ur.creado_en,
  ur.actualizado_en
FROM usuario_rol ur
JOIN usuario u ON u.id = ur.usuario_id
JOIN rol r ON r.id = ur.rol_id;

CREATE OR REPLACE VIEW vw_roles_permisos_humanos AS
SELECT
  rp.id AS rol_permiso_id,
  rp.rol_id,
  r.codigo AS rol_codigo,
  r.nombre AS rol_nombre,
  rp.permiso_id,
  p.codigo AS permiso_codigo,
  p.nombre AS permiso_nombre,
  p.modulo,
  rp.creado_en,
  rp.actualizado_en
FROM rol_permiso rp
JOIN rol r ON r.id = rp.rol_id
JOIN permiso p ON p.id = rp.permiso_id;

DELIMITER $$

-- ------------------------------------------------------------
-- PROCEDURE: SP_AJUSTAR_STOCK
-- Procedimiento almacenado vigente en la base real.
-- ------------------------------------------------------------
CREATE PROCEDURE `sp_ajustar_stock`(IN p_producto_id INT, IN p_almacen_id INT, IN p_delta DECIMAL(18,2), IN p_tipo VARCHAR(20), IN p_tipo_mov VARCHAR(50), IN p_usuario_id INT, IN p_motivo VARCHAR(255))
BEGIN
    DECLARE v_stock_ant DECIMAL(18,2);
    -- Byron Soul: Crea si no existe
    INSERT INTO producto_stock (producto_id, almacen_id, cantidad) VALUES (p_producto_id, p_almacen_id, 0) ON DUPLICATE KEY UPDATE producto_id = producto_id;
    -- Bloqueo de fila (Seguridad concurrente)
    SELECT cantidad INTO v_stock_ant FROM producto_stock WHERE producto_id = p_producto_id AND almacen_id = p_almacen_id FOR UPDATE;
    -- Blindaje Negativos
    IF v_stock_ant + p_delta < 0 THEN SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'ERROR: Existencia insuficiente para esta operación.'; END IF;
    -- Actualización y Auditoría
    UPDATE producto_stock SET cantidad = v_stock_ant + p_delta WHERE producto_id = p_producto_id AND almacen_id = p_almacen_id;
    INSERT INTO movimiento_inventario (producto_id, almacen_id, usuario_id, tipo, tipo_movimiento, cantidad, stock_anterior, stock_nuevo, motivo)
    VALUES (p_producto_id, p_almacen_id, p_usuario_id, p_tipo, p_tipo_mov, ABS(p_delta), v_stock_ant, v_stock_ant + p_delta, p_motivo);
END$$;

-- ------------------------------------------------------------
-- PROCEDURE: SP_RECALCULAR_TOTALES
-- Procedimiento almacenado vigente en la base real.
-- ------------------------------------------------------------
CREATE PROCEDURE `sp_recalcular_totales`(IN p_factura_id INT)
BEGIN
    DECLARE v_sub DECIMAL(16,2);
    DECLARE v_porc_iva DECIMAL(5,2);
    SELECT COALESCE(SUM(total_linea), 0) INTO v_sub FROM detalle_factura WHERE factura_id = p_factura_id;
    -- Busca IVA activo
    SELECT IFNULL(porcentaje, 0) INTO v_porc_iva FROM impuesto WHERE activo = 1 LIMIT 1;
    UPDATE factura SET subtotal = v_sub, impuesto_total = ROUND(v_sub * (v_porc_iva / 100), 2), total = v_sub + ROUND(v_sub * (v_porc_iva / 100), 2)
    WHERE id = p_factura_id;
END$$;

-- ------------------------------------------------------------
-- PROCEDURE: SP_CIERRE_CAJA_SEGURO
-- Procedimiento almacenado vigente en la base real.
-- ------------------------------------------------------------
CREATE PROCEDURE `sp_cierre_caja_seguro`(IN p_sesion_id INT, IN p_monto_declarado DECIMAL(16,2), IN p_usuario_id INT)
BEGIN
    DECLARE v_esperado DECIMAL(16,2); DECLARE v_diferencia DECIMAL(16,2); DECLARE v_estado ENUM('ABIERTA', 'CERRADA');
    
    SELECT sc.monto_apertura + COALESCE(SUM(p.monto), 0), sc.estado INTO v_esperado, v_estado FROM sesion_caja sc
    LEFT JOIN factura f ON f.sesion_caja_id = sc.id AND f.estado IN ('EMITIDA', 'PAGADA', 'CONFIRMADA')
    LEFT JOIN pago p ON p.factura_id = f.id WHERE sc.id = p_sesion_id GROUP BY sc.id, sc.estado;
    
    IF v_estado = 'CERRADA' THEN SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'ERROR: La caja ya está cerrada.'; END IF;
    
    SET v_diferencia = p_monto_declarado - v_esperado;
    UPDATE sesion_caja SET estado = 'CERRADA', monto_cierre = p_monto_declarado, monto_ventas_esperado = v_esperado, fecha_cierre = NOW(), notas = CONCAT('Diferencia: ', v_diferencia) WHERE id = p_sesion_id;
    INSERT INTO reporte_historico (tipo_reporte, descripcion, usuario_id, contenido_json)
    VALUES ('CAJA', CONCAT('Cierre de caja #', p_sesion_id), p_usuario_id, JSON_OBJECT('esperado', v_esperado, 'declarado', p_monto_declarado, 'diferencia', v_diferencia));
END$$;

-- ------------------------------------------------------------
-- PROCEDURE: SP_CREAR_FACTURA
-- Procedimiento almacenado vigente en la base real.
-- ------------------------------------------------------------
CREATE PROCEDURE `sp_crear_factura`(IN p_cliente_id INT, IN p_usuario_id INT, IN p_motivo VARCHAR(255), IN p_detalles JSON)
BEGIN
    DECLARE v_fac_id INT; DECLARE v_i INT DEFAULT 0; DECLARE v_count INT;
    DECLARE v_p_id INT; DECLARE v_a_id INT; DECLARE v_q DECIMAL(18,2);
    DECLARE v_p DECIMAL(14,2); DECLARE v_imp DECIMAL(5,2);

    SET v_count = JSON_LENGTH(p_detalles);
    IF v_count = 0 THEN SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'ERROR: No hay detalles en la factura.'; END IF;

    INSERT INTO factura (cliente_id, usuario_id, estado) VALUES (p_cliente_id, p_usuario_id, 'CONFIRMADA');
    SET v_fac_id = LAST_INSERT_ID();

    WHILE v_i < v_count DO
        SET v_p_id = JSON_UNQUOTE(JSON_EXTRACT(p_detalles, CONCAT('$[', v_i, '].producto_id')));
        SET v_a_id = JSON_UNQUOTE(JSON_EXTRACT(p_detalles, CONCAT('$[', v_i, '].almacen_id')));
        SET v_q    = JSON_UNQUOTE(JSON_EXTRACT(p_detalles, CONCAT('$[', v_i, '].cantidad')));
        SET v_p    = JSON_UNQUOTE(JSON_EXTRACT(p_detalles, CONCAT('$[', v_i, '].precio_unitario')));
        SET v_imp  = JSON_UNQUOTE(JSON_EXTRACT(p_detalles, CONCAT('$[', v_i, '].impuesto_porcentaje')));

        IF v_a_id IS NULL THEN SET v_a_id = 1; END IF;
        IF v_p IS NULL THEN
            SELECT precio_venta INTO v_p FROM producto WHERE id = v_p_id;
        END IF;
        IF v_imp IS NULL THEN
            SELECT IFNULL(i.porcentaje, 0) INTO v_imp
            FROM producto p LEFT JOIN impuesto i ON p.impuesto_id = i.id
            WHERE p.id = v_p_id;
        END IF;

        INSERT INTO detalle_factura (factura_id, producto_id, almacen_id, cantidad, precio_unitario, impuesto_porcentaje)
        VALUES (v_fac_id, v_p_id, v_a_id, v_q, v_p, v_imp);

        SET v_i = v_i + 1;
    END WHILE;

    SELECT v_fac_id AS id;
END$$;

-- ------------------------------------------------------------
-- PROCEDURE: SP_ANULAR_FACTURA
-- Procedimiento almacenado vigente en la base real.
-- ------------------------------------------------------------
CREATE PROCEDURE `sp_anular_factura`(IN p_factura_id INT, IN p_usuario_id INT, IN p_motivo VARCHAR(255))
BEGIN
    CALL sp_anular_factura_completa(p_factura_id, p_usuario_id, p_motivo);
    SELECT p_factura_id AS factura_id, 'ANULADA' AS estado;
END$$;

-- ------------------------------------------------------------
-- PROCEDURE: SP_ANULAR_FACTURA_COMPLETA
-- Procedimiento almacenado vigente en la base real.
-- ------------------------------------------------------------
CREATE PROCEDURE `sp_anular_factura_completa`(IN p_factura_id INT, IN p_usuario_id INT, IN p_motivo VARCHAR(255))
BEGIN
    DECLARE v_estado VARCHAR(20); DECLARE done INT DEFAULT 0; DECLARE p_id INT; DECLARE a_id INT; DECLARE cant DECIMAL(18,2);
    DECLARE cur CURSOR FOR SELECT producto_id, almacen_id, cantidad FROM detalle_factura WHERE factura_id = p_factura_id;
    DECLARE CONTINUE HANDLER FOR NOT FOUND SET done = 1;
    SELECT estado INTO v_estado FROM factura WHERE id = p_factura_id FOR UPDATE;
    IF v_estado = 'ANULADA' THEN SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'ERROR: La factura ya fue anulada previamente.'; END IF;
    OPEN cur;
    loop_anulacion: LOOP
        FETCH cur INTO p_id, a_id, cant; IF done = 1 THEN LEAVE loop_anulacion; END IF;
        CALL sp_ajustar_stock(p_id, a_id, cant, 'ENTRADA', 'ANULACION', p_usuario_id, CONCAT('Anulación Fac-', p_factura_id));
    END LOOP;
    CLOSE cur;
    DELETE FROM pago WHERE factura_id = p_factura_id;
    UPDATE factura SET estado = 'ANULADA' WHERE id = p_factura_id;
    INSERT INTO reporte_historico (tipo_reporte, descripcion, usuario_id, contenido_json)
    VALUES ('VENTAS', CONCAT('Anulación de factura ', p_factura_id), p_usuario_id, JSON_OBJECT('factura', p_factura_id, 'motivo', p_motivo));
END$$;

-- ------------------------------------------------------------
-- PROCEDURE: SP_CREAR_NOTA_CREDITO
-- Procedimiento almacenado vigente en la base real.
-- ------------------------------------------------------------
CREATE PROCEDURE `sp_crear_nota_credito`(IN p_factura_id INT, IN p_usuario_id INT, IN p_motivo VARCHAR(255), IN p_monto DECIMAL(16,2))
BEGIN
    INSERT INTO nota_credito (factura_id, usuario_id, motivo, monto, total, estado)
    VALUES (p_factura_id, p_usuario_id, p_motivo, p_monto, p_monto, 'ACTIVA');
    UPDATE factura SET total = total - p_monto WHERE id = p_factura_id;
    IF (SELECT total FROM factura WHERE id = p_factura_id) <= 0 THEN UPDATE factura SET estado = 'ANULADA' WHERE id = p_factura_id; END IF;
    -- Log JSON Profesional
    INSERT INTO reporte_historico (tipo_reporte, descripcion, usuario_id, contenido_json)
    VALUES ('FINANZAS', CONCAT('Nota crédito aplicada FAC-', p_factura_id), p_usuario_id, JSON_OBJECT('factura', p_factura_id, 'monto', p_monto));
END$$;

-- ------------------------------------------------------------
-- PROCEDURE: SP_GENERAR_NOTA_CREDITO
-- Procedimiento almacenado vigente en la base real.
-- ------------------------------------------------------------
CREATE PROCEDURE `sp_generar_nota_credito`(IN p_factura_id INT, IN p_usuario_id INT, IN p_motivo VARCHAR(255), IN p_detalles JSON)
BEGIN
    DECLARE v_nc_id INT; DECLARE v_i INT DEFAULT 0; DECLARE v_count INT;
    DECLARE v_p_id INT; DECLARE v_a_id INT; DECLARE v_q DECIMAL(18,2);
    DECLARE v_p DECIMAL(14,2); DECLARE v_imp DECIMAL(5,2);
    DECLARE v_total DECIMAL(16,2) DEFAULT 0;

    SET v_count = JSON_LENGTH(p_detalles);
    IF v_count = 0 THEN SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'ERROR: Detalles vacios.'; END IF;

    INSERT INTO nota_credito (factura_id, usuario_id, motivo, monto, total, estado)
    VALUES (p_factura_id, p_usuario_id, COALESCE(p_motivo, 'DEVOLUCION'), 0, 0, 'ACTIVA');
    SET v_nc_id = LAST_INSERT_ID();

    WHILE v_i < v_count DO
        SET v_p_id = JSON_UNQUOTE(JSON_EXTRACT(p_detalles, CONCAT('$[', v_i, '].producto_id')));
        SET v_a_id = JSON_UNQUOTE(JSON_EXTRACT(p_detalles, CONCAT('$[', v_i, '].almacen_id')));
        SET v_q    = JSON_UNQUOTE(JSON_EXTRACT(p_detalles, CONCAT('$[', v_i, '].cantidad')));
        SET v_p    = JSON_UNQUOTE(JSON_EXTRACT(p_detalles, CONCAT('$[', v_i, '].precio_unitario')));
        SET v_imp  = JSON_UNQUOTE(JSON_EXTRACT(p_detalles, CONCAT('$[', v_i, '].impuesto_porcentaje')));

        IF v_a_id IS NULL THEN SET v_a_id = 1; END IF;
        IF v_p IS NULL THEN
            SELECT precio_venta INTO v_p FROM producto WHERE id = v_p_id;
        END IF;
        IF v_imp IS NULL THEN
            SELECT IFNULL(i.porcentaje, 0) INTO v_imp
            FROM producto p LEFT JOIN impuesto i ON p.impuesto_id = i.id
            WHERE p.id = v_p_id;
        END IF;

        INSERT INTO detalle_nota_credito (nota_credito_id, producto_id, almacen_id, cantidad, precio_unitario, impuesto_porcentaje, total_linea)
        VALUES (v_nc_id, v_p_id, v_a_id, v_q, v_p, v_imp, (v_q * v_p));

        SET v_total = v_total + (v_q * v_p);

        CALL sp_ajustar_stock(v_p_id, v_a_id, v_q, 'ENTRADA', 'NOTA_CREDITO', p_usuario_id, 'Devolución por nota crédito');
        SET v_i = v_i + 1;
    END WHILE;

    UPDATE nota_credito SET monto = v_total, total = v_total WHERE id = v_nc_id;
    UPDATE factura SET total = total - v_total WHERE id = p_factura_id;
    IF (SELECT total FROM factura WHERE id = p_factura_id) <= 0 THEN UPDATE factura SET estado = 'ANULADA' WHERE id = p_factura_id; END IF;

    SELECT v_nc_id AS nota_credito_id, v_total AS total;
END$$;

-- ------------------------------------------------------------
-- PROCEDURE: SP_REGISTRAR_PAGO
-- Procedimiento almacenado vigente en la base real.
-- ------------------------------------------------------------
CREATE PROCEDURE `sp_registrar_pago`(IN p_factura_id INT, IN p_monto DECIMAL(16,2), IN p_metodo VARCHAR(30), IN p_usuario_id INT)
BEGIN
    DECLARE v_total DECIMAL(16,2);
    DECLARE v_pagado DECIMAL(16,2);
    DECLARE v_notas DECIMAL(16,2);
    DECLARE v_saldo DECIMAL(16,2);
    DECLARE v_estado VARCHAR(20);

    SELECT total, estado INTO v_total, v_estado FROM factura WHERE id = p_factura_id FOR UPDATE;
    IF v_estado = 'ANULADA' THEN SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'ERROR: La factura esta anulada.'; END IF;

    INSERT INTO pago (factura_id, monto, metodo_pago, usuario_id, estado)
    VALUES (p_factura_id, p_monto, p_metodo, p_usuario_id, 'ACTIVO');

    SELECT COALESCE(SUM(monto), 0) INTO v_pagado FROM pago WHERE factura_id = p_factura_id AND estado = 'ACTIVO';
    SELECT COALESCE(SUM(total), 0) INTO v_notas FROM nota_credito WHERE factura_id = p_factura_id AND estado = 'ACTIVA';
    SET v_saldo = v_total - v_pagado - v_notas;

    IF v_saldo <= 0 THEN
        UPDATE factura SET estado = 'PAGADA' WHERE id = p_factura_id;
    ELSE
        UPDATE factura SET estado = 'CONFIRMADA' WHERE id = p_factura_id AND estado = 'BORRADOR';
    END IF;

    SELECT LAST_INSERT_ID() AS pago_id, p_factura_id AS factura_id, v_saldo AS saldo_pendiente,
           (SELECT estado FROM factura WHERE id = p_factura_id) AS estado_factura;
END$$;

-- ------------------------------------------------------------
-- PROCEDURE: SP_TRASLADAR_STOCK
-- Procedimiento almacenado vigente en la base real.
-- ------------------------------------------------------------
CREATE PROCEDURE `sp_trasladar_stock`(IN p_producto_id INT, IN p_almacen_origen_id INT, IN p_almacen_destino_id INT, IN p_cantidad DECIMAL(18,2), IN p_usuario_id INT, IN p_referencia VARCHAR(255))
BEGIN
    CALL sp_ajustar_stock(p_producto_id, p_almacen_origen_id, -p_cantidad, 'SALIDA', 'TRASLADO', p_usuario_id, p_referencia);
    CALL sp_ajustar_stock(p_producto_id, p_almacen_destino_id, p_cantidad, 'ENTRADA', 'TRASLADO', p_usuario_id, p_referencia);
    SELECT p_producto_id AS producto_id, p_almacen_origen_id AS almacen_origen_id, p_almacen_destino_id AS almacen_destino_id, p_cantidad AS cantidad;
END$$;

-- ------------------------------------------------------------
-- PROCEDURE: SP_CERRAR_MES
-- Procedimiento almacenado vigente en la base real.
-- ------------------------------------------------------------
CREATE PROCEDURE `sp_cerrar_mes`(IN p_anio INT, IN p_mes INT, IN p_usuario_id INT)
BEGIN
    DECLARE v_total DECIMAL(16,2) DEFAULT 0;
    DECLARE v_netos DECIMAL(16,2) DEFAULT 0;
    DECLARE v_impuestos DECIMAL(16,2) DEFAULT 0;
    DECLARE v_costo DECIMAL(16,2) DEFAULT 0;
    DECLARE v_utilidad DECIMAL(16,2) DEFAULT 0;
    DECLARE v_facturas INT DEFAULT 0;

    IF EXISTS (SELECT 1 FROM cierre_mensual WHERE anio = p_anio AND mes = p_mes) THEN
        SIGNAL SQLSTATE '45000' SET MESSAGE_TEXT = 'ERROR: Periodo ya cerrado.';
    END IF;

    SELECT COALESCE(SUM(f.total), 0), COALESCE(SUM(f.subtotal), 0), COALESCE(SUM(f.impuesto_total), 0)
    INTO v_total, v_netos, v_impuestos
    FROM factura f
    WHERE YEAR(f.creado_en) = p_anio AND MONTH(f.creado_en) = p_mes AND f.estado IN ('PAGADA', 'CONFIRMADA');

    SELECT COALESCE(SUM(df.cantidad * p.precio_compra), 0)
    INTO v_costo
    FROM detalle_factura df
    JOIN factura f ON f.id = df.factura_id
    JOIN producto p ON p.id = df.producto_id
    WHERE YEAR(f.creado_en) = p_anio AND MONTH(f.creado_en) = p_mes AND f.estado IN ('PAGADA', 'CONFIRMADA');

    SELECT COUNT(*) INTO v_facturas
    FROM factura f
    WHERE YEAR(f.creado_en) = p_anio AND MONTH(f.creado_en) = p_mes AND f.estado IN ('PAGADA', 'CONFIRMADA');

    SET v_utilidad = v_netos - v_costo;

    INSERT INTO cierre_mensual (anio, mes, total_ventas, utilidad_bruta, cerrado_por)
    VALUES (p_anio, p_mes, v_total, v_utilidad, p_usuario_id);

    INSERT INTO kpi_mensual (anio, mes, total_facturas, ingresos_brutos, impuestos_recaudados, ingresos_netos, utilidad_real)
    VALUES (p_anio, p_mes, v_facturas, v_total, v_impuestos, v_netos, v_utilidad);

    SELECT LAST_INSERT_ID() AS cierre_id, v_total AS total_ventas, v_utilidad AS utilidad_bruta;
END$$;

-- ------------------------------------------------------------
-- PROCEDURE: SP_INFLACION_PRECIOS_MASIVO
-- Procedimiento almacenado vigente en la base real.
-- ------------------------------------------------------------
CREATE PROCEDURE `sp_inflacion_precios_masivo`(IN p_categoria VARCHAR(100), IN p_porcentaje DECIMAL(5,2), IN p_usuario_id INT)
BEGIN
    UPDATE producto SET precio_venta = ROUND(precio_venta * (1 + (p_porcentaje / 100)), 2) WHERE categoria = p_categoria OR p_categoria = 'TODAS';
    INSERT INTO reporte_historico (tipo_reporte, descripcion, usuario_id, contenido_json)
    VALUES ('PRECIOS', CONCAT('Ajuste masivo 5% a ', p_categoria), p_usuario_id, JSON_OBJECT('porcentaje', p_porcentaje, 'categoria', p_categoria));
END$$;


-- ------------------------------------------------------------
-- TRIGGER: TRG_DETALLE_BI
-- Trigger vigente de automatización y control de negocio.
-- ------------------------------------------------------------
CREATE TRIGGER `trg_detalle_bi` BEFORE INSERT ON `detalle_factura` FOR EACH ROW BEGIN
    SET NEW.total_linea = NEW.cantidad * NEW.precio_unitario;
    IF COALESCE(@skip_detalle_factura_stock, 0) = 0 THEN
        CALL sp_ajustar_stock(NEW.producto_id, NEW.almacen_id, -NEW.cantidad, 'SALIDA', 'VENTA', NULL, 'Factura Automática');
    END IF;
END$$;

-- ------------------------------------------------------------
-- TRIGGER: TRG_DETALLE_AI
-- Trigger vigente de automatización y control de negocio.
-- ------------------------------------------------------------
CREATE TRIGGER `trg_detalle_ai` AFTER INSERT ON `detalle_factura` FOR EACH ROW BEGIN
    CALL sp_recalcular_totales(NEW.factura_id);
END$$;

-- ------------------------------------------------------------
-- TRIGGER: TRG_DETALLE_AD
-- Trigger vigente de automatización y control de negocio.
-- ------------------------------------------------------------
CREATE TRIGGER `trg_detalle_ad` AFTER DELETE ON `detalle_factura` FOR EACH ROW BEGIN
    IF COALESCE(@skip_detalle_factura_stock, 0) = 0 THEN
        CALL sp_ajustar_stock(OLD.producto_id, OLD.almacen_id, OLD.cantidad, 'ENTRADA', 'REVERSION', NULL, 'Eliminación ítem factura');
    END IF;
    CALL sp_recalcular_totales(OLD.factura_id);
END$$;

-- ------------------------------------------------------------
-- TRIGGER: TRG_AUDITORIA_PRECIOS
-- Trigger vigente de automatización y control de negocio.
-- ------------------------------------------------------------
CREATE TRIGGER `trg_auditoria_precios` AFTER UPDATE ON `producto` FOR EACH ROW BEGIN
    IF OLD.precio_venta <> NEW.precio_venta THEN
        INSERT INTO reporte_historico (tipo_reporte, descripcion, usuario_id, contenido_json)
        VALUES ('PRECIOS', CONCAT('Actualización precio: ', NEW.nombre), NEW.usuario_id, JSON_OBJECT('antes', OLD.precio_venta, 'ahora', NEW.precio_venta));
    END IF;
END$$;

-- ------------------------------------------------------------
-- TRIGGER: TRG_USUARIO_BLOCK
-- Trigger vigente de automatización y control de negocio.
-- ------------------------------------------------------------
CREATE TRIGGER `trg_usuario_block` AFTER UPDATE ON `usuario` FOR EACH ROW BEGIN
    IF OLD.bloqueado_hasta IS NULL AND NEW.bloqueado_hasta IS NOT NULL THEN
        INSERT INTO reporte_historico (tipo_reporte, descripcion, contenido_json)
        VALUES ('SEGURIDAD', CONCAT('Usuario bloqueado: ', NEW.email), JSON_OBJECT('hasta', NEW.bloqueado_hasta));
    END IF;
END$$;

-- ------------------------------------------------------------
-- TRIGGER: TRG_DET_AI_BASAL
-- Trigger vigente de automatización y control de negocio.
-- ------------------------------------------------------------
CREATE TRIGGER `trg_det_ai_basal` AFTER INSERT ON `detalle_factura` FOR EACH ROW BEGIN CALL sp_recalcular_totales(NEW.factura_id); END$$;

-- ------------------------------------------------------------
-- TRIGGER: TRG_DET_BI_BASAL
-- Trigger vigente de automatización y control de negocio.
-- ------------------------------------------------------------
CREATE TRIGGER `trg_det_bi_basal` BEFORE INSERT ON `detalle_factura` FOR EACH ROW BEGIN
    SET NEW.total_linea = NEW.cantidad * NEW.precio_unitario;
    IF COALESCE(@skip_detalle_factura_stock, 0) = 0 THEN
        CALL sp_ajustar_stock(NEW.producto_id, NEW.almacen_id, -NEW.cantidad, 'SALIDA', 'VENTA', NULL, 'Factura Basal');
    END IF;
END$$;
DELIMITER ;

/* FIN DEL BASELINE CANÓNICO v5 */
