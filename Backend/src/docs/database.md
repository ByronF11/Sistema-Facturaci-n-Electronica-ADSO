# Documentación de Base de Datos

## 📑 Índice
- [Vision general](#vision-general)
- [Fuentes del esquema](#fuentes-del-esquema)
- [Estructura de artefactos](#estructura-de-artefactos)
- [Modelo de datos](#modelo-de-datos)
- [Tablas principales](#tablas-principales)
- [Relaciones criticas](#relaciones-criticas)
- [Integridad referencial](#integridad-referencial)
- [Reglas de negocio](#reglas-de-negocio)
- [Cierre mensual e integridad contable](#cierre-mensual-e-integridad-contable)
- [Instalacion](#instalacion)

<a id="vision-general"></a>
## 🧾 Vision general
La base de datos del sistema está modelada en MySQL 8 y soporta la operación comercial, la trazabilidad de seguridad, la gestión de inventario y el cierre contable mensual. El diseño combina tablas operativas, tablas de seguridad, tablas financieras, vistas analíticas y rutinas transaccionales.

<a id="fuentes-del-esquema"></a>
## 🗃️ Fuentes del esquema
### Fuente de verdad en backend
- `Backend/src/database/migrations/000_baseline_v5/01_schema.sql`

### Scripts complementarios
- `Backend/src/database/migrations/002_seeds/01_seeds.sql`
- `Backend/src/database/migrations/005_config_cxc/01_plazo_pago_cxc.sql`
- `Backend/src/database/migrations/009_configuracion_sistema/01_configuracion_sistema.sql`
- `Backend/src/database/migrations/010_runtime_routines/01_runtime_routines.sql`

### Scripts de despliegue manual
- `Base de Datos/systemfacturacion_db.sql`
- `Base de Datos/systemfacturacion_db_workbench_v5.sql`

<a id="estructura-de-artefactos"></a>
## 🗂️ Estructura de artefactos
| Archivo / Carpeta | Tipo | Descripción técnica |
| --- | --- | --- |
| `000_baseline_v5/01_schema.sql` | SQL | Esquema consolidado vigente del sistema. |
| `002_seeds/01_seeds.sql` | SQL | Datos funcionales de seguridad, operación y demostración. |
| `005_config_cxc/01_plazo_pago_cxc.sql` | SQL | Configuración adicional de cartera. |
| `009_configuracion_sistema/01_configuracion_sistema.sql` | SQL | Configuración corporativa del sistema. |
| `010_runtime_routines/01_runtime_routines.sql` | SQL | Rutinas de soporte y consistencia en tiempo de ejecución. |

<a id="modelo-de-datos"></a>
## 🧩 Modelo de datos
### Dominios principales
- seguridad y acceso
- catálogos maestros
- operación comercial
- tesorería y cartera
- cierre contable y auditoría

<a id="tablas-principales"></a>
## 📊 Tablas principales

### Seguridad y acceso
#### `usuario`
| Campo | Tipo | Restricciones |
| --- | --- | --- |
| `id` | `int unsigned` | PK, AI |
| `nombre` | `varchar(80)` | NOT NULL |
| `email` | `varchar(120)` | UNIQUE, NOT NULL |
| `contrasena_hash` | `varchar(255)` | NOT NULL |
| `rol` | `enum('superusuario','admin','vendedor','contador','auditor')` | NOT NULL |
| `almacen_id` | `int unsigned` | FK -> `almacen.id`, NULL |
| `activo` | `tinyint` | DEFAULT 1 |
| `refresh_token` | `varchar(255)` | NULL |

#### `rol`
| Campo | Tipo | Restricciones |
| --- | --- | --- |
| `id` | `int unsigned` | PK, AI |
| `codigo` | `varchar(80)` | UNIQUE, NOT NULL |
| `nombre` | `varchar(120)` | NOT NULL |
| `descripcion` | `varchar(255)` | NULL |
| `activo` | `tinyint(1)` | DEFAULT 1 |
| `protegido` | `tinyint(1)` | DEFAULT 0 |

#### `permiso`
| Campo | Tipo | Restricciones |
| --- | --- | --- |
| `id` | `int unsigned` | PK, AI |
| `codigo` | `varchar(120)` | UNIQUE, NOT NULL |
| `nombre` | `varchar(160)` | NOT NULL |
| `descripcion` | `varchar(255)` | NULL |
| `modulo` | `varchar(80)` | INDEX, NOT NULL |
| `activo` | `tinyint(1)` | DEFAULT 1 |
| `protegido` | `tinyint(1)` | DEFAULT 0 |

#### `usuario_rol`
| Campo | Tipo | Restricciones |
| --- | --- | --- |
| `id` | `int unsigned` | PK, AI |
| `usuario_id` | `int unsigned` | FK -> `usuario.id`, CASCADE |
| `rol_id` | `int unsigned` | FK -> `rol.id`, CASCADE |
| `es_principal` | `tinyint(1)` | DEFAULT 0 |

Restricción:
- `UNIQUE (usuario_id, rol_id)`

#### `rol_permiso`
| Campo | Tipo | Restricciones |
| --- | --- | --- |
| `id` | `int unsigned` | PK, AI |
| `rol_id` | `int unsigned` | FK -> `rol.id`, CASCADE |
| `permiso_id` | `int unsigned` | FK -> `permiso.id`, CASCADE |

Restricción:
- `UNIQUE (rol_id, permiso_id)`

### Catálogos maestros
#### `almacen`
| Campo | Tipo | Restricciones |
| --- | --- | --- |
| `id` | `int unsigned` | PK, AI |
| `usuario_id` | `int unsigned` | FK -> `usuario.id`, SET NULL |
| `codigo` | `varchar(30)` | UNIQUE, NOT NULL |
| `nombre` | `varchar(100)` | NOT NULL |
| `ciudad` | `varchar(100)` | NULL |
| `personal` | `json` | NULL |
| `activo` | `tinyint` | DEFAULT 1 |

#### `cliente`
| Campo | Tipo | Restricciones |
| --- | --- | --- |
| `id` | `int unsigned` | PK, AI |
| `tipo_documento` | `enum('NIT','CC','CE','PASAPORTE')` | NOT NULL |
| `numero_documento` | `varchar(20)` | NOT NULL |
| `nombre` | `varchar(80)` | NOT NULL |
| `email` | `varchar(120)` | UNIQUE, NOT NULL |
| `activo` | `tinyint` | DEFAULT 1 |

Restricciones:
- `UNIQUE (tipo_documento, numero_documento)`
- `UNIQUE (email)`

#### `proveedor`
| Campo | Tipo | Restricciones |
| --- | --- | --- |
| `id` | `int unsigned` | PK, AI |
| `nombre` | `varchar(150)` | NOT NULL |
| `tipo_documento` | `enum('NIT','CC','CE','PASAPORTE')` | NOT NULL |
| `numero_documento` | `varchar(20)` | NOT NULL |
| `email` | `varchar(120)` | UNIQUE, NOT NULL |
| `ciudad` | `varchar(100)` | NOT NULL |
| `activo` | `tinyint` | DEFAULT 1 |

#### `impuesto`
| Campo | Tipo | Restricciones |
| --- | --- | --- |
| `id` | `int unsigned` | PK, AI |
| `nombre` | `varchar(80)` | NOT NULL |
| `porcentaje` | `decimal(5,2)` | NOT NULL |
| `clasificacion` | `varchar(40)` | NULL |
| `activo` | `tinyint` | DEFAULT 1 |

#### `producto`
| Campo | Tipo | Restricciones |
| --- | --- | --- |
| `id` | `int unsigned` | PK, AI |
| `nombre` | `varchar(80)` | UNIQUE, NOT NULL |
| `sku` | `varchar(50)` | NULL |
| `categoria` | `varchar(100)` | NULL |
| `precio_compra` | `decimal(14,2)` | DEFAULT 0 |
| `precio_venta` | `decimal(14,2)` | NOT NULL |
| `stock_actual` | `decimal(18,2)` | DEFAULT 0 |
| `stock_minimo` | `decimal(18,2)` | DEFAULT 0 |
| `impuesto_id` | `int unsigned` | FK -> `impuesto.id`, SET NULL |
| `activo` | `tinyint` | DEFAULT 1 |

### Operación comercial y tesorería
#### `sesion_caja`
Representa la apertura y cierre operativo de caja para ventas POS.

#### `producto_stock`
Relaciona stock por producto y almacén.

Restricción:
- `UNIQUE (producto_id, almacen_id)`

#### `movimiento_inventario`
Bitácora de entradas, salidas, ajustes y traslados.

#### `factura`
| Campo | Tipo | Restricciones |
| --- | --- | --- |
| `id` | `int unsigned` | PK, AI |
| `numero` | `varchar(40)` | UNIQUE, NOT NULL |
| `fecha_emision` | `date` | DEFAULT `curdate()` |
| `cliente_id` | `int unsigned` | FK -> `cliente.id`, NOT NULL |
| `usuario_id` | `int unsigned` | FK -> `usuario.id`, NOT NULL |
| `sesion_caja_id` | `int unsigned` | FK -> `sesion_caja.id`, NULL |
| `subtotal` | `decimal(16,2)` | DEFAULT 0 |
| `impuesto_total` | `decimal(16,2)` | DEFAULT 0 |
| `total` | `decimal(16,2)` | DEFAULT 0 |
| `estado` | `enum('BORRADOR','EMITIDA','PAGADA','CONFIRMADA','ANULADA')` | DEFAULT `BORRADOR` |
| `es_pos` | `tinyint(1)` | DEFAULT 0 |
| `tiene_nota_credito` | `tinyint(1)` | DEFAULT 0 |

#### `detalle_factura`
Líneas del documento facturado, con referencia a producto, almacén, cantidad, precio e impuesto aplicado.

#### `pago`
| Campo | Tipo | Restricciones |
| --- | --- | --- |
| `id` | `int unsigned` | PK, AI |
| `factura_id` | `int unsigned` | FK -> `factura.id`, CASCADE |
| `monto` | `decimal(16,2)` | NOT NULL |
| `metodo_pago` | `enum(...)` | NOT NULL |
| `usuario_id` | `int unsigned` | FK -> `usuario.id`, NOT NULL |
| `created_at` | `datetime` | DEFAULT CURRENT_TIMESTAMP |
| `estado` | `enum('ACTIVO','ANULADO')` | DEFAULT `ACTIVO` |

#### `nota_credito`
Cabecera de devoluciones o correcciones financieras aplicadas a una factura.

#### `detalle_nota_credito`
Líneas de producto devuelto o ajustado por nota de crédito.

#### `cliente_saldo_favor`
Saldos a favor del cliente originados por notas de crédito.

### Configuración, cierre y auditoría
#### `configuracion`
Tabla de parámetros funcionales de tipo clave-valor.

#### `configuracion_sistema`
Datos corporativos visibles en frontend y documentos impresos.

#### `cierre_mensual`
Consolidado maestro del periodo.

Restricción:
- `UNIQUE (anio, mes)`

#### `historial_cierres`
Detalle auditable del cierre con impuestos, pendientes y valores consolidados.

Restricción:
- `UNIQUE (cierre_mensual_id)`

#### `kpi_mensual`
Indicadores agregados del periodo.

Restricción:
- `UNIQUE (anio, mes)`

#### `reporte_historico`
Bitácora de auditoría funcional y de seguridad.

#### `migrations`
Control de ejecución del runner de migraciones.

<a id="relaciones-criticas"></a>
## 🔗 Relaciones criticas
### Facturación y cartera
- `cliente (1) -> (N) factura`
- `factura (1) -> (N) detalle_factura`
- `factura (1) -> (N) pago`
- `factura (1) -> (N) nota_credito`

### Inventario
- `producto (1) -> (N) producto_stock`
- `almacen (1) -> (N) producto_stock`
- `producto_stock` se alimenta por `movimiento_inventario`

### Seguridad
- `usuario (N) <-> (N) rol` mediante `usuario_rol`
- `rol (N) <-> (N) permiso` mediante `rol_permiso`

<a id="integridad-referencial"></a>
## 🔐 Integridad referencial
- Las relaciones seguridad-catálogo usan `CASCADE` donde la asignación depende del padre.
- Los vínculos operativos hacia usuarios o almacenes usan `SET NULL` cuando la entidad puede dejar de ser responsable sin destruir el histórico.
- `factura -> pago` usa `CASCADE` para mantener consistencia documental sobre transacciones dependientes.
- `cierre_mensual` bloquea la edición lógica del periodo mediante validaciones de servicio y repositorio.

<a id="reglas-de-negocio"></a>
## 📘 Reglas de negocio
- No se puede registrar una venta o modificar una factura en un periodo contable cerrado.
- No se puede registrar ni anular un pago si el periodo de la factura asociada está cerrado.
- No se puede generar ni anular una nota de crédito si el periodo de la factura está cerrado.
- No se puede cerrar un periodo con documentos bloqueantes en estado `BORRADOR` o `PENDIENTE`.
- No se puede anular una factura pagada; debe utilizarse nota de crédito.
- Un usuario puede tener varios roles mediante `usuario_rol`, pero mantiene un rol histórico principal en `usuario.rol`.

<a id="cierre-mensual-e-integridad-contable"></a>
## 🧾 Cierre mensual e integridad contable
### Flujo de integridad
1. Se calcula resumen del periodo.
2. Se validan pendientes críticos.
3. Se verifica que no exista un cierre oficial previo.
4. Se registra el maestro en `cierre_mensual`.
5. Se persiste el detalle completo en `historial_cierres`.
6. Las operaciones posteriores del mismo periodo quedan bloqueadas mientras el estado sea `CERRADO`.

### Relación entre facturas y recaudos diarios
No existe una tabla llamada `recaudo_diario`. La función de recaudo diario la cumple `pago`.

Relación operativa:
- `factura` registra la obligación comercial
- `pago` registra el recaudo aplicado a dicha obligación
- la cartera se calcula con base en total facturado menos pagos activos y notas de crédito activas

<a id="instalacion"></a>
## 🚀 Instalacion

## 👤 Autoría académica
- Nombre: Biron Florez Fuente
- Tecnología: ANALISIS Y DESARROLLO DE SOFTWARE. ADSO (2977363).
### Desde script SQL
- importar `Base de Datos/systemfacturacion_db.sql`

### Desde backend
```bash
cd Backend
npm run migrate
npm run seed:dev
```
