-- ------------------------------------------------------------
-- MODULO 02: SEED MAESTRO FUNCIONAL
-- Dataset profesional para dejar el sistema al 95%:
-- seguridad, catalogos, clientes, inventario, cartera, cierres y reportes.
-- El objetivo es que el sistema quede vivo, coherente y demostrable,
-- dejando al usuario solo la venta final manual para completar el flujo.
-- ------------------------------------------------------------

SET NAMES utf8mb4;

-- Fechas de referencia dinamicas para que los tableros sigan vivos.
SET @hoy := CURDATE();
SET @fecha_f1 := DATE_SUB(@hoy, INTERVAL 40 DAY);
SET @fecha_f2 := DATE_SUB(@hoy, INTERVAL 33 DAY);
SET @fecha_f3 := DATE_SUB(@hoy, INTERVAL 20 DAY);
SET @fecha_f4 := DATE_SUB(@hoy, INTERVAL 18 DAY);
SET @fecha_f5 := DATE_SUB(@hoy, INTERVAL 12 DAY);
SET @fecha_f6 := DATE_SUB(@hoy, INTERVAL 9 DAY);
SET @fecha_f7 := DATE_SUB(@hoy, INTERVAL 7 DAY);
SET @fecha_f8 := DATE_SUB(@hoy, INTERVAL 4 DAY);
SET @fecha_f9 := DATE_SUB(@hoy, INTERVAL 2 DAY);

SET @periodo_actual_inicio := DATE_FORMAT(@hoy, '%Y-%m-01');
SET @periodo_prev_inicio := DATE_SUB(@periodo_actual_inicio, INTERVAL 1 MONTH);
SET @periodo_prev_fin := LAST_DAY(@periodo_prev_inicio);
SET @periodo_prev2_inicio := DATE_SUB(@periodo_actual_inicio, INTERVAL 2 MONTH);
SET @periodo_prev2_fin := LAST_DAY(@periodo_prev2_inicio);

SET FOREIGN_KEY_CHECKS = 0;
TRUNCATE TABLE historial_cierres;
TRUNCATE TABLE cierre_mensual;
TRUNCATE TABLE kpi_mensual;
TRUNCATE TABLE cliente_saldo_favor;
TRUNCATE TABLE detalle_nota_credito;
TRUNCATE TABLE nota_credito;
TRUNCATE TABLE pago;
TRUNCATE TABLE detalle_factura;
TRUNCATE TABLE factura;
TRUNCATE TABLE movimiento_inventario;
TRUNCATE TABLE producto_stock;
TRUNCATE TABLE producto;
TRUNCATE TABLE proveedor;
TRUNCATE TABLE cliente;
TRUNCATE TABLE rol_permiso;
TRUNCATE TABLE usuario_rol;
TRUNCATE TABLE permiso;
TRUNCATE TABLE rol;
TRUNCATE TABLE sesion_caja;
TRUNCATE TABLE reporte_historico;
TRUNCATE TABLE usuario;
TRUNCATE TABLE almacen;
TRUNCATE TABLE impuesto;
TRUNCATE TABLE configuracion;
TRUNCATE TABLE configuracion_sistema;
SET FOREIGN_KEY_CHECKS = 1;

-- ------------------------------------------------------------
-- CONFIGURACION CORPORATIVA Y FUNCIONAL
-- ------------------------------------------------------------
INSERT INTO configuracion (clave, valor) VALUES
('IVA', '19'),
('PLAZO_PAGO_CXC', '30');

INSERT INTO configuracion_sistema (
  id,
  nombre_empresa,
  nit_rut,
  direccion,
  telefono,
  email_contacto,
  prefijo_factura,
  numero_inicial,
  resolucion_legal,
  vigencia_resolucion,
  pie_factura
) VALUES (
  1,
  'Electro Andina Soluciones SAS',
  '901456789-3',
  'Calle 72 # 18-45, Bogota D.C.',
  '+57 601 5802244',
  'comercial@electroandina.co',
  'FAC',
  1201,
  'Resolucion DIAN 18764078211453 vigente para facturacion electronica del ambiente academico y demostrativo.',
  DATE_ADD(@hoy, INTERVAL 240 DAY),
  'Gracias por confiar en Electro Andina Soluciones SAS. Energia, proteccion y respaldo para cada proyecto.'
);

-- ------------------------------------------------------------
-- ALMACENES
-- ------------------------------------------------------------
INSERT INTO almacen (
  id, codigo, nombre, ubicacion, direccion, ciudad, encargado, telefono_contacto, personal, id_usuario_encargado, activo
) VALUES
(1, 'BTA-CENTRO', 'Bogota Centro', 'Zona comercial centro', 'Carrera 13 # 17-24', 'Bogota D.C.', 'Pendiente de asignacion', '6015802201', JSON_ARRAY('Mostrador', 'Despacho', 'Bodega'), NULL, 1),
(2, 'BTA-NORTE', 'Bogota Norte', 'Corredor empresarial', 'Autopista Norte # 106-18', 'Bogota D.C.', 'Pendiente de asignacion', '6015802202', JSON_ARRAY('Mostrador', 'Despacho'), NULL, 1),
(3, 'MED-LAUR', 'Medellin Laureles', 'Occidente Medellin', 'Circular 73 # 39-52', 'Medellin', 'Pendiente de asignacion', '6045802203', JSON_ARRAY('Mostrador', 'Bodega'), NULL, 1),
(4, 'CALI-SUR', 'Cali Sur', 'Corredor tecnico sur', 'Carrera 80 # 14-90', 'Cali', 'Pendiente de asignacion', '6025802204', JSON_ARRAY('Mostrador', 'Instaladores'), NULL, 1),
(5, 'BAQ-IND', 'Barranquilla Industrial', 'Zona industrial y portuaria', 'Via 40 # 85-16', 'Barranquilla', 'Pendiente de asignacion', '6055802205', JSON_ARRAY('Bodega', 'Despacho'), NULL, 1);

-- ------------------------------------------------------------
-- USUARIOS OPERATIVOS
-- Credenciales base:
-- superuser@facturacion.com  -> SuperUser123*!
-- admin@facturacion.com      -> AdminControl123*!
-- auditor@facturacion.com    -> Auditoria123*!
-- contador@facturacion.com   -> Contable123*!
-- vendedor@facturacion.com   -> Ventas123*!
-- ------------------------------------------------------------
INSERT INTO usuario (id, nombre, email, contrasena_hash, rol, almacen_id, activo) VALUES
(1, 'Byron Principal', 'superuser@facturacion.com', '$2b$10$iK9Hv3MdxSDu/CDbVxy3CeEKn/UTEOPv2Bjqpf20/Id1VhRLvHOCG', 'superusuario', 1, 1),
(2, 'Sandra Administradora', 'admin@facturacion.com', '$2b$10$UeY4CTJQAprZx2BjDRwH6OBWxVJ2AsLBmhPz/TPj6ZxLcGXFP57ue', 'admin', 1, 1),
(3, 'Camilo Auditor', 'auditor@facturacion.com', '$2b$10$TBpsINZmmBrJugKPQdc22O6scpuokTkWJb0fY9UG5U5rr.zuExZlC', 'auditor', NULL, 1),
(4, 'Paola Contadora', 'contador@facturacion.com', '$2b$10$y8T.Zann8WzuxAqun5ySqOT/6.aITFFABIGRL6Ca8MpSXp8fLc95W', 'contador', 1, 1),
(5, 'Diego Vendedor', 'vendedor@facturacion.com', '$2b$10$QEgSdXc.8iQ5HCKL0/ct9uKwi6FJg.P4RLae0Hu804KJsoAc/6Ci.', 'vendedor', 1, 1);

