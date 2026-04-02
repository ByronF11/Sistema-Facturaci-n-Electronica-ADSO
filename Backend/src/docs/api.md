# Documentación de API

## 📑 Índice
- [Vision general](#vision-general)
- [Convenciones](#convenciones)
- [Seguridad](#seguridad)
- [Formato estandar de respuesta](#formato-estandar-de-respuesta)
- [Roles documentados](#roles-documentados)
- [Endpoints por módulo](#endpoints-por-módulo)
- [Pruebas de referencia por endpoint](#pruebas-de-referencia-por-endpoint)

<a id="vision-general"></a>
## 🧾 Vision general
La API expone servicios REST bajo el prefijo canónico `/api`. La capa backend administra autenticación, autorización, validación de entradas, reglas de negocio, auditoría y persistencia en MySQL.

Base URL local:
```text
http://localhost:4000/api
```

<a id="convenciones"></a>
## 📘 Convenciones
- Prefijo canónico: `/api`
- Método HTTP explícito por operación
- Envelope uniforme para respuestas de éxito y error
- Bearer token para rutas protegidas
- Payloads validados en `validator` por módulo

<a id="seguridad"></a>
## 🔐 Seguridad
### Autenticación
- Login mediante `/api/auth/login`
- Refresh token mediante `/api/auth/refresh`
- Perfil autenticado mediante `/api/auth/me`

### Autorización
- Middleware `authenticate`
- Middleware `authorizeAction("modulo.accion")`
- Validación adicional por IP administrativa en rutas sensibles

<a id="formato-estandar-de-respuesta"></a>
## 🧩 Formato estandar de respuesta
### Éxito
```json
{
  "success": true,
  "message": "Operación exitosa",
  "data": {},
  "errors": []
}
```

### Error
```json
{
  "success": false,
  "message": "No se pudo completar la operación",
  "data": null,
  "errors": []
}
```

<a id="roles-documentados"></a>
## 👥 Roles documentados
| Rol | Descripción | Alcance general |
| --- | --- | --- |
| `SUPERUSUARIO` | Gobierno total del sistema. | Todos los módulos. |
| `ADMIN` | Administración integral. | Operación, seguridad parcial, reportes y cierre. |
| `AUDITOR` | Trazabilidad y revisión. | Lectura de seguridad, auditoría y reportes. |
| `CONTADOR` | Operación financiera. | Pagos, cartera, notas de crédito, cierre y reportes. |
| `VENDEDOR` | Operación comercial. | Ventas, facturas, clientes y consulta de stock. |

<a id="endpoints-por-modulo"></a>
## 📡 Endpoints por modulo

### Sistema
| Método | Ruta | Descripción | Parámetros | Códigos |
| --- | --- | --- | --- | --- |
| GET | `/health` | Health check sin prefijo API. | Ninguno | 200 |
| GET | `/api/health` | Health check canónico. | Ninguno | 200 |

### Auth
| Método | Ruta | Descripción | Parámetros | Códigos |
| --- | --- | --- | --- | --- |
| POST | `/api/auth/register` | Registra usuario operativo. | `nombre`, `email`, `password`, `rol` | 201, 400, 403 |
| POST | `/api/auth/login` | Inicia sesión. | `email`, `password` | 200, 400, 401 |
| POST | `/api/auth/refresh` | Renueva token. | `refreshToken` opcional o cookie | 200, 400, 401 |
| POST | `/api/auth/logout` | Cierra sesión. | Cookie o token vigente | 200, 401 |
| GET | `/api/auth/me` | Devuelve perfil autenticado. | Header `Authorization` | 200, 401 |

### Usuarios
| Método | Ruta | Descripción | Parámetros | Códigos |
| --- | --- | --- | --- | --- |
| GET | `/api/usuarios` | Lista usuarios. | `page`, `limit`, filtros | 200, 403 |
| GET | `/api/usuarios/:id` | Detalle de usuario. | `id` | 200, 404 |
| PUT | `/api/usuarios/:id` | Actualiza usuario. | `id`, payload | 200, 400, 404 |
| DELETE | `/api/usuarios/:id` | Inactiva usuario. | `id` | 200, 409 |
| GET | `/api/usuarios/:id/roles` | Roles asignados a usuario. | `id` | 200, 404 |
| GET | `/api/usuarios/:id/acceso-efectivo` | Permisos efectivos. | `id` | 200, 404 |
| POST | `/api/usuarios/:id/roles` | Asigna rol. | `rol_id`, `principal` | 200, 400, 409 |
| DELETE | `/api/usuarios/:id/roles/:rolId` | Retira rol. | `id`, `rolId` | 200, 404, 409 |

### Roles y permisos
| Método | Ruta | Descripción | Parámetros | Códigos |
| --- | --- | --- | --- | --- |
| GET | `/api/roles` | Lista roles. | filtros opcionales | 200, 403 |
| GET | `/api/roles/matriz` | Matriz rol-permiso. | ninguno | 200, 403 |
| GET | `/api/roles/auditoria` | Bitácora de seguridad. | ninguno | 200, 403 |
| GET | `/api/roles/:id` | Detalle de rol. | `id` | 200, 404 |
| POST | `/api/roles` | Crea rol. | `codigo`, `nombre`, `descripcion` | 201, 400, 409 |
| PUT | `/api/roles/:id` | Actualiza rol. | `id`, payload | 200, 400, 409 |
| DELETE | `/api/roles/:id` | Inactiva rol. | `id` | 200, 409 |
| GET | `/api/roles/:id/permisos` | Permisos del rol. | `id` | 200, 404 |
| POST | `/api/roles/:id/permisos` | Asigna permiso. | `permiso_id` | 200, 400, 409 |
| DELETE | `/api/roles/:id/permisos/:permisoId` | Retira permiso. | `id`, `permisoId` | 200, 404, 409 |
| GET | `/api/permisos` | Lista permisos. | filtros opcionales | 200, 403 |
| GET | `/api/permisos/:id` | Detalle de permiso. | `id` | 200, 404 |
| POST | `/api/permisos` | Crea permiso. | `codigo`, `nombre`, `modulo`, `descripcion` | 201, 400, 409 |
| PUT | `/api/permisos/:id` | Actualiza permiso. | `id`, payload | 200, 400, 409 |
| DELETE | `/api/permisos/:id` | Inactiva permiso. | `id` | 200, 409 |

### Clientes
| Método | Ruta | Descripción | Parámetros | Códigos |
| --- | --- | --- | --- | --- |
| GET | `/api/clientes` | Lista clientes. | `page`, `limit`, `search` | 200 |
| GET | `/api/clientes/:id` | Detalle de cliente. | `id` | 200, 404 |
| GET | `/api/clientes/:id/saldos-favor` | Saldos a favor del cliente. | `id` | 200, 404 |
| POST | `/api/clientes` | Crea cliente. | payload | 201, 400, 409 |
| PUT | `/api/clientes/:id` | Actualiza cliente. | `id`, payload | 200, 400, 404 |
| DELETE | `/api/clientes/:id` | Inactiva cliente. | `id` | 200, 409 |

### Proveedores
| Método | Ruta | Descripción | Parámetros | Códigos |
| --- | --- | --- | --- | --- |
| GET | `/api/proveedores` | Lista proveedores. | filtros | 200 |
| GET | `/api/proveedores/:id` | Detalle proveedor. | `id` | 200, 404 |
| POST | `/api/proveedores` | Crea proveedor. | payload | 201, 400 |
| PUT | `/api/proveedores/:id` | Actualiza proveedor. | `id`, payload | 200, 400 |
| DELETE | `/api/proveedores/:id` | Inactiva proveedor. | `id` | 200, 409 |

### Productos e impuestos
| Método | Ruta | Descripción | Parámetros | Códigos |
| --- | --- | --- | --- | --- |
| GET | `/api/productos` | Lista productos. | `page`, `limit`, `search` | 200 |
| GET | `/api/productos/analiticas` | Analíticas del catálogo. | ninguno | 200 |
| GET | `/api/productos/:id` | Detalle producto. | `id` | 200, 404 |
| POST | `/api/productos` | Crea producto. | payload | 201, 400 |
| PUT | `/api/productos/:id` | Actualiza producto. | `id`, payload | 200, 400 |
| DELETE | `/api/productos/:id` | Inactiva producto. | `id` | 200, 409 |
| GET | `/api/impuestos` | Lista impuestos. | filtros | 200 |
| GET | `/api/impuestos/:id` | Detalle impuesto. | `id` | 200, 404 |
| POST | `/api/impuestos` | Crea impuesto. | payload | 201, 400 |
| PUT | `/api/impuestos/:id` | Actualiza impuesto. | `id`, payload | 200, 400 |
| PATCH | `/api/impuestos/:id/estado` | Cambia estado del impuesto. | `id`, `activo` | 200, 400 |
| DELETE | `/api/impuestos/:id` | Inactiva o elimina según regla. | `id` | 200, 409 |

### Almacenes e inventario
| Método | Ruta | Descripción | Parámetros | Códigos |
| --- | --- | --- | --- | --- |
| GET | `/api/almacenes` | Lista almacenes. | filtros | 200 |
| GET | `/api/almacenes/:id` | Detalle almacén. | `id` | 200, 404 |
| POST | `/api/almacenes` | Crea almacén. | payload | 201, 400 |
| PUT | `/api/almacenes/:id` | Actualiza almacén. | `id`, payload | 200, 400 |
| PATCH | `/api/almacenes/:id/estado` | Cambia estado del almacén. | `id`, `activo` | 200 |
| DELETE | `/api/almacenes/:id` | Inactiva o elimina según regla. | `id` | 200, 409 |
| GET | `/api/inventario/stock` | Stock por producto y almacén. | filtros | 200 |
| GET | `/api/inventario/resumen` | Resumen de existencias y alertas. | ninguno | 200 |
| GET | `/api/inventario/movimientos` | Movimientos de inventario. | filtros | 200 |
| POST | `/api/inventario/ajuste` | Ajuste manual de stock. | payload | 200, 400, 409 |
| POST | `/api/inventario/traslado` | Traslado entre almacenes. | payload | 200, 400, 409 |

### Facturación, pagos y tesorería
| Método | Ruta | Descripción | Parámetros | Códigos |
| --- | --- | --- | --- | --- |
| GET | `/api/facturas` | Lista facturas. | `page`, `limit`, filtros | 200 |
| GET | `/api/facturas/:id` | Factura con detalle. | `id` | 200, 404 |
| POST | `/api/facturas` | Crea factura borrador. | `cliente_id`, `detalles[]` opcional | 201, 400 |
| POST | `/api/facturas/:id/detalles` | Agrega línea a factura. | payload | 200, 400, 409 |
| DELETE | `/api/facturas/:id/detalles/:detalleId` | Elimina línea de factura. | ids | 200, 404, 409 |
| PUT | `/api/facturas/:id/confirmar` | Confirma factura. | `id` | 200, 409 |
| PUT | `/api/facturas/:id/anular` | Anula factura. | `motivo` opcional | 200, 409 |
| POST | `/api/pagos` | Registra pago. | payload | 201, 400, 409 |
| GET | `/api/pagos/dashboard` | Dashboard de cartera. | `view`, `search`, `plazo_dias`, `page`, `limit` | 200 |
| GET | `/api/pagos` | Lista pagos. | filtros | 200 |
| GET | `/api/pagos/factura/:id` | Historial de pagos por factura. | `id` | 200, 404 |
| GET | `/api/pagos/:id` | Detalle de pago. | `id` | 200, 404 |
| PUT | `/api/pagos/:id/anular` | Anula pago. | `motivo` opcional | 200, 409 |

### Notas de crédito
| Método | Ruta | Descripción | Parámetros | Códigos |
| --- | --- | --- | --- | --- |
| GET | `/api/notas-credito` | Lista notas de crédito. | filtros | 200 |
| GET | `/api/notas-credito/buscar-factura` | Busca factura por número. | `numero` | 200, 404 |
| GET | `/api/notas-credito/factura/:facturaId` | Notas por factura. | `facturaId` | 200 |
| GET | `/api/notas-credito/:id` | Detalle de nota de crédito. | `id` | 200, 404 |
| POST | `/api/notas-credito` | Genera nota de crédito. | payload | 201, 400, 409 |
| PUT | `/api/notas-credito/:id/anular` | Anula nota de crédito. | `motivo` opcional | 200, 409 |

### Reportes
| Método | Ruta | Descripción | Parámetros | Códigos |
| --- | --- | --- | --- | --- |
| GET | `/api/reportes/dashboard` | Dashboard ejecutivo. | filtros | 200 |
| GET | `/api/reportes/dashboard/totales` | Totales consolidados de dashboard. | ninguno | 200 |
| GET | `/api/reportes/ventas-mensuales` | Histórico mensual. | filtros | 200 |
| GET | `/api/reportes/productos-top` | Productos de mayor rotación. | filtros | 200 |
| GET | `/api/reportes/inventario` | Inventario resumido. | filtros | 200 |
| GET | `/api/reportes/cartera` | Cartera. | filtros | 200 |
| GET | `/api/reportes/ventas-por-cliente` | Ventas por cliente. | filtros | 200 |
| GET | `/api/reportes/ventas-por-vendedor` | Ventas por vendedor. | filtros | 200 |
| GET | `/api/reportes/ventas/diarias` | Comportamiento diario. | rango | 200 |
| GET | `/api/reportes/ventas/rango` | Ventas por rango. | rango | 200 |
| GET | `/api/reportes/inventario/stock-bajo` | Stock bajo. | filtros | 200 |
| GET | `/api/reportes/inventario/valoracion` | Valoración de inventario. | filtros | 200 |
| GET | `/api/reportes/clientes/top` | Clientes top. | filtros | 200 |
| GET | `/api/reportes/clientes/cartera` | Cartera por cliente. | filtros | 200 |
| GET | `/api/reportes/cierre` | Consolidado contable. | periodo | 200 |
| GET | `/api/reportes/facturas` | Resumen documental. | filtros | 200 |
| GET | `/api/reportes/stock` | Stock actual. | filtros | 200 |
| GET | `/api/reportes/auditoria` | Auditoría del sistema. | filtros | 200 |

### Cierre mensual y configuración
| Método | Ruta | Descripción | Parámetros | Códigos |
| --- | --- | --- | --- | --- |
| POST | `/api/cierre-mensual` | Ejecuta cierre del periodo. | `anio`, `mes` | 201, 400, 409 |
| GET | `/api/cierre-mensual` | Lista cierres históricos. | filtros | 200 |
| GET | `/api/cierre-mensual/resumen/:anio/:mes` | Resume periodo sin cerrarlo. | `anio`, `mes` | 200, 404 |
| GET | `/api/cierre-mensual/:anio/:mes` | Consulta cierre ejecutado. | `anio`, `mes` | 200, 404 |
| PUT | `/api/cierre-mensual/:anio/:mes/anular` | Anula cierre de periodo. | `motivo` opcional | 200, 409 |
| GET | `/api/configuracion` | Consulta configuración general. | ninguno | 200 |
| PUT | `/api/configuracion` | Actualiza configuración general. | payload | 200, 400 |
| PATCH | `/api/configuracion/iva` | Actualiza IVA general. | `valor` | 200, 400 |

### Ventas POS
| Método | Ruta | Descripción | Parámetros | Códigos |
| --- | --- | --- | --- | --- |
| GET | `/api/ventas/estado` | Estado de caja vigente. | ninguno | 200 |
| POST | `/api/ventas/apertura` | Abre caja. | payload | 201, 400, 409 |
| POST | `/api/ventas/cierre` | Cierra caja. | payload | 200, 400, 409 |
| POST | `/api/ventas` | Procesa venta POS. | payload | 201, 400, 409 |

<a id="pruebas-de-referencia-por-endpoint"></a>
## 🧪 Pruebas de referencia por endpoint

## 👤 Autoría académica
- Nombre: Biron Florez Fuente
- Tecnología: ANALISIS Y DESARROLLO DE SOFTWARE. ADSO (2977363).

### POST `/api/auth/login`
**Request**
```json
{
  "email": "admin@facturacion.com",
  "password": "AdminControl123*!"
}
```
**Response éxito**
```json
{
  "success": true,
  "message": "Inicio de sesión exitoso. Bienvenido.",
  "data": {
    "accessToken": "<jwt>",
    "refreshToken": "<jwt>",
    "user": {
      "id": 1,
      "nombre": "Sandra Administradora",
      "email": "admin@facturacion.com",
      "rol": "ADMIN"
    }
  },
  "errors": []
}
```
**Response error**
```json
{
  "success": false,
  "message": "Credenciales inválidas.",
  "data": null,
  "errors": []
}
```

### POST `/api/clientes`
**Request**
```json
{
  "nombre": "Electro Andes SAS",
  "tipo_documento": "NIT",
  "numero_documento": "900123456",
  "email": "compras@electroandes.com",
  "telefono": "3001234567",
  "direccion": "Cra 15 # 90-10",
  "ciudad": "Bogotá, D.C., Distrito Capital"
}
```
**Response éxito**
```json
{
  "success": true,
  "message": "Cliente creado correctamente.",
  "data": {
    "id": 21,
    "nombre": "Electro Andes SAS",
    "numero_documento": "900123456",
    "activo": 1
  },
  "errors": []
}
```
**Response error**
```json
{
  "success": false,
  "message": "El cliente ya existe.",
  "data": null,
  "errors": []
}
```

### POST `/api/productos`
**Request**
```json
{
  "nombre": "Interruptor sencillo",
  "sku": "INT-SEN-001",
  "precio_compra": 4500,
  "precio_venta": 7900,
  "stock_actual": 30,
  "stock_minimo": 5,
  "impuesto_id": 1,
  "descripcion": "Interruptor modular blanco"
}
```
**Response éxito**
```json
{
  "success": true,
  "message": "Producto creado correctamente.",
  "data": {
    "id": 44,
    "nombre": "Interruptor sencillo",
    "precio_venta": 7900
  },
  "errors": []
}
```
**Response error**
```json
{
  "success": false,
  "message": "El nombre del producto ya existe.",
  "data": null,
  "errors": []
}
```

### POST `/api/almacenes`
**Request**
```json
{
  "nombre": "Bogotá Norte",
  "ubicacion": "Zona Norte",
  "ciudad": "Bogotá, D.C., Distrito Capital",
  "telefono_contacto": "6017000000",
  "usuario_id": 2,
  "personal_ids": [2, 5]
}
```
**Response éxito**
```json
{
  "success": true,
  "message": "Almacén creado correctamente.",
  "data": {
    "id": 8,
    "nombre": "Bogotá Norte",
    "activo": 1
  },
  "errors": []
}
```
**Response error**
```json
{
  "success": false,
  "message": "No fue posible crear el almacén.",
  "data": null,
  "errors": []
}
```

### POST `/api/inventario/ajuste`
**Request**
```json
{
  "producto_id": 3,
  "almacen_id": 1,
  "cantidad": 5,
  "tipo": "ENTRADA",
  "referencia": "Ajuste inicial"
}
```
**Response éxito**
```json
{
  "success": true,
  "message": "Movimiento de inventario aplicado correctamente.",
  "data": {
    "producto_id": 3,
    "almacen_id": 1,
    "stock_actualizado": 25
  },
  "errors": []
}
```
**Response error**
```json
{
  "success": false,
  "message": "No hay stock suficiente para completar el ajuste.",
  "data": null,
  "errors": []
}
```

### POST `/api/facturas`
**Request**
```json
{
  "cliente_id": 5,
  "detalles": [
    {
      "producto_id": 3,
      "almacen_id": 1,
      "cantidad": 2
    }
  ]
}
```
**Response éxito**
```json
{
  "success": true,
  "message": "Factura creada correctamente.",
  "data": {
    "id": 32,
    "numero": "FAC-000032",
    "estado": "BORRADOR"
  },
  "errors": []
}
```
**Response error**
```json
{
  "success": false,
  "message": "La factura no pudo ser creada.",
  "data": null,
  "errors": []
}
```

### POST `/api/pagos`
**Request**
```json
{
  "factura_id": 32,
  "monto": 120000,
  "metodo_pago": "TRANSFERENCIA"
}
```
**Response éxito**
```json
{
  "success": true,
  "message": "Pago registrado correctamente.",
  "data": {
    "pago_id": 18,
    "factura_id": 32,
    "saldo_pendiente": 0,
    "estado_factura": "PAGADA"
  },
  "errors": []
}
```
**Response error**
```json
{
  "success": false,
  "message": "El periodo contable de la factura se encuentra cerrado.",
  "data": null,
  "errors": []
}
```

### POST `/api/notas-credito`
**Request**
```json
{
  "factura_id": 32,
  "motivo": "DEVOLUCION",
  "detalles": [
    {
      "producto_id": 3,
      "almacen_id": 1,
      "cantidad": 1
    }
  ]
}
```
**Response éxito**
```json
{
  "success": true,
  "message": "Nota de crédito generada correctamente.",
  "data": {
    "nota_credito_id": 7,
    "factura_id": 32,
    "total": 59500
  },
  "errors": []
}
```
**Response error**
```json
{
  "success": false,
  "message": "La devolución excede la cantidad facturada.",
  "data": null,
  "errors": []
}
```

### GET `/api/reportes/dashboard`
**Request**
```json
{}
```
**Response éxito**
```json
{
  "success": true,
  "message": "Reporte generado correctamente.",
  "data": {
    "totales": {
      "ventas": 1822377,
      "recaudo": 1287007
    }
  },
  "errors": []
}
```
**Response error**
```json
{
  "success": false,
  "message": "No fue posible consolidar el dashboard.",
  "data": null,
  "errors": []
}
```

### POST `/api/cierre-mensual`
**Request**
```json
{
  "anio": 2026,
  "mes": 3
}
```
**Response éxito**
```json
{
  "success": true,
  "message": "Cierre mensual ejecutado correctamente.",
  "data": {
    "cierre_id": 4,
    "anio": 2026,
    "mes": 3,
    "total_ventas": 1822377,
    "total_impuestos": 252829,
    "utilidad_bruta": 1189448
  },
  "errors": []
}
```
**Response error**
```json
{
  "success": false,
  "message": "Imposible cerrar periodo: Existen documentos en estado crítico.",
  "data": null,
  "errors": []
}
```

### POST `/api/ventas/apertura`
**Request**
```json
{
  "base_inicial": 150000,
  "observaciones": "Apertura de turno mañana"
}
```
**Response éxito**
```json
{
  "success": true,
  "message": "Caja abierta exitosamente. Módulo POS Habilitado.",
  "data": {
    "id": 9,
    "estado": "ABIERTA"
  }
}
```
**Response error**
```json
{
  "success": false,
  "message": "Ya existe una sesión de caja abierta para el usuario actual.",
  "data": null,
  "errors": []
}
```
