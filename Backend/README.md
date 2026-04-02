# Backend - Sistema de Facturación Electrónica

## 📑 Índice
- [Vision general](#vision-general)
- [Arquitectura tecnica](#arquitectura-tecnica)
- [Estructura del backend](#estructura-del-backend)
- [Responsabilidades por carpeta](#responsabilidades-por-carpeta)
- [Módulos funcionales](#módulos-funcionales)
- [Seguridad](#seguridad)
- [Comunicación entre capas](#comunicación-entre-capas)
- [Configuracion](#configuracion)
- [Instalacion y ejecucion](#instalacion-y-ejecucion)
- [Migraciones y semillas](#migraciones-y-semillas)
- [Pruebas y verificación](#pruebas-y-verificación)
- [Documentación relacionada](#documentación-relacionada)

<a id="vision-general"></a>
## 🧾 Vision general
El backend expone la API REST del sistema, concentra la lógica de negocio, administra autenticación y autorización, coordina el acceso a la base de datos y asegura la trazabilidad de eventos críticos. La aplicación está construida sobre Express 5 con una organización modular por dominio.

<a id="arquitectura-tecnica"></a>
## 🏗️ Arquitectura tecnica
```text
HTTP Client
   |
   v
Express App
   |
   +--> Middlewares transversales
   +--> Routes por módulo
   +--> Controllers
   +--> Services
   +--> Repositories
   |
   v
MySQL 8
```

### Patrón aplicado
- `routes`: define endpoints y seguridad de entrada
- `validator`: valida payloads y parámetros
- `controller`: adapta request/response
- `service`: coordina reglas de negocio
- `repository`: ejecuta consultas SQL y transacciones

<a id="estructura-del-backend"></a>
## 🗂️ Estructura del backend
```text
Backend/
├── src/
│   ├── app.js
│   ├── server.js
│   ├── config/
│   ├── constants/
│   ├── core/
│   ├── database/
│   │   ├── migrations/
│   │   └── reset.js
│   ├── docs/
│   ├── middlewares/
│   ├── modules/
│   ├── scripts/
│   ├── tests/
│   └── utils/
├── tests/
│   ├── integration/
│   └── unit/
├── package.json
└── README.md
```

<a id="responsabilidades-por-carpeta"></a>
## 🧩 Responsabilidades por carpeta
| Carpeta / Archivo | Tipo | Descripción técnica |
| --- | --- | --- |
| `src/app.js` | Entrada de aplicación | Montaje de middlewares globales y rutas canónicas. |
| `src/server.js` | Bootstrap | Inicializa servidor HTTP, health checks y salida controlada. |
| `src/config/` | Configuración | Variables de entorno y conexión a MySQL. |
| `src/core/` | Núcleo | RBAC, catálogo de seguridad y estado del servidor. |
| `src/database/migrations/` | Migraciones | Baseline principal, seeds y rutinas de soporte. |
| `src/docs/` | Documentación | Documentación oficial de API y base de datos. |
| `src/middlewares/` | Middleware | Autenticación, rate limit, saneamiento, logging y errores. |
| `src/modules/` | Dominios | Implementación por módulo funcional. |
| `src/scripts/` | Automatización | Semillas, verificación, limpieza QA y mantenimiento operativo. |
| `src/utils/` | Utilitarios | Respuesta estándar, errores tipados, auditoría y validación común. |
| `tests/` | Pruebas | Suites unitarias e integración. |

<a id="modulos-funcionales"></a>
## 📦 Modulos funcionales
| Módulo | Responsabilidad principal |
| --- | --- |
| `auth` | Registro, inicio de sesión, refresh token, cierre de sesión y perfil autenticado. |
| `usuario` | Administración de usuarios y asignación de roles. |
| `seguridad` | Catálogo de roles, permisos, matriz de acceso y bitácora de seguridad. |
| `cliente` | Gestión de clientes y consulta de saldos a favor. |
| `proveedor` | Gestión de proveedores. |
| `producto` | Gestión del catálogo de productos y analíticas de inventario comercial. |
| `almacen` | Gestión de almacenes y asignación de personal operativo. |
| `impuesto` | Administración de impuestos y estado de disponibilidad. |
| `inventario` | Stock, movimientos, ajustes y traslados. |
| `factura` | Facturación, detalle documental, confirmación y anulación. |
| `pagos` | Pagos, cartera, dashboard de recaudo y anulación de pagos. |
| `notasCredito` | Notas de crédito, devoluciones y anulación de ajustes. |
| `reportes` | Reportes comerciales, financieros, operativos y auditoría. |
| `cierre` | Resumen de periodo, cierre mensual, histórico y anulación. |
| `config` | Configuración general del sistema y parámetros fiscales. |
| `ventas` | Flujo POS, apertura y cierre de caja, venta directa. |

<a id="seguridad"></a>
## 🔐 Seguridad
### Autenticación
- JWT para acceso principal.
- Refresh token administrado por cookie segura.
- Middleware `authenticate` para rutas protegidas.

### Autorización
- `authorizeAction("modulo.accion")` como regla principal.
- `SUPERUSUARIO` tiene acceso integral con bypass controlado.
- `checkAdminIp` se aplica en rutas administrativas sensibles.

### Roles del sistema
| Rol | Descripción | Alcance general |
| --- | --- | --- |
| `SUPERUSUARIO` | Administración integral. | Todos los módulos y catálogos protegidos. |
| `ADMIN` | Operación administrativa. | Gestión operativa, seguridad parcial, reportes y cierres. |
| `AUDITOR` | Lectura y trazabilidad. | Auditoría, reportes y consulta de módulos críticos. |
| `CONTADOR` | Gestión financiera. | Pagos, cartera, notas de crédito, cierre y lectura de inventario. |
| `VENDEDOR` | Operación comercial. | Clientes, ventas, facturas, pagos operativos y consulta de stock. |

<a id="comunicacion-entre-capas"></a>
## 🔄 Comunicacion entre capas
### Frontend → Backend
- El frontend consume la API con `NEXT_PUBLIC_API_URL`.
- `src/lib/api.js` envía el Bearer token y traduce errores técnicos a mensajes de negocio.

### Backend → Base de datos
- `src/config/database.js` administra el pool MySQL.
- Repositories ejecutan consultas SQL y transacciones.
- El baseline y las rutinas de negocio viven en migraciones SQL controladas.

<a id="configuracion"></a>
## ⚙️ Configuracion
### Variables de entorno relevantes
| Variable | Descripción |
| --- | --- |
| `PORT` | Puerto HTTP del backend. |
| `DB_HOST` | Host MySQL. |
| `DB_PORT` | Puerto MySQL. |
| `DB_NAME` | Nombre de la base de datos. |
| `DB_USER` | Usuario de base de datos. |
| `DB_PASSWORD` | Clave de base de datos. |
| `JWT_SECRET` | Secreto de firma del token. |
| `JWT_EXPIRES_IN` | Vigencia del access token. |
| `JWT_REFRESH_EXPIRES_IN` | Vigencia del refresh token. |
| `CORS_ALLOWED_ORIGINS` | Orígenes permitidos. |
| `REFRESH_COOKIE_NAME` | Nombre de la cookie de refresh. |
| `SUPERUSER_EMAIL` | Correo del superusuario semilla. |
| `SUPERUSER_PASSWORD` | Clave del superusuario semilla. |

<a id="instalacion-y-ejecucion"></a>
## 🚀 Instalacion y ejecucion
```bash
cd Backend
npm install
npm run dev
```

### Scripts principales
| Script | Propósito |
| --- | --- |
| `npm run dev` | Levanta el backend con nodemon. |
| `npm run start` | Ejecuta el servidor en modo estándar. |
| `npm run migrate` | Aplica migraciones. |
| `npm run seed:dev` | Ejecuta semillas funcionales de desarrollo. |
| `npm run verify` | Ejecuta verificación técnica del backend. |
| `npm run verify:endpoints` | Verifica cobertura de endpoints. |
| `npm run reset:db` | Reinicia base de datos para baseline limpio. |
| `npm run reset:superusuario` | Restablece credenciales de superusuario. |

<a id="migraciones-y-semillas"></a>
## 🗃️ Migraciones y semillas
### Fuente de verdad del esquema
- `src/database/migrations/000_baseline_v5/01_schema.sql`

### Migraciones complementarias
- `002_seeds/01_seeds.sql`
- `005_config_cxc/01_plazo_pago_cxc.sql`
- `009_configuracion_sistema/01_configuracion_sistema.sql`
- `010_runtime_routines/01_runtime_routines.sql`

### Capas de datos relevantes
- esquema relacional base
- semillas funcionales
- configuración de cartera
- configuración corporativa
- rutinas de soporte en tiempo de ejecución

<a id="pruebas-y-verificacion"></a>
## 🧪 Pruebas y verificacion
```bash
npm run verify
npm run verify:endpoints
npm test
npm run test:coverage
```

<a id="documentacion-relacionada"></a>
## 🔗 Documentacion relacionada
- [Documentación API](./src/docs/api.md)
- [Documentación Base de Datos](./src/docs/database.md)
- [README General](../README.md)

## 👤 Autoría académica
- Nombre: Biron Florez Fuente
- Tecnología: ANALISIS Y DESARROLLO DE SOFTWARE. ADSO (2977363).

## 📄 Licencia
La capa backend se entrega bajo referencia de licencia **MIT**, apropiada para uso académico, revisión técnica y portafolio.