UPDATE almacen
SET usuario_id = CASE id
  WHEN 1 THEN 2
  WHEN 2 THEN 2
  WHEN 3 THEN 5
  WHEN 4 THEN 5
  WHEN 5 THEN 2
END,
id_usuario_encargado = CASE id
  WHEN 1 THEN 2
  WHEN 2 THEN 2
  WHEN 3 THEN 5
  WHEN 4 THEN 5
  WHEN 5 THEN 2
END,
encargado = CASE id
  WHEN 1 THEN 'Sandra Administradora'
  WHEN 2 THEN 'Sandra Administradora'
  WHEN 3 THEN 'Diego Vendedor'
  WHEN 4 THEN 'Diego Vendedor'
  WHEN 5 THEN 'Sandra Administradora'
END;

-- ------------------------------------------------------------
-- SEGURIDAD FORMAL: ROLES, PERMISOS Y ASIGNACIONES
-- ------------------------------------------------------------
INSERT INTO rol (id, codigo, nombre, descripcion, activo, protegido) VALUES
(1, 'SUPERUSUARIO', 'Superusuario', 'Control total del sistema y recuperacion operativa.', 1, 1),
(2, 'ADMIN', 'Administrador', 'Gestion integral de catalogos, procesos y seguridad.', 1, 1),
(3, 'VENDEDOR', 'Vendedor', 'Operacion comercial, ventas, facturas y recaudo.', 1, 1),
(4, 'AUDITOR', 'Auditor', 'Consulta, trazabilidad y verificacion de informacion.', 1, 1),
(5, 'CONTADOR', 'Contador', 'Control tributario, cierres y analitica financiera.', 1, 1);

