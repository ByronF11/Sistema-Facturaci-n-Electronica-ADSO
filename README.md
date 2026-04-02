# Sistema de Facturación Electrónica

## 📑 Índice
- [Resumen ejecutivo](#resumen-ejecutivo)
- [Arquitectura general](#arquitectura-general)
- [Estructura del repositorio](#estructura-del-repositorio)
- [Mapa funcional del sistema](#mapa-funcional-del-sistema)
- [Flujo de datos](#flujo-de-datos)
- [Roles del sistema](#roles-del-sistema)
- [Seguridad y control de acceso](#seguridad-y-control-de-acceso)
- [Cierre mensual](#cierre-mensual)
- [Configuracion e instalacion](#configuracion-e-instalacion)
- [Pruebas y verificación](#pruebas-y-verificación)
- [Mejores prácticas implementadas](#mejores-prácticas-implementadas)
- [Documentación relacionada](#documentación-relacionada)

<a id="resumen-ejecutivo"></a>
## 🧾 Resumen ejecutivo
Sistema empresarial orientado a la administración integral de ventas, facturación, cartera, inventario, seguridad operativa y cierre contable mensual. La solución está compuesta por una interfaz web administrativa, una API REST modular y una base de datos relacional en MySQL con controles de integridad, trazabilidad y consolidación periódica.

El producto permite:
- administrar clientes, proveedores, productos, almacenes, impuestos y usuarios
- ejecutar ventas POS con apertura y cierre de caja
- emitir facturas, registrar pagos y gestionar notas de crédito
- controlar stock por almacén con ajustes, traslados y auditoría
- generar reportes operativos, comerciales y financieros
- consolidar periodos mediante cierre mensual
- restringir el acceso por rol, permiso y ruta protegida

<a id="arquitectura-general"></a>
## 🏗️ Arquitectura general
```text
Frontend (Next.js + React)
        |
        v
Backend (Node.js + Express)
        |
        v
MySQL 8 (tablas, vistas, procedimientos y triggers)
```

### Conexión entre capas
1. El frontend consume la API canónica bajo `http://localhost:4000/api`.
2. El backend autentica, autoriza, valida y ejecuta reglas de negocio.
3. La base de datos persiste la operación, ejecuta controles transaccionales y expone vistas analíticas.
4. La respuesta vuelve al frontend en un formato uniforme para ser presentada con lenguaje corporativo y formato contable.

<a id="estructura-del-repositorio"></a>
## 🗂️ Estructura del repositorio
```text
Sistema de Facturacion electronica/
├── Backend/
│   ├── src/
│   │   ├── config/
│   │   ├── core/
│   │   ├── database/
│   │   ├── docs/
│   │   ├── middlewares/
│   │   ├── modules/
│   │   ├── scripts/
│   │   └── utils/
│   ├── tests/
│   ├── package.json
│   └── README.md
├── Frontend/
│   └── frontend/
│       ├── src/
│       │   ├── app/
│       │   ├── lib/
│       │   ├── utils/
│       │   └── constants/
│       ├── package.json
│       └── README.md
├── Base de Datos/
│   ├── systemfacturacion_db.sql
│   └── systemfacturacion_db_workbench_v5.sql
└── SistemaFacturacion.postman_collection.json
```

| Carpeta / Archivo | Tipo | Descripción técnica |
| --- | --- | --- |
| `Backend/` | Aplicación | API REST, autenticación, autorización, reglas de negocio y migraciones. |
| `Frontend/frontend/` | Aplicación | Interfaz administrativa, paneles operativos, reportes y generación de PDF. |
| `Base de Datos/` | Scripts SQL | Script completo de base de datos y versión preparada para MySQL Workbench. |
| `SistemaFacturacion.postman_collection.json` | Colección Postman | Colección v2.1 con endpoints reales, variables y payloads de referencia. |

<a id="mapa-funcional-del-sistema"></a>
## 🧩 Mapa funcional del sistema

### Núcleo comercial
- Clientes
- Proveedores
- Productos
- Almacenes
- Impuestos
- Inventario
- Ventas POS
- Facturación
- Pagos y cartera
- Notas de crédito

### Núcleo administrativo
- Usuarios
- Roles
- Permisos
- Configuración del sistema
- Auditoría de seguridad

### Núcleo analítico
- Dashboard ejecutivo
- Reportes operativos y financieros
- Cierre mensual
- Historial de cierres
- KPIs mensuales

<a id="flujo-de-datos"></a>
## 🔄 Flujo de datos
### Flujo general
1. El usuario inicia sesión desde el frontend.
2. El backend valida credenciales y emite token JWT.
3. El frontend conserva el token y el rol operativo de la sesión.
4. Cada módulo consulta o actualiza información mediante la API.
5. El backend resuelve la operación con servicios, repositorios y validadores.
6. MySQL persiste cambios, valida integridad y apoya procesos críticos con procedimientos y vistas.
7. El backend responde en formato uniforme y el frontend traduce etiquetas técnicas a lenguaje de negocio.

### Flujo operativo de una venta
1. Apertura de caja.
2. Selección de cliente y almacén.
3. Registro de productos en la venta.
4. Creación de factura o venta POS.
5. Registro de pago total o parcial.
6. Actualización de inventario y cartera.
7. Trazabilidad en auditoría y reportes.

### Flujo contable del recaudo
1. `factura` registra la obligación comercial.
2. `pago` registra el recaudo aplicado a esa factura.
3. `nota_credito` ajusta el valor exigible cuando aplica devolución o corrección.
4. El saldo pendiente se calcula con base en factura total, pagos activos y notas crédito activas.

<a id="roles-del-sistema"></a>
## 👥 Roles del sistema
| Rol | Descripción | Permisos generales |
| --- | --- | --- |
| `SUPERUSUARIO` | Gobierno total del sistema. | Acceso integral a módulos, seguridad, configuración y auditoría. |
| `ADMIN` | Operación administrativa integral. | Administración maestra, operación comercial, inventario, pagos, reportes y cierres. |
| `AUDITOR` | Perfil de revisión y trazabilidad. | Acceso de lectura a seguridad, reportes, cierres, facturación e inventario. |
| `CONTADOR` | Perfil financiero y contable. | Pagos, cartera, notas de crédito, reportes financieros, lectura de stock y cierre mensual. |
| `VENDEDOR` | Perfil comercial operativo. | Clientes, ventas, facturas, pagos operativos y consulta de stock. |

<a id="seguridad-y-control-de-acceso"></a>
## 🔐 Seguridad y control de acceso
### Autenticación
- Token JWT para acceso a la API.
- Refresh token administrado por cookie `httpOnly`.
- Validación de usuario activo antes de autorizar operaciones.

### Autorización
- `authenticate` valida la sesión.
- `authorizeAction` valida permisos atómicos.
- En frontend, el menú y las rutas protegidas usan una misma fuente de verdad de acceso.

### Protección visual y técnica
- Los módulos no autorizados se ocultan del menú lateral.
- Si el usuario ingresa una URL no permitida, el frontend muestra vista de acceso restringido.
- El backend mantiene la validación final y no confía en la capa visual.

<a id="cierre-mensual"></a>
## 📘 Cierre mensual
El cierre mensual consolida la operación de un periodo y produce un registro contable auditable.

### Flujo
1. Selección del periodo `(anio, mes)`.
2. Generación de resumen del periodo.
3. Validación de pendientes críticos.
4. Registro del cierre en `cierre_mensual`.
5. Persistencia del detalle en `historial_cierres`.
6. Consulta posterior del cierre oficial o anulación del periodo según permisos.

### Reglas relevantes
- No se puede cerrar un periodo con documentos bloqueantes en estado `BORRADOR` o `PENDIENTE`.
- No se permite registrar nuevas transacciones sobre periodos con estado `CERRADO`.
- Facturas, pagos y notas de crédito validan el estado del periodo antes de modificarse.

<a id="configuracion-e-instalacion"></a>
## ⚙️ Configuracion e instalacion

### Requisitos
- Node.js 18 o superior
- MySQL 8 o superior
- npm

### Variables de entorno principales
Backend:
- `PORT`
- `DB_HOST`
- `DB_PORT`
- `DB_NAME`
- `DB_USER`
- `DB_PASSWORD`
- `JWT_SECRET`
- `JWT_EXPIRES_IN`
- `JWT_REFRESH_EXPIRES_IN`
- `CORS_ALLOWED_ORIGINS`

Frontend:
- `NEXT_PUBLIC_API_URL`

### Instalación
#### Backend
```bash
cd Backend
npm install
npm run dev
```

#### Frontend
```bash
cd Frontend/frontend
npm install
npm run dev
```

#### Base de datos
Opción 1:
- importar `Base de Datos/systemfacturacion_db.sql`

Opción 2:
```bash
cd Backend
npm run migrate
npm run seed:dev
```

<a id="pruebas-y-verificacion"></a>
## 🧪 Pruebas y verificacion
### Backend
```bash
cd Backend
npm run verify
npm run verify:endpoints
npm test
```

### Frontend
```bash
cd Frontend/frontend
npm run lint
```

<a id="mejores-practicas-implementadas"></a>
## ✅ Mejores practicas implementadas
- arquitectura modular por dominio
- validación de payloads en capa de entrada
- control de acceso por permisos atómicos
- bloqueo de periodos cerrados
- limpieza de etiquetas técnicas en la interfaz
- formateo centralizado de moneda y fechas
- rutas protegidas y navegación basada en permisos
- documentación técnica desacoplada por capa
- colección Postman alineada con rutas reales

<a id="documentacion-relacionada"></a>
## 🔗 Documentacion relacionada
- [README Backend](./Backend/README.md)
- [README Frontend](./Frontend/frontend/README.md)
- [Documentación API](./Backend/src/docs/api.md)
- [Documentación Base de Datos](./Backend/src/docs/database.md)
- [Colección Postman](./SistemaFacturacion.postman_collection.json)

## 👤 Autoría académica
- Nombre: Biron Florez Fuente
- Tecnología: ANALISIS Y DESARROLLO DE SOFTWARE. ADSO (2977363).

## 📄 Licencia
Este proyecto se documenta y distribuye bajo referencia de licencia **MIT**, adecuada para fines académicos, demostrativos y de portafolio técnico.
