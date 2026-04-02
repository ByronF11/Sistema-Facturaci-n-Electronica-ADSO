/**
 * @file server.js
 * @description Punto de entrada del servidor. 
 * Maneja el ciclo de vida del servidor (inicio, cierre controlado) y la consola de endpoints.
 */

const env = require("./config/environment");
const app = require("./app");

const db = require("./config/database");
const { SERVER_STATES, getServerState, setServerState } = require("./core/serverState");

/**
 * Inicia el servidor HTTP y verifica la conexión a la base de datos.
 * Configura manejadores para señales de terminación del sistema (SIGTERM, SIGINT).
 * @returns {Promise<import('http').Server>} Instancia del servidor HTTP.
 */
async function startServer() {
  try {
    console.log(`[SERVER] Iniciando servidor en modo ${env.nodeEnv}...`);

    // Verificación inicial de salud de la base de datos
    const dbHealth = await db.healthCheck();
    if (dbHealth.status === "unhealthy") {
      console.warn(`[SERVER] Base de datos no disponible: ${dbHealth.message}`);
      setServerState(SERVER_STATES.DEGRADED);
    }

    const server = app.listen(env.port, () => {
      // Cambiar estado a RUNNING si no está en modo DEGRADED
      if (getServerState() !== SERVER_STATES.DEGRADED) {
        setServerState(SERVER_STATES.RUNNING);
      }
      console.log(`[SERVER] Servidor escuchando en puerto ${env.port}`);
      console.log(`[SERVER] Estado actual: ${getServerState()}`);
      console.log(`[SERVER] Health check: http://localhost:${env.port}/api/health`);
      console.log("[SERVER] Request logging activo: METHOD URL | ROUTE | STATUS | TIME | USER");

      // Imprimir lista de endpoints disponibles en consola
      printEndpoints(env.port);
    });

    // Manejador de errores del servidor
    server.on("error", (error) => {
      setServerState(SERVER_STATES.DOWN);
      console.error("[SERVER] Error fatal del servidor:", error.message);
      process.exit(1);
    });

    // Captura de señales de apagado del sistema
    process.on("SIGTERM", () => gracefulShutdown(server, "SIGTERM"));
    process.on("SIGINT", () => gracefulShutdown(server, "SIGINT"));

    // Captura de errores no controlados en promesas
    process.on("unhandledRejection", (reason) => {
      console.error("[SERVER] Unhandled Rejection (Promesa rechazada no capturada):", reason);
      setServerState(SERVER_STATES.DEGRADED);
    });

    // Captura de excepciones no controladas
    process.on("uncaughtException", (error) => {
      console.error("[SERVER] Uncaught Exception (Excepción fatal):", error);
      setServerState(SERVER_STATES.DOWN);
      gracefulShutdown(server, "uncaughtException");
    });

    return server;
  } catch (error) {
    setServerState(SERVER_STATES.DOWN);
    console.error("[SERVER] Error crítico al iniciar:", error.message);
    process.exit(1);
  }
}

/**
 * Cierra el servidor de forma controlada, asegurando que las conexiones 
 * pendientes finalicen y se cierre el pool de la base de datos.
 * @param {import('http').Server} server - Instancia del servidor Express.
 * @param {string} signal - Señal que originó el apagado (SIGINT, SIGTERM, etc).
 */
async function gracefulShutdown(server, signal) {
  console.log(`[SERVER] Recibida señal ${signal}. Cerrando servidor de forma segura...`);
  setServerState(SERVER_STATES.DOWN);

  server.close(async () => {
    console.log("[SERVER] Conexiones HTTP cerradas localmente");
    try {
      await db.closePool();
      console.log("[SERVER] Pool de base de datos cerrado exitosamente");
    } catch (error) {
      console.error("[SERVER] Error al cerrar pool de BD:", error.message);
    }
    console.log("[SERVER] Proceso finalizado correctamente.");
    process.exit(0);
  });

  // Timeout de seguridad en caso de que el cierre tarde demasiado
  setTimeout(() => {
    console.error("[SERVER] Cierre forzado por timeout (10s)");
    process.exit(1);
  }, 10000);
}

/**
 * Imprime una tabla organizada de todos los endpoints canonicos del sistema en la consola.
 * Ayuda al equipo de desarrollo a identificar las rutas disponibles rápidamente.
 * @param {number|string} port - Puerto donde escucha el servidor.
 */