INSERT INTO permiso (id, codigo, nombre, descripcion, modulo, activo, protegido) VALUES
(1, 'usuarios.read', 'Usuarios Read', 'Permite ejecutar la accion usuarios read en el sistema.', 'usuarios', 1, 1),
(2, 'usuarios.create', 'Usuarios Create', 'Permite ejecutar la accion usuarios create en el sistema.', 'usuarios', 1, 1),
(3, 'usuarios.update', 'Usuarios Update', 'Permite ejecutar la accion usuarios update en el sistema.', 'usuarios', 1, 1),
(4, 'usuarios.delete', 'Usuarios Delete', 'Permite ejecutar la accion usuarios delete en el sistema.', 'usuarios', 1, 1),
(5, 'seguridad.roles.read', 'Seguridad Roles Read', 'Permite ejecutar la accion seguridad roles read en el sistema.', 'seguridad', 1, 1),
(6, 'seguridad.roles.create', 'Seguridad Roles Create', 'Permite ejecutar la accion seguridad roles create en el sistema.', 'seguridad', 1, 1),
(7, 'seguridad.roles.update', 'Seguridad Roles Update', 'Permite ejecutar la accion seguridad roles update en el sistema.', 'seguridad', 1, 1),
(8, 'seguridad.roles.delete', 'Seguridad Roles Delete', 'Permite ejecutar la accion seguridad roles delete en el sistema.', 'seguridad', 1, 1),
(9, 'seguridad.permisos.read', 'Seguridad Permisos Read', 'Permite ejecutar la accion seguridad permisos read en el sistema.', 'seguridad', 1, 1),
(10, 'seguridad.permisos.create', 'Seguridad Permisos Create', 'Permite ejecutar la accion seguridad permisos create en el sistema.', 'seguridad', 1, 1),
(11, 'seguridad.permisos.update', 'Seguridad Permisos Update', 'Permite ejecutar la accion seguridad permisos update en el sistema.', 'seguridad', 1, 1),
(12, 'seguridad.permisos.delete', 'Seguridad Permisos Delete', 'Permite ejecutar la accion seguridad permisos delete en el sistema.', 'seguridad', 1, 1),
(13, 'seguridad.asignaciones.read', 'Seguridad Asignaciones Read', 'Permite ejecutar la accion seguridad asignaciones read en el sistema.', 'seguridad', 1, 1),
(14, 'seguridad.asignaciones.update', 'Seguridad Asignaciones Update', 'Permite ejecutar la accion seguridad asignaciones update en el sistema.', 'seguridad', 1, 1),
(15, 'clientes.read', 'Clientes Read', 'Permite ejecutar la accion clientes read en el sistema.', 'clientes', 1, 1),
(16, 'clientes.create', 'Clientes Create', 'Permite ejecutar la accion clientes create en el sistema.', 'clientes', 1, 1),
(17, 'clientes.update', 'Clientes Update', 'Permite ejecutar la accion clientes update en el sistema.', 'clientes', 1, 1),
(18, 'clientes.delete', 'Clientes Delete', 'Permite ejecutar la accion clientes delete en el sistema.', 'clientes', 1, 1),
(19, 'productos.read', 'Productos Read', 'Permite ejecutar la accion productos read en el sistema.', 'productos', 1, 1),
(20, 'productos.create', 'Productos Create', 'Permite ejecutar la accion productos create en el sistema.', 'productos', 1, 1),
(21, 'productos.update', 'Productos Update', 'Permite ejecutar la accion productos update en el sistema.', 'productos', 1, 1),
(22, 'productos.delete', 'Productos Delete', 'Permite ejecutar la accion productos delete en el sistema.', 'productos', 1, 1),
(23, 'almacenes.read', 'Almacenes Read', 'Permite ejecutar la accion almacenes read en el sistema.', 'almacenes', 1, 1),
(24, 'almacenes.create', 'Almacenes Create', 'Permite ejecutar la accion almacenes create en el sistema.', 'almacenes', 1, 1),
(25, 'almacenes.update', 'Almacenes Update', 'Permite ejecutar la accion almacenes update en el sistema.', 'almacenes', 1, 1),
(26, 'almacenes.delete', 'Almacenes Delete', 'Permite ejecutar la accion almacenes delete en el sistema.', 'almacenes', 1, 1),
(27, 'impuestos.read', 'Impuestos Read', 'Permite ejecutar la accion impuestos read en el sistema.', 'impuestos', 1, 1),
(28, 'impuestos.create', 'Impuestos Create', 'Permite ejecutar la accion impuestos create en el sistema.', 'impuestos', 1, 1),
(29, 'impuestos.update', 'Impuestos Update', 'Permite ejecutar la accion impuestos update en el sistema.', 'impuestos', 1, 1),
(30, 'impuestos.delete', 'Impuestos Delete', 'Permite ejecutar la accion impuestos delete en el sistema.', 'impuestos', 1, 1),
(31, 'inventario.ajuste', 'Inventario Ajuste', 'Permite ejecutar la accion inventario ajuste en el sistema.', 'inventario', 1, 1),
(32, 'inventario.traslado', 'Inventario Traslado', 'Permite ejecutar la accion inventario traslado en el sistema.', 'inventario', 1, 1),
(33, 'inventario.stock.read', 'Inventario Stock Read', 'Permite ejecutar la accion inventario stock read en el sistema.', 'inventario', 1, 1),
(34, 'inventario.movimientos.read', 'Inventario Movimientos Read', 'Permite ejecutar la accion inventario movimientos read en el sistema.', 'inventario', 1, 1),
(35, 'facturas.read', 'Facturas Read', 'Permite ejecutar la accion facturas read en el sistema.', 'facturas', 1, 1),
(36, 'facturas.create', 'Facturas Create', 'Permite ejecutar la accion facturas create en el sistema.', 'facturas', 1, 1),
(37, 'facturas.detalles.create', 'Facturas Detalles Create', 'Permite ejecutar la accion facturas detalles create en el sistema.', 'facturas', 1, 1),
(38, 'facturas.detalles.delete', 'Facturas Detalles Delete', 'Permite ejecutar la accion facturas detalles delete en el sistema.', 'facturas', 1, 1),
(39, 'facturas.confirmar', 'Facturas Confirmar', 'Permite ejecutar la accion facturas confirmar en el sistema.', 'facturas', 1, 1),
(40, 'facturas.anular', 'Facturas Anular', 'Permite ejecutar la accion facturas anular en el sistema.', 'facturas', 1, 1),
(41, 'pagos.create', 'Pagos Create', 'Permite ejecutar la accion pagos create en el sistema.', 'pagos', 1, 1),
(42, 'pagos.read', 'Pagos Read', 'Permite ejecutar la accion pagos read en el sistema.', 'pagos', 1, 1),
(43, 'pagos.readByFactura', 'Pagos ReadByFactura', 'Permite ejecutar la accion pagos readbyfactura en el sistema.', 'pagos', 1, 1),
(44, 'pagos.anular', 'Pagos Anular', 'Permite ejecutar la accion pagos anular en el sistema.', 'pagos', 1, 1),
(45, 'notasCredito.create', 'NotasCredito Create', 'Permite ejecutar la accion notascredito create en el sistema.', 'notasCredito', 1, 1),
(46, 'notasCredito.read', 'NotasCredito Read', 'Permite ejecutar la accion notascredito read en el sistema.', 'notasCredito', 1, 1),
(47, 'notasCredito.readByFactura', 'NotasCredito ReadByFactura', 'Permite ejecutar la accion notascredito readbyfactura en el sistema.', 'notasCredito', 1, 1),
(48, 'notasCredito.anular', 'NotasCredito Anular', 'Permite ejecutar la accion notascredito anular en el sistema.', 'notasCredito', 1, 1),
(49, 'reportes.ventasMensuales', 'Reportes VentasMensuales', 'Permite ejecutar la accion reportes ventasmensuales en el sistema.', 'reportes', 1, 1),
(50, 'reportes.productosTop', 'Reportes ProductosTop', 'Permite ejecutar la accion reportes productostop en el sistema.', 'reportes', 1, 1),
(51, 'reportes.inventario', 'Reportes Inventario', 'Permite ejecutar la accion reportes inventario en el sistema.', 'reportes', 1, 1),
(52, 'reportes.cartera', 'Reportes Cartera', 'Permite ejecutar la accion reportes cartera en el sistema.', 'reportes', 1, 1),
(53, 'reportes.ventasPorCliente', 'Reportes VentasPorCliente', 'Permite ejecutar la accion reportes ventasporcliente en el sistema.', 'reportes', 1, 1),
(54, 'reportes.ventasPorVendedor', 'Reportes VentasPorVendedor', 'Permite ejecutar la accion reportes ventasporvendedor en el sistema.', 'reportes', 1, 1),
(55, 'reportes.ventasDiarias', 'Reportes VentasDiarias', 'Permite ejecutar la accion reportes ventasdiarias en el sistema.', 'reportes', 1, 1),
(56, 'reportes.ventasRango', 'Reportes VentasRango', 'Permite ejecutar la accion reportes ventasrango en el sistema.', 'reportes', 1, 1),
(57, 'reportes.stockBajo', 'Reportes StockBajo', 'Permite ejecutar la accion reportes stockbajo en el sistema.', 'reportes', 1, 1),
(58, 'reportes.valoracion', 'Reportes Valoracion', 'Permite ejecutar la accion reportes valoracion en el sistema.', 'reportes', 1, 1),
(59, 'reportes.clientesTop', 'Reportes ClientesTop', 'Permite ejecutar la accion reportes clientestop en el sistema.', 'reportes', 1, 1),
(60, 'reportes.clientesCartera', 'Reportes ClientesCartera', 'Permite ejecutar la accion reportes clientescartera en el sistema.', 'reportes', 1, 1),
(61, 'reportes.dashboardTotales', 'Reportes DashboardTotales', 'Permite ejecutar la accion reportes dashboardtotales en el sistema.', 'reportes', 1, 1),
(62, 'reportes.dashboard', 'Reportes Dashboard', 'Permite ejecutar la accion reportes dashboard en el sistema.', 'reportes', 1, 1),
(63, 'reportes.cierre', 'Reportes Cierre', 'Permite ejecutar la accion reportes cierre en el sistema.', 'reportes', 1, 1),
(64, 'reportes.facturas', 'Reportes Facturas', 'Permite ejecutar la accion reportes facturas en el sistema.', 'reportes', 1, 1),
(65, 'reportes.stock', 'Reportes Stock', 'Permite ejecutar la accion reportes stock en el sistema.', 'reportes', 1, 1),
(66, 'reportes.auditoria', 'Reportes Auditoria', 'Permite ejecutar la accion reportes auditoria en el sistema.', 'reportes', 1, 1),
(67, 'cierre.create', 'Cierre Create', 'Permite ejecutar la accion cierre create en el sistema.', 'cierre', 1, 1),
(68, 'cierre.read', 'Cierre Read', 'Permite ejecutar la accion cierre read en el sistema.', 'cierre', 1, 1),
(69, 'cierre.anular', 'Cierre Anular', 'Permite ejecutar la accion cierre anular en el sistema.', 'cierre', 1, 1),
(70, 'proveedores.read', 'Proveedores Read', 'Permite ejecutar la accion proveedores read en el sistema.', 'proveedores', 1, 1),
(71, 'proveedores.create', 'Proveedores Create', 'Permite ejecutar la accion proveedores create en el sistema.', 'proveedores', 1, 1),
(72, 'proveedores.update', 'Proveedores Update', 'Permite ejecutar la accion proveedores update en el sistema.', 'proveedores', 1, 1),
(73, 'proveedores.delete', 'Proveedores Delete', 'Permite ejecutar la accion proveedores delete en el sistema.', 'proveedores', 1, 1);

