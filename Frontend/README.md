# Frontend - Sistema de Facturación Electrónica

## 📑 Índice
- [Vision general](#vision-general)
- [Arquitectura de presentacion](#arquitectura-de-presentacion)
- [Estructura del frontend](#estructura-del-frontend)
- [Responsabilidades por carpeta](#responsabilidades-por-carpeta)
- [Módulos visibles del sistema](#módulos-visibles-del-sistema)
- [Seguridad visual y rutas protegidas](#seguridad-visual-y-rutas-protegidas)
- [Formato corporativo de datos](#formato-corporativo-de-datos)
- [Comunicacion con la API](#comunicacion-con-la-api)
- [Instalacion y ejecucion](#instalacion-y-ejecucion)
- [Buenas prácticas implementadas](#buenas-prácticas-implementadas)

<a id="vision-general"></a>
## 🧾 Vision general
El frontend es la capa administrativa del sistema. Está construido con Next.js y React y presenta los módulos operativos, de seguridad, reportes y cierre mensual con foco en legibilidad, control visual y lenguaje técnico-contable apto para usuario final.

<a id="arquitectura-de-presentacion"></a>
## 🏗️ Arquitectura de presentacion
```text
App Router
  ├── (auth)
  │   └── login
  └── (app)
      ├── dashboard
      ├── módulos operativos
      └── módulos de seguridad
```

### Capas internas
- `src/app/`: rutas y layouts
- `src/lib/`: consumo de API, sesión, control de acceso y generación PDF
- `src/utils/`: formateo visual y traducción de etiquetas
- `src/constants/`: catálogos de apoyo

<a id="estructura-del-frontend"></a>
## 🗂️ Estructura del frontend
```text
Frontend/frontend/
├── src/
│   ├── app/
│   │   ├── (auth)/
│   │   ├── (app)/
│   │   ├── globals.css
│   │   └── layout.js
│   ├── constants/
│   ├── lib/
│   │   ├── accessControl.js
│   │   ├── api.js
│   │   ├── auth.js
│   │   └── pdf/
│   └── utils/
│       └── uiFormatters.js
├── package.json
└── README.md
```

<a id="responsabilidades-por-carpeta"></a>
## 🧩 Responsabilidades por carpeta
| Carpeta / Archivo | Tipo | Descripción técnica |
| --- | --- | --- |
| `src/app/(auth)/login/page.js` | Página | Inicio de sesión corporativo con manejo de carga y errores. |
| `src/app/(app)/layout.js` | Layout | Navegación, control de acceso, menú lateral y rutas restringidas. |
| `src/app/(app)/*/page.js` | Pantallas | Módulos CRUD, reportes, ventas, pagos y cierre mensual. |
| `src/lib/api.js` | Infraestructura | Cliente HTTP con refresh automático y mensajes de negocio. |
| `src/lib/auth.js` | Seguridad | Persistencia de token, rol de sesión y cierre de sesión. |
| `src/lib/accessControl.js` | Seguridad visual | Reglas de navegación y control de acceso por ruta y módulo. |
| `src/lib/pdf/` | Documentos | Factura, nota de crédito, recibo de pago y certificados de cierre. |
| `src/utils/uiFormatters.js` | Presentación | Formato de moneda, fecha, etiquetas y mensajes. |

<a id="modulos-visibles-del-sistema"></a>
## 🖥️ Modulos visibles del sistema
| Módulo | Propósito |
| --- | --- |
| Dashboard | Resumen ejecutivo, analíticas y actividad reciente. |
| Usuarios | Administración de usuarios y asignación de roles. |
| Roles | Gobierno de roles, matriz de permisos y bitácora de seguridad. |
| Permisos | Catálogo de permisos y relaciones con roles. |
| Clientes | Administración de clientes y soporte comercial. |
| Proveedores | Administración de proveedores. |
| Productos | Catálogo comercial y soporte de inventario. |
| Almacenes | Gestión de sedes, responsables y personal. |
| Impuestos | Administración fiscal operativa. |
| Inventario | Stock, movimientos, ajustes y traslados. |
| Ventas | Flujo POS, apertura de caja y venta directa. |
| Facturas | Gestión documental y estados de facturación. |
| Pagos | Cartera, pagos, abonos e historial financiero. |
| Notas de crédito | Devoluciones y ajustes por factura. |
| Reportes | Reportes operativos, comerciales y financieros. |
| Cierre mensual | Consolidación y consulta de periodos cerrados. |
| Configuración | Datos corporativos y parámetros globales. |

<a id="seguridad-visual-y-rutas-protegidas"></a>
## 🔐 Seguridad visual y rutas protegidas
La navegación no es estática: se resuelve con la misma lógica de permisos usada para evaluar rutas.

### Fuente de verdad
- `src/lib/accessControl.js`

### Comportamiento
1. Se construye un contexto de acceso a partir del perfil autenticado.
2. El menú lateral solo renderiza módulos autorizados.
3. Si un usuario fuerza la URL manualmente, la ruta muestra acceso restringido.
4. El backend mantiene la validación definitiva de permisos.

<a id="formato-corporativo-de-datos"></a>
## 💼 Formato corporativo de datos
### Fuente de verdad
- `src/utils/uiFormatters.js`

### Responsabilidades
- traducir etiquetas técnicas o provenientes de la base de datos
- evitar exposición de `/api/...`, `snake_case` o `camelCase` crudo
- formatear moneda con `Intl.NumberFormat`
- presentar fechas en formato legible
- traducir errores técnicos a mensajes de negocio

### Regla operativa
Ningún texto visible al usuario debe exponer nombres de campos de base de datos, rutas API o errores internos del servidor.

<a id="comunicacion-con-la-api"></a>
## 🔄 Comunicacion con la API
### Cliente HTTP
- `src/lib/api.js`

### Funciones principales
- adjunta Bearer token a rutas protegidas
- renueva sesión mediante `/auth/refresh`
- estandariza mensajes de error
- devuelve respuestas consistentes a los módulos visuales

### Sesión
- `src/lib/auth.js` conserva:
  - token de acceso
  - rol activo
  - cierre seguro de sesión

<a id="instalacion-y-ejecucion"></a>
## 🚀 Instalacion y ejecucion
```bash
cd Frontend/frontend
npm install
npm run dev
```

### Variable de entorno
| Variable | Descripción |
| --- | --- |
| `NEXT_PUBLIC_API_URL` | URL base de la API. Valor habitual: `http://localhost:4000/api`. |

<a id="buenas-practicas-implementadas"></a>
## ✅ Buenas practicas implementadas
- App Router con separación entre autenticación y aplicación
- control centralizado de acceso visual
- saneamiento total de etiquetas técnicas
- formato contable consistente en moneda y fechas
- mensajes de negocio en toasts, alertas y estados vacíos
- generación de PDF alineada con lenguaje corporativo
- vistas administrativas preparadas para datos reales, no mocks

## Relación con la documentación del proyecto
- [README General](../../README.md)
- [README Backend](../../Backend/README.md)
- [Documentación API](../../Backend/src/docs/api.md)
- [Documentación Base de Datos](../../Backend/src/docs/database.md)

## 👤 Autoría académica
- Nombre: Biron Florez Fuente
- Tecnología: ANALISIS Y DESARROLLO DE SOFTWARE. ADSO (2977363).

## 📄 Licencia
La capa frontend se documenta bajo referencia de licencia **MIT**, apropiada para demostración académica y portafolio profesional.