function printEndpoints(port) {
  const base = `http://localhost:${port}/api`;

  const groups = [
    {
      name: "SISTEMA",
      endpoints: [`GET ${base}/health`],
    },
    {
      name: "AUTH",
      endpoints: [
        `POST ${base}/auth/register`,
        `POST ${base}/auth/login`,
        `POST ${base}/auth/refresh`,
        `POST ${base}/auth/logout`,
        `GET ${base}/auth/me`,
      ],
    },
    {
      name: "USUARIOS",
      endpoints: [
        `GET ${base}/usuarios`,
        `GET ${base}/usuarios/:id`,
        `PUT ${base}/usuarios/:id`,
        `DELETE ${base}/usuarios/:id`,
      ],
    },
    {
      name: "CLIENTES",
      endpoints: [
        `GET ${base}/clientes`,
        `GET ${base}/clientes/:id`,
        `POST ${base}/clientes`,
        `PUT ${base}/clientes/:id`,
        `DELETE ${base}/clientes/:id`,
      ],
    },
    {
      name: "PRODUCTOS",
      endpoints: [
        `GET ${base}/productos`,
        `GET ${base}/productos/:id`,
        `POST ${base}/productos`,
        `PUT ${base}/productos/:id`,
        `DELETE ${base}/productos/:id`,
      ],
    },
    {
      name: "ALMACENES",
      endpoints: [
        `GET ${base}/almacenes`,
        `GET ${base}/almacenes/:id`,
        `POST ${base}/almacenes`,
        `PUT ${base}/almacenes/:id`,
        `PATCH ${base}/almacenes/:id/estado`,
        `DELETE ${base}/almacenes/:id`,
      ],
    },
    {
      name: "IMPUESTOS",
      endpoints: [
        `GET ${base}/impuestos`,
        `GET ${base}/impuestos/:id`,
        `POST ${base}/impuestos`,
        `PUT ${base}/impuestos/:id`,
        `DELETE ${base}/impuestos/:id`,
        `PATCH ${base}/configuracion/iva`,
      ],
    },
    {
      name: "INVENTARIO",
      endpoints: [
        `GET ${base}/inventario/stock`,
        `GET ${base}/inventario/resumen`,
        `GET ${base}/inventario/movimientos`,
        `POST ${base}/inventario/ajuste`,
        `POST ${base}/inventario/traslado`,
      ],
    },
    {
      name: "FACTURACION",
      endpoints: [
        `POST ${base}/facturas`,
        `GET ${base}/facturas`,
        `GET ${base}/facturas/:id`,
        `PUT ${base}/facturas/:id/confirmar`,
        `PUT ${base}/facturas/:id/anular`,
        `POST ${base}/facturas/:id/detalles`,
        `DELETE ${base}/facturas/:id/detalles/:detalleId`,
      ],
    },
    {
      name: "PAGOS",
      endpoints: [
        `POST ${base}/pagos`,
        `GET ${base}/pagos/dashboard`,
        `GET ${base}/pagos`,
        `GET ${base}/pagos/:id`,
        `GET ${base}/pagos/factura/:id`,
        `PUT ${base}/pagos/:id/anular`,
      ],
    },
    {
      name: "NOTAS DE CREDITO",
      endpoints: [
        `POST ${base}/notas-credito`,
        `GET ${base}/notas-credito`,
        `GET ${base}/notas-credito/buscar-factura`,
        `GET ${base}/notas-credito/factura/:facturaId`,
        `GET ${base}/notas-credito/:id`,
        `PUT ${base}/notas-credito/:id/anular`,
      ],
    },
    {
      name: "REPORTES",
      endpoints: [
        `GET ${base}/reportes/ventas-mensuales`,
        `GET ${base}/reportes/productos-top`,
        `GET ${base}/reportes/inventario`,
        `GET ${base}/reportes/cartera`,
        `GET ${base}/reportes/ventas-por-cliente`,
        `GET ${base}/reportes/ventas-por-vendedor`,
        `GET ${base}/reportes/ventas/diarias`,
        `GET ${base}/reportes/ventas/rango`,
        `GET ${base}/reportes/inventario/stock-bajo`,
        `GET ${base}/reportes/inventario/valoracion`,
        `GET ${base}/reportes/clientes/top`,
        `GET ${base}/reportes/clientes/cartera`,
        `GET ${base}/reportes/dashboard/totales`,
        `GET ${base}/reportes/dashboard`,
        `GET ${base}/reportes/cierre`,
        `GET ${base}/reportes/facturas`,
        `GET ${base}/reportes/stock`,
        `GET ${base}/reportes/auditoria`,
      ],
    },
    {
      name: "CIERRE MENSUAL",
      endpoints: [
        `POST ${base}/cierre-mensual`,
        `GET ${base}/cierre-mensual`,
        `GET ${base}/cierre-mensual/resumen/:anio/:mes`,
        `GET ${base}/cierre-mensual/:anio/:mes`,
        `PUT ${base}/cierre-mensual/:anio/:mes/anular`,
      ],
    },
    {
      name: "CONFIGURACION",
      endpoints: [
        `GET ${base}/configuracion`,
        `PUT ${base}/configuracion`,
        `PATCH ${base}/configuracion/iva`,
      ],
    },
    {
      name: "VENTAS",
      endpoints: [
        `GET ${base}/ventas/estado`,
        `POST ${base}/ventas/apertura`,
        `POST ${base}/ventas/cierre`,
        `POST ${base}/ventas`,
      ],
    },
    {
      name: "PROVEEDORES",
      endpoints: [
        `GET ${base}/proveedores`,
        `GET ${base}/proveedores/:id`,
        `POST ${base}/proveedores`,
        `PUT ${base}/proveedores/:id`,
        `DELETE ${base}/proveedores/:id`,
      ],
    },
  ];

  console.log("\n=======================================================");
  console.log("ENDPOINTS DISPONIBLES (CANONICOS)");
  console.log("=======================================================");

  for (const group of groups) {
    console.log(`\n${group.name}`);
    console.log("-------------------------------------------------------");
    for (const endpoint of group.endpoints) {
      console.log(endpoint);
    }
  }

  if (env.api?.legacyRouteAliasesEnabled) {
    console.log("\n[LEGACY] Alias sin /api habilitados por ENABLE_LEGACY_ROUTES=true");
  }

  console.log("\n=======================================================\n");
}

// Inicialización del proceso
startServer();

module.exports = { getServerState, setServerState };