INSERT INTO rol_permiso (id, rol_id, permiso_id) VALUES
(1, 2, 1), (2, 4, 1), (3, 2, 2), (4, 2, 3), (5, 2, 4), (6, 2, 5), (7, 4, 5), (8, 2, 6),
(9, 2, 7), (10, 2, 8), (11, 2, 9), (12, 4, 9), (13, 2, 10), (14, 2, 11), (15, 2, 12), (16, 2, 13),
(17, 4, 13), (18, 2, 14), (19, 2, 15), (20, 3, 15), (21, 4, 15), (22, 5, 15), (23, 2, 16), (24, 3, 16),
(25, 2, 17), (26, 2, 18), (27, 2, 19), (28, 3, 19), (29, 4, 19), (30, 5, 19), (31, 2, 20), (32, 2, 21),
(33, 2, 22), (34, 2, 23), (35, 3, 23), (36, 4, 23), (37, 5, 23), (38, 2, 24), (39, 2, 25), (40, 2, 26),
(41, 2, 27), (42, 4, 27), (43, 5, 27), (44, 2, 28), (45, 5, 28), (46, 2, 29), (47, 5, 29), (48, 2, 30),
(49, 5, 30), (50, 2, 31), (51, 2, 32), (52, 2, 33), (53, 3, 33), (54, 4, 33), (55, 2, 34), (56, 4, 34),
(57, 2, 35), (58, 3, 35), (59, 4, 35), (60, 5, 35), (61, 2, 36), (62, 3, 36), (63, 2, 37), (64, 3, 37),
(65, 2, 38), (66, 3, 38), (67, 2, 39), (68, 3, 39), (69, 2, 40), (70, 2, 41), (71, 3, 41), (72, 2, 42),
(73, 3, 42), (74, 4, 42), (75, 5, 42), (76, 2, 43), (77, 3, 43), (78, 4, 43), (79, 5, 43), (80, 2, 44),
(81, 2, 45), (82, 2, 46), (83, 4, 46), (84, 5, 46), (85, 2, 47), (86, 4, 47), (87, 5, 47), (88, 2, 48),
(89, 2, 49), (90, 4, 49), (91, 5, 49), (92, 2, 50), (93, 4, 50), (94, 3, 50), (95, 5, 50), (96, 2, 51),
(97, 4, 51), (98, 5, 51), (99, 2, 52), (100, 4, 52), (101, 5, 52), (102, 2, 53), (103, 5, 53), (104, 2, 54),
(105, 5, 54), (106, 2, 55), (107, 5, 55), (108, 2, 56), (109, 5, 56), (110, 2, 57), (111, 5, 57), (112, 2, 58),
(113, 5, 58), (114, 2, 59), (115, 5, 59), (116, 2, 60), (117, 5, 60), (118, 2, 61), (119, 5, 61), (120, 2, 62),
(121, 4, 62), (122, 5, 62), (123, 2, 63), (124, 4, 63), (125, 5, 63), (126, 2, 64), (127, 4, 64), (128, 3, 64),
(129, 5, 64), (130, 2, 65), (131, 4, 65), (132, 3, 65), (133, 2, 66), (134, 4, 66), (135, 1, 67), (136, 2, 67),
(137, 2, 68), (138, 4, 68), (139, 5, 68), (140, 2, 69), (141, 2, 70), (142, 4, 70), (143, 5, 70), (144, 2, 71),
(145, 5, 71), (146, 2, 72), (147, 5, 72), (148, 2, 73);

INSERT INTO usuario_rol (id, usuario_id, rol_id, es_principal) VALUES
(1, 1, 1, 1),
(2, 1, 2, 0),
(3, 2, 2, 1),
(4, 3, 4, 1),
(5, 4, 5, 1),
(6, 5, 3, 1);

-- ------------------------------------------------------------
-- IMPUESTOS
-- ------------------------------------------------------------
INSERT INTO impuesto (id, nombre, porcentaje, activo) VALUES
(1, 'IVA 19%', 19.00, 1),
(2, 'IVA 5%', 5.00, 1),
(3, 'EXENTO 0%', 0.00, 1);

-- ------------------------------------------------------------
-- PROVEEDORES DEL SECTOR ELECTRICO
-- ------------------------------------------------------------
INSERT INTO proveedor (
  id, nombre, tipo_documento, numero_documento, dv, email, telefono, direccion, ciudad,
  plazo_pago, banco, tipo_cuenta, numero_cuenta, nombre_asesor, telefono_asesor, categoria, dias_pedido, activo
) VALUES
(1, 'Procables SAS', 'NIT', '860014688', 1, 'ventas@procables.com.co', '6014870100', 'Carrera 68D # 17-80', 'Bogota D.C.', 30, 'Bancolombia', 'CORRIENTE', '2309987711', 'Julian Medina', '3105501101', 'INSUMOS', 'Lunes, Jueves', 1),
(2, 'Legrand Colombia SAS', 'NIT', '800123456', 4, 'proyectos@legrand.com.co', '6017490202', 'Calle 90 # 19-41', 'Bogota D.C.', 45, 'Davivienda', 'CORRIENTE', '9044001122', 'Martha Sierra', '3105501102', 'TECNOLOGIA', 'Martes, Viernes', 1),
(3, 'Signify Colombia SAS', 'NIT', '900852741', 6, 'iluminacion@signify.com', '6017446060', 'Autopista Norte # 114-44', 'Bogota D.C.', 30, 'BBVA', 'AHORROS', '7722004455', 'Daniel Becerra', '3105501103', 'TECNOLOGIA', 'Miercoles', 1),
(4, 'Luminex Distribuciones SAS', 'NIT', '901205478', 8, 'comercial@luminex.co', '6046044400', 'Carrera 48 # 32B Sur-139', 'Medellin', 30, 'Bancolombia', 'AHORROS', '4411778899', 'Paula Echeverri', '3105501104', 'INSUMOS', 'Lunes, Miercoles', 1),
(5, 'Halux Equipos Electricos SAS', 'NIT', '901334455', 2, 'ventas@halux.co', '6053567700', 'Via 40 # 69-125', 'Barranquilla', 60, 'Banco de Bogota', 'CORRIENTE', '8001122334', 'Ricardo Pumarejo', '3105501105', 'INSUMOS', 'Jueves', 1);

-- ------------------------------------------------------------
-- CLIENTES CON ESCENARIOS REALES
-- ------------------------------------------------------------
INSERT INTO cliente (
  id, tipo_documento, numero_documento, dv, nombre, email, telefono, direccion, ciudad, activo
) VALUES
(1, 'NIT', '901118881', 5, 'Ingenieria Electrica Andina SAS', 'compras@ieandina.co', '6013224401', 'Calle 63 # 24-18', 'Bogota D.C.', 1),
(2, 'NIT', '901208990', 7, 'Constructora Horizonte SAS', 'tesoreria@horizonte.co', '6013224402', 'Carrera 45 # 103-12', 'Bogota D.C.', 1),
(3, 'CC', '1032456789', NULL, 'Laura Sanchez', 'laura.sanchez@email.com', '3125001201', 'Carrera 18 # 112-31', 'Bogota D.C.', 1),
(4, 'NIT', '890998877', 9, 'Hotel Bahia Norte SAS', 'mantenimiento@bahianorte.com', '6053224404', 'Via 40 # 75-33', 'Barranquilla', 1),
(5, 'CC', '79451236', NULL, 'Miguel Torres', 'miguel.torres@email.com', '3114008805', 'Calle 8 # 14-92', 'Cali', 1),
(6, 'NIT', '900445566', 4, 'Clinica Santa Aurora SAS', 'infraestructura@santaaurora.com', '6043224406', 'Carrera 70 # 48-21', 'Medellin', 1),
(7, 'NIT', '901778899', 3, 'Electroservicios del Caribe SAS', 'operaciones@electrocaribe.co', '6053224407', 'Calle 30 # 8-77', 'Barranquilla', 1),
(8, 'CC', '1004123456', NULL, 'Natalia Pena', 'natalia.pena@email.com', '3007004418', 'Carrera 44 # 5B-19', 'Cali', 1),
(9, 'NIT', '901990011', 1, 'TecnoRedes Integrales SAS', 'contacto@tecnoredes.co', '6013224409', 'Autopista Norte # 127-60', 'Bogota D.C.', 0),
(10, 'CC', '80224567', NULL, 'Juan Camilo Rojas', 'juan.rojas@email.com', '3108827710', 'Circular 72 # 39-15', 'Medellin', 1);

-- ------------------------------------------------------------
-- PRODUCTOS ELECTRICOS CON REFERENCIA DE MERCADO
-- ------------------------------------------------------------
INSERT INTO producto (
  id, nombre, descripcion, sku, categoria, precio, precio_compra, precio_venta, stock_actual, stock_minimo, impuesto_id, usuario_id, activo
) VALUES
(1, 'Cable THHN 12 AWG Negro x 1 m', 'Conductor de cobre aislado para instalaciones internas.', 'ELE-CAB-001', 'Conductores', 7100, 5600, 7100, 0, 40, 1, 2, 1),
(2, 'Cable THHN 10 AWG Blanco x 1 m', 'Conductor para circuitos de mayor capacidad.', 'ELE-CAB-002', 'Conductores', 8000, 6400, 8000, 0, 35, 1, 2, 1),
(3, 'Alambre Electrico #14 Azul x 20 m', 'Rollo para instalaciones residenciales y comerciales.', 'ELE-CAB-003', 'Conductores', 61900, 49500, 61900, 0, 10, 1, 2, 1),
(4, 'Cable Encauchetado 2x14 x 50 m', 'Cable flexible para extensiones y conexiones expuestas.', 'ELE-CAB-004', 'Conductores', 189900, 152000, 189900, 0, 8, 1, 2, 1),
(5, 'Interruptor Sencillo 10A Blanco', 'Interruptor de sobreponer para uso residencial.', 'ELE-INT-001', 'Interruptores', 7900, 5900, 7900, 0, 20, 1, 2, 1),
(6, 'Interruptor Doble 10A Blanco', 'Mecanismo de dos teclas para control independiente.', 'ELE-INT-002', 'Interruptores', 11900, 8900, 11900, 0, 18, 1, 2, 1),
(7, 'Tomacorriente Doble Polo a Tierra', 'Toma residencial con borne de tierra.', 'ELE-TOM-001', 'Tomacorrientes', 12900, 9900, 12900, 0, 18, 1, 2, 1),
(8, 'Tomacorriente GFCI 15A', 'Proteccion diferencial para zonas humedas.', 'ELE-TOM-002', 'Tomacorrientes', 54900, 43900, 54900, 0, 6, 1, 2, 1),
(9, 'Breaker Monopolar 20A', 'Proteccion termomagnetica para circuitos derivados.', 'ELE-BRK-001', 'Proteccion', 19900, 15900, 19900, 0, 15, 1, 2, 1),
(10, 'Breaker Bipolar 30A', 'Proteccion para cargas especiales bifasicas.', 'ELE-BRK-002', 'Proteccion', 35900, 28700, 35900, 0, 10, 1, 2, 1),
(11, 'Tablero Monofasico 6 Circuitos', 'Tablero enchufable para distribucion residencial.', 'ELE-TAB-001', 'Tableros', 39900, 31900, 39900, 0, 6, 1, 2, 1),
(12, 'Caja 5800 Galvanizada', 'Caja metalica para salida de iluminacion.', 'ELE-CAJ-001', 'Cajas Electricas', 7900, 6200, 7900, 0, 20, 1, 2, 1),
(13, 'Caja 4x2 Plastica', 'Caja para tomas e interruptores. Producto exento para fines de demostracion fiscal.', 'ELE-CAJ-002', 'Cajas Electricas', 3200, 2300, 3200, 0, 25, 3, 2, 1),
(14, 'Canaleta PVC 20x12 mm x 2 m', 'Canalizacion superficial para oficinas y vivienda.', 'ELE-CAN-001', 'Canalizacion', 12900, 9900, 12900, 0, 12, 1, 2, 1),
(15, 'Cinta Aislante Negra 18 mm x 20 m', 'Accesorio de terminacion y aislamiento electrico.', 'ELE-ACC-001', 'Accesorios', 6500, 4800, 6500, 0, 30, 1, 2, 1),
(16, 'Panel LED Empotrar 18W', 'Luminaria LED cuadrada para oficinas y comercio.', 'ELE-LED-001', 'Iluminacion', 34900, 26900, 34900, 0, 8, 2, 2, 1),
(17, 'Bombillo LED 9W Luz Fria', 'Bombillo LED residencial base E27.', 'ELE-LED-002', 'Iluminacion', 5200, 3900, 5200, 0, 40, 1, 2, 1),
(18, 'Reflector LED 50W IP65', 'Reflector para exteriores y seguridad perimetral.', 'ELE-LED-003', 'Iluminacion', 44900, 34900, 44900, 0, 4, 1, 2, 1),
(19, 'Tubo LED T8 18W 1.2 m', 'Tubo LED para oficinas y bodegas.', 'ELE-LED-004', 'Iluminacion', 16900, 12900, 16900, 0, 10, 2, 2, 1),
(20, 'Multitoma 6 Salidas con Supresor', 'Proteccion basica para estaciones de trabajo.', 'ELE-ACC-002', 'Accesorios', 38900, 29900, 38900, 0, 6, 1, 2, 1);

INSERT INTO producto_stock (producto_id, almacen_id, cantidad, stock_minimo, stock_maximo) VALUES
(1, 1, 220, 40, 400), (2, 1, 160, 35, 280), (3, 1, 18, 10, 40), (4, 1, 24, 8, 40),
(5, 1, 90, 20, 160), (6, 1, 60, 18, 120), (7, 1, 85, 18, 150), (8, 1, 12, 6, 20),
(9, 1, 60, 15, 120), (10, 1, 22, 10, 40), (11, 1, 5, 6, 20), (12, 1, 60, 20, 120),
(13, 1, 110, 25, 180), (14, 1, 55, 12, 100), (15, 1, 96, 30, 180), (16, 1, 25, 8, 40),
(17, 1, 140, 40, 260), (18, 1, 2, 4, 18), (19, 1, 48, 10, 90), (20, 1, 18, 6, 30),
(1, 2, 90, 20, 160), (5, 2, 45, 12, 80), (7, 2, 50, 12, 90), (9, 2, 28, 8, 50),
(11, 2, 8, 3, 15), (17, 2, 80, 20, 140), (19, 2, 20, 6, 40), (20, 2, 10, 4, 20),
(2, 3, 70, 15, 120), (4, 3, 10, 4, 18), (6, 3, 30, 8, 60), (10, 3, 15, 5, 25),
(12, 3, 35, 10, 60), (16, 3, 14, 5, 25), (18, 3, 4, 2, 8), (19, 3, 14, 4, 28),
(1, 4, 65, 15, 110), (3, 4, 8, 4, 16), (8, 4, 6, 2, 10), (14, 4, 22, 6, 40),
(15, 4, 40, 10, 80), (17, 4, 55, 15, 100), (18, 4, 5, 2, 10), (20, 4, 12, 4, 24),
(2, 5, 55, 12, 90), (7, 5, 24, 8, 40), (9, 5, 16, 5, 28), (10, 5, 10, 4, 18),
(11, 5, 4, 2, 10), (16, 5, 9, 3, 18), (19, 5, 12, 4, 20), (20, 5, 8, 3, 16);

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
  ),
  p.precio = p.precio_venta;

-- ------------------------------------------------------------
-- SESIONES DE CAJA HISTORICAS CERRADAS
-- ------------------------------------------------------------
INSERT INTO sesion_caja (
  id, usuario_id, monto_apertura, monto_cierre, monto_ventas_esperado, estado, fecha_apertura, fecha_cierre, notas
) VALUES
(1, 5, 300000.00, 467314.00, 508368.00, 'CERRADA', CONCAT(@fecha_f2, ' 07:45:00'), CONCAT(@fecha_f2, ' 18:10:00'), 'Sesion cerrada con recaudo fisico conciliado.'),
(2, 5, 250000.00, 250000.00, 762510.00, 'CERRADA', CONCAT(@fecha_f4, ' 08:00:00'), CONCAT(@fecha_f4, ' 17:45:00'), 'Sesion administrativa con predominio de pagos electronicos.'),
(3, 5, 280000.00, 280000.00, 542997.00, 'CERRADA', CONCAT(@fecha_f6, ' 08:05:00'), CONCAT(@fecha_f6, ' 18:05:00'), 'Sesion cerrada sin diferencias.'),
(4, 5, 350000.00, 450000.00, 636822.00, 'CERRADA', CONCAT(@fecha_f8, ' 08:10:00'), CONCAT(@fecha_f8, ' 18:20:00'), 'Sesion cerrada con recaudo en efectivo controlado.');

-- ------------------------------------------------------------
-- FACTURAS, DETALLES Y PAGOS
-- ------------------------------------------------------------
INSERT INTO factura (
  id, numero, fecha_emision, cliente_id, usuario_id, sesion_caja_id,
  subtotal, impuesto_total, total, estado, es_pos, creado_en, tiene_nota_credito
) VALUES
(1, 'FAC-1201', @fecha_f1, 1, 5, 1, 286600.00, 54454.00, 341054.00, 'PAGADA', 0, CONCAT(@fecha_f1, ' 10:15:00'), 0),
(2, 'FAC-1202', @fecha_f2, 4, 5, 1, 140600.00, 26714.00, 167314.00, 'PAGADA', 1, CONCAT(@fecha_f2, ' 11:00:00'), 0),
(3, 'FAC-1203', @fecha_f3, 2, 5, 2, 321300.00, 61047.00, 382347.00, 'CONFIRMADA', 0, CONCAT(@fecha_f3, ' 09:40:00'), 0),
(4, 'FAC-1204', @fecha_f4, 6, 5, 2, 344100.00, 36063.00, 380163.00, 'EMITIDA', 0, CONCAT(@fecha_f4, ' 15:30:00'), 0),
(5, 'FAC-1205', @fecha_f5, 5, 5, 3, 190900.00, 36271.00, 227171.00, 'PAGADA', 0, CONCAT(@fecha_f5, ' 10:05:00'), 1),
(6, 'FAC-1206', @fecha_f6, 7, 5, 3, 265400.00, 50426.00, 315826.00, 'PAGADA', 0, CONCAT(@fecha_f6, ' 14:10:00'), 1),
(7, 'FAC-1207', @fecha_f7, 9, 2, NULL, 150800.00, 28652.00, 179452.00, 'ANULADA', 0, CONCAT(@fecha_f7, ' 16:20:00'), 0),
(8, 'FAC-1208', @fecha_f8, 1, 5, 4, 393000.00, 51010.00, 444010.00, 'PAGADA', 0, CONCAT(@fecha_f8, ' 12:45:00'), 0),
(9, 'FAC-1209', @fecha_f9, 10, 5, 4, 174800.00, 18012.00, 192812.00, 'CONFIRMADA', 1, CONCAT(@fecha_f9, ' 17:35:00'), 0);

INSERT INTO detalle_factura (
  factura_id, producto_id, almacen_id, cantidad, precio_unitario, impuesto_porcentaje, total_linea, creado_en
) VALUES
(1, 1, 1, 20.00, 7100.00, 19.00, 168980.00, CONCAT(@fecha_f1, ' 10:16:00')),
(1, 9, 1, 4.00, 19900.00, 19.00, 94724.00, CONCAT(@fecha_f1, ' 10:16:00')),
(1, 15, 1, 10.00, 6500.00, 19.00, 77350.00, CONCAT(@fecha_f1, ' 10:16:00')),
(2, 5, 1, 8.00, 7900.00, 19.00, 75208.00, CONCAT(@fecha_f2, ' 11:01:00')),
(2, 7, 1, 6.00, 12900.00, 19.00, 92106.00, CONCAT(@fecha_f2, ' 11:01:00')),
(3, 4, 1, 1.00, 189900.00, 19.00, 225981.00, CONCAT(@fecha_f3, ' 09:41:00')),
(3, 11, 1, 2.00, 39900.00, 19.00, 94962.00, CONCAT(@fecha_f3, ' 09:41:00')),
(3, 14, 1, 4.00, 12900.00, 19.00, 61404.00, CONCAT(@fecha_f3, ' 09:41:00')),
(4, 16, 1, 6.00, 34900.00, 5.00, 219870.00, CONCAT(@fecha_f4, ' 15:31:00')),
(4, 18, 1, 3.00, 44900.00, 19.00, 160293.00, CONCAT(@fecha_f4, ' 15:31:00')),
(5, 3, 1, 2.00, 61900.00, 19.00, 147322.00, CONCAT(@fecha_f5, ' 10:06:00')),
(5, 6, 1, 4.00, 11900.00, 19.00, 56644.00, CONCAT(@fecha_f5, ' 10:06:00')),
(5, 15, 1, 3.00, 6500.00, 19.00, 23205.00, CONCAT(@fecha_f5, ' 10:06:00')),
(6, 8, 2, 2.00, 54900.00, 19.00, 130662.00, CONCAT(@fecha_f6, ' 14:11:00')),
(6, 20, 2, 4.00, 38900.00, 19.00, 185164.00, CONCAT(@fecha_f6, ' 14:11:00')),
(7, 10, 3, 2.00, 35900.00, 19.00, 85442.00, CONCAT(@fecha_f7, ' 16:21:00')),
(7, 12, 3, 10.00, 7900.00, 19.00, 94010.00, CONCAT(@fecha_f7, ' 16:21:00')),
(8, 2, 1, 15.00, 8000.00, 19.00, 142800.00, CONCAT(@fecha_f8, ' 12:46:00')),
(8, 17, 1, 20.00, 5200.00, 19.00, 123760.00, CONCAT(@fecha_f8, ' 12:46:00')),
(8, 19, 1, 10.00, 16900.00, 5.00, 177450.00, CONCAT(@fecha_f8, ' 12:46:00')),
(9, 13, 1, 25.00, 3200.00, 0.00, 80000.00, CONCAT(@fecha_f9, ' 17:36:00')),
(9, 5, 1, 12.00, 7900.00, 19.00, 112812.00, CONCAT(@fecha_f9, ' 17:36:00'));

INSERT INTO pago (
  id, factura_id, monto, metodo_pago, usuario_id, created_at, estado
) VALUES
(1, 1, 341054.00, 'TRANSFERENCIA', 5, CONCAT(@fecha_f1, ' 10:40:00'), 'ACTIVO'),
(2, 2, 167314.00, 'EFECTIVO', 5, CONCAT(@fecha_f2, ' 11:20:00'), 'ACTIVO'),
(3, 3, 200000.00, 'TRANSFERENCIA', 5, CONCAT(@fecha_f3, ' 10:05:00'), 'ACTIVO'),
(4, 5, 227171.00, 'NEQUI', 5, CONCAT(@fecha_f5, ' 10:25:00'), 'ACTIVO'),
(5, 6, 315826.00, 'TARJETA', 5, CONCAT(@fecha_f6, ' 14:30:00'), 'ACTIVO'),
(6, 8, 444010.00, 'TRANSFERENCIA', 5, CONCAT(@fecha_f8, ' 13:05:00'), 'ACTIVO'),
(7, 9, 100000.00, 'EFECTIVO', 5, CONCAT(@fecha_f9, ' 17:50:00'), 'ACTIVO');

-- ------------------------------------------------------------
-- NOTAS CREDITO Y SALDOS A FAVOR
-- ------------------------------------------------------------
INSERT INTO nota_credito (
  id, factura_id, usuario_id, motivo, monto, fecha, total, estado
) VALUES
(1, 5, 2, 'Devolucion de mercancia', 73661.00, CONCAT(@fecha_f5, ' 15:30:00'), 73661.00, 'ACTIVA'),
(2, 6, 2, 'Descuento concedido', 46291.00, CONCAT(@fecha_f6, ' 16:20:00'), 46291.00, 'ACTIVA');

INSERT INTO detalle_nota_credito (
  id, nota_credito_id, producto_id, almacen_id, cantidad, precio_unitario, impuesto_porcentaje, total_linea, creado_en
) VALUES
(1, 1, 3, 1, 1.00, 61900.00, 19.00, 73661.00, CONCAT(@fecha_f5, ' 15:31:00')),
(2, 2, 20, 2, 1.00, 38900.00, 19.00, 46291.00, CONCAT(@fecha_f6, ' 16:21:00'));

INSERT INTO cliente_saldo_favor (
  id, cliente_id, factura_id, nota_credito_id, monto, saldo_disponible, estado, creado_en, actualizado_en
) VALUES
(1, 5, 5, 1, 73661.00, 73661.00, 'ACTIVO', CONCAT(@fecha_f5, ' 15:32:00'), CONCAT(@fecha_f5, ' 15:32:00')),
(2, 7, 6, 2, 46291.00, 0.00, 'APLICADO', CONCAT(@fecha_f6, ' 16:22:00'), CONCAT(@fecha_f6, ' 17:00:00'));

UPDATE factura SET tiene_nota_credito = 1 WHERE id IN (5, 6);

-- ------------------------------------------------------------
-- MOVIMIENTOS DE INVENTARIO
-- ------------------------------------------------------------
INSERT INTO movimiento_inventario (
  producto_id, almacen_id, usuario_id, tipo, tipo_movimiento, cantidad, stock_anterior, stock_nuevo, motivo, referencia, creado_en
) VALUES
(1, 1, 2, 'ENTRADA', 'CARGA_INICIAL', 220.00, 0.00, 220.00, 'Inventario inicial Bogota Centro', 'INI-CAB-12', CONCAT(@periodo_prev2_inicio, ' 08:00:00')),
(4, 1, 2, 'ENTRADA', 'CARGA_INICIAL', 24.00, 0.00, 24.00, 'Inventario inicial conductores especiales', 'INI-ENC-50', CONCAT(@periodo_prev2_inicio, ' 08:15:00')),
(11, 1, 2, 'ENTRADA', 'CARGA_INICIAL', 5.00, 0.00, 5.00, 'Inventario inicial tableros', 'INI-TAB-6', CONCAT(@periodo_prev2_inicio, ' 08:20:00')),
(17, 1, 2, 'ENTRADA', 'CARGA_INICIAL', 140.00, 0.00, 140.00, 'Inventario inicial iluminacion', 'INI-BOM-9W', CONCAT(@periodo_prev2_inicio, ' 08:30:00')),
(18, 1, 2, 'AJUSTE', 'AJUSTE_STOCK', 2.00, 4.00, 2.00, 'Producto agotandose por demostraciones internas', 'AJU-REF-50W', CONCAT(@fecha_f4, ' 09:10:00')),
(11, 5, 2, 'TRASLADO', 'TRASLADO_ENTRADA', 4.00, 0.00, 4.00, 'Traslado a Barranquilla para apertura comercial', 'TRS-TAB-001', CONCAT(@fecha_f3, ' 07:50:00')),
(11, 1, 2, 'TRASLADO', 'TRASLADO_SALIDA', 4.00, 9.00, 5.00, 'Traslado a Barranquilla para apertura comercial', 'TRS-TAB-001', CONCAT(@fecha_f3, ' 07:50:00')),
(3, 1, 2, 'ENTRADA', 'DEVOLUCION_NC', 1.00, 17.00, 18.00, 'Ingreso por nota credito cliente Miguel Torres', 'NC-0001', CONCAT(@fecha_f5, ' 15:33:00')),
(20, 2, 2, 'ENTRADA', 'DEVOLUCION_NC', 1.00, 9.00, 10.00, 'Ingreso por nota credito Electroservicios del Caribe', 'NC-0002', CONCAT(@fecha_f6, ' 16:23:00')),
(5, 1, 5, 'SALIDA', 'VENTA', 12.00, 102.00, 90.00, 'Venta POS a Juan Camilo Rojas', 'FAC-1209', CONCAT(@fecha_f9, ' 17:40:00')),
(13, 1, 5, 'SALIDA', 'VENTA', 25.00, 135.00, 110.00, 'Venta POS a Juan Camilo Rojas', 'FAC-1209', CONCAT(@fecha_f9, ' 17:40:00')),
(8, 2, 5, 'SALIDA', 'VENTA', 2.00, 12.00, 10.00, 'Factura comercial Electroservicios del Caribe', 'FAC-1206', CONCAT(@fecha_f6, ' 14:15:00')),
(20, 2, 5, 'SALIDA', 'VENTA', 4.00, 14.00, 10.00, 'Factura comercial Electroservicios del Caribe', 'FAC-1206', CONCAT(@fecha_f6, ' 14:15:00')),
(16, 1, 5, 'SALIDA', 'VENTA', 6.00, 31.00, 25.00, 'Factura Clinica Santa Aurora', 'FAC-1204', CONCAT(@fecha_f4, ' 15:35:00')),
(18, 1, 5, 'SALIDA', 'VENTA', 3.00, 5.00, 2.00, 'Factura Clinica Santa Aurora', 'FAC-1204', CONCAT(@fecha_f4, ' 15:35:00'));

-- ------------------------------------------------------------
-- CIERRES MENSUALES E HISTORIAL
-- ------------------------------------------------------------
INSERT INTO cierre_mensual (
  id, anio, mes, total_ventas, total_costos, total_impuestos, utilidad_bruta, cerrado_por, estado, creado_en
) VALUES
(1, YEAR(@periodo_prev2_inicio), MONTH(@periodo_prev2_inicio), 2184500.00, 1389500.00, 349000.00, 446000.00, 4, 'CERRADO', CONCAT(@periodo_prev2_fin, ' 18:30:00')),
(2, YEAR(@periodo_prev_inicio), MONTH(@periodo_prev_inicio), 508368.00, 330200.00, 81168.00, 97000.00, 4, 'CERRADO', CONCAT(@periodo_prev_fin, ' 18:40:00'));

INSERT INTO historial_cierres (
  id, cierre_mensual_id, anio, mes, periodo_desde, periodo_hasta,
  ingresos_reales, ventas_totales, total_facturado, total_notas_credito, impuestos_recaudados,
  impuestos_detalle, pendientes_borrador, pendientes_pendiente, total_facturas, cerrado_por, creado_en
) VALUES
(
  1,
  1,
  YEAR(@periodo_prev2_inicio),
  MONTH(@periodo_prev2_inicio),
  @periodo_prev2_inicio,
  @periodo_prev2_fin,
  2010000.00,
  2184500.00,
  2184500.00,
  86500.00,
  349000.00,
  JSON_ARRAY(
    JSON_OBJECT('tarifa', 19, 'base_gravable', 1468421.00, 'impuesto_neto', 279000.00),
    JSON_OBJECT('tarifa', 5, 'base_gravable', 1400000.00, 'impuesto_neto', 70000.00)
  ),
  0,
  1,
  12,
  4,
  CONCAT(@periodo_prev2_fin, ' 18:32:00')
),
(
  2,
  2,
  YEAR(@periodo_prev_inicio),
  MONTH(@periodo_prev_inicio),
  @periodo_prev_inicio,
  @periodo_prev_fin,
  508368.00,
  508368.00,
  508368.00,
  0.00,
  81168.00,
  JSON_ARRAY(
    JSON_OBJECT('tarifa', 19, 'base_gravable', 427200.00, 'impuesto_neto', 81168.00)
  ),
  0,
  0,
  2,
  4,
  CONCAT(@periodo_prev_fin, ' 18:41:00')
);

INSERT INTO kpi_mensual (
  id, anio, mes, total_facturas, ingresos_brutos, impuestos_recaudados, ingresos_netos, utilidad_real, creado_en
) VALUES
(1, YEAR(@periodo_prev2_inicio), MONTH(@periodo_prev2_inicio), 12, 2184500.00, 349000.00, 1835500.00, 446000.00, CONCAT(@periodo_prev2_fin, ' 18:35:00')),
(2, YEAR(@periodo_prev_inicio), MONTH(@periodo_prev_inicio), 2, 508368.00, 81168.00, 427200.00, 97000.00, CONCAT(@periodo_prev_fin, ' 18:43:00')),
(3, YEAR(@hoy), MONTH(@hoy), 6, 1942329.00, 252829.00, 1689500.00, 487600.00, CONCAT(@hoy, ' 08:30:00'));

-- ------------------------------------------------------------
-- AUDITORIA HISTORICA
-- ------------------------------------------------------------
INSERT INTO reporte_historico (
  id, accion, entidad, entidad_id, tipo_reporte, descripcion, usuario_id, fecha_generado, contenido_json
) VALUES
(1, 'SECURITY_SYNC', 'auth', 1, 'seguridad', 'Catalogo inicial de roles y permisos sincronizado.', 1, CONCAT(@periodo_prev2_inicio, ' 09:00:00'), JSON_OBJECT('roles', 5, 'permisos', 73)),
(2, 'CREAR', 'proveedor', 1, 'catalogo', 'Se registro proveedor Procables SAS.', 2, CONCAT(@periodo_prev2_inicio, ' 09:10:00'), JSON_OBJECT('proveedor', 'Procables SAS')),
(3, 'CARGA_INICIAL', 'inventario', 1, 'inventario', 'Inventario inicial cargado para almacenes regionales.', 2, CONCAT(@periodo_prev2_inicio, ' 09:20:00'), JSON_OBJECT('almacenes', 5, 'productos', 20)),
(4, 'EMITIR', 'factura', 1, 'facturacion', 'Factura comercial emitida para Ingenieria Electrica Andina SAS.', 5, CONCAT(@fecha_f1, ' 10:40:00'), JSON_OBJECT('numero', 'FAC-1201', 'estado', 'PAGADA')),
(5, 'RECAUDAR', 'pago', 2, 'tesoreria', 'Pago en efectivo registrado desde caja cerrada.', 5, CONCAT(@fecha_f2, ' 11:20:00'), JSON_OBJECT('factura', 'FAC-1202', 'metodo', 'EFECTIVO', 'monto', 167314.00)),
(6, 'CREAR', 'nota_credito', 1, 'credito', 'Nota credito activa generada por devolucion de mercancia.', 2, CONCAT(@fecha_f5, ' 15:32:00'), JSON_OBJECT('factura', 'FAC-1205', 'saldo_favor', 73661.00)),
(7, 'CERRAR_PERIODO', 'cierre_mensual', 2, 'cierre', 'Cierre contable del periodo anterior ejecutado por contabilidad.', 4, CONCAT(@periodo_prev_fin, ' 18:45:00'), JSON_OBJECT('anio', YEAR(@periodo_prev_inicio), 'mes', MONTH(@periodo_prev_inicio), 'total_ventas', 508368.00)),
(8, 'SECURITY_AUDIT', 'rol_permiso', 135, 'seguridad', 'Revision completa de matriz de permisos protegidos.', 3, CONCAT(@hoy, ' 07:50:00'), JSON_OBJECT('revisado_por', 'Camilo Auditor', 'modulos', 13));
