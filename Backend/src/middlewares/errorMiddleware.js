/**
 * @file errorMiddleware.js
 * @description Manejador centralizado de errores para toda la aplicación.
 * Captura excepciones, errores de base de datos (MySQL) y errores operativos (AppError),
 * traduciéndolos a respuestas JSON estandarizadas y amigables para el usuario.
 */

const { AppError } = require("../utils/AppError");
const responseHelper = require("../utils/responseHelper");
const env = require("../config/environment");

/**
 * Mapa de traducción de excepciones SQL (SIGNAL SQLSTATE '45000') a errores de negocio.
 * Permite que los errores lanzados desde Triggers o Procedimientos de MySQL
 * se muestren con mensajes claros en el Frontend.
 */
const SQL_ERROR_MAP = {
  STOCK_NEGATIVO: {
    statusCode: 409,
    message: "Stock insuficiente para completar la operación",
  },
  FACTURA_NO_BORRADOR: {
    statusCode: 409,
    message: "La factura no se encuentra en estado BORRADOR",
  },
  FACTURA_NO_MODIFICABLE: {
    statusCode: 409,
    message: "La factura no puede ser modificada en su estado actual",
  },
  MONTO_EXCEDE_TOTAL: {
    statusCode: 422,
    message: "El monto de la nota crédito excede el saldo disponible",
  },
  FACTURA_ESTADO_INVALIDO: {
    statusCode: 409,
    message: "El estado de la factura no permite esta operación",
  },
  PRODUCTO_NO_ENCONTRADO: {
    statusCode: 404,
    message: "Producto no encontrado o inactivo",
  },
  ALMACEN_NO_ENCONTRADO: {
    statusCode: 404,
    message: "Almacén no encontrado o inactivo",
  },
  ALMACEN_ORIGEN_NO_ENCONTRADO: {
    statusCode: 404,
    message: "Almacén de origen no encontrado o inactivo",
  },
  ALMACEN_DESTINO_NO_ENCONTRADO: {
    statusCode: 404,
    message: "Almacén de destino no encontrado o inactivo",
  },
  ALMACEN_ORIGEN_DESTINO_IGUALES: {
    statusCode: 400,
    message: "El almacén de origen y destino no pueden ser el mismo",
  },
  CANTIDAD_INVALIDA: {
    statusCode: 400,
    message: "La cantidad debe ser mayor a cero",
  },
  FACTURA_NO_ENCONTRADA: {
    statusCode: 404,
    message: "Factura no encontrada",
  },
  FACTURA_ESTADO_INVALIDO_PARA_NC: {
    statusCode: 409,
    message: "La factura no se encuentra en estado válido para generar nota crédito",
  },
  DETALLE_NO_ENCONTRADO_EN_FACTURA: {
    statusCode: 404,
    message: "Detalle no encontrado en la factura original",
  },
  CANTIDAD_NC_EXCEDE_DISPONIBLE: {
    statusCode: 422,
    message: "La cantidad solicitada excede la cantidad disponible para nota crédito",
  },
  SOBREPAGO_NO_PERMITIDO: {
    statusCode: 422,
    message: "El monto del pago excede el saldo pendiente de la factura",
  },
  FACTURA_NO_CONFIRMADA: {
    statusCode: 409,
    message: "La factura debe estar confirmada o pagada para registrar pagos",
  },
  PERIODO_YA_CERRADO: {
    statusCode: 409,
    message: "El periodo contable ya se encuentra cerrado",
  },
  ANIO_INVALIDO: {
    statusCode: 400,
    message: "El año proporcionado no es válido",
  },
  MES_INVALIDO: {
    statusCode: 400,
    message: "El mes proporcionado no es válido",
  },
};

/**
 * Busca si un mensaje de error de MySQL contiene alguna de las claves de negocio conocidas.
 * @param {string} sqlMessage - Mensaje de error crudo de la DB.
 * @returns {Object|null} Configuración del error mapeado o null si no se reconoce.
 */
function parseSqlSignalMessage(sqlMessage) {
  if (!sqlMessage) return null;
  for (const key of Object.keys(SQL_ERROR_MAP)) {
    if (sqlMessage.includes(key)) {
      return SQL_ERROR_MAP[key];
    }
  }
  return null;
}

/**
 * Manejador para rutas no encontradas (404 Not Found).
 * @param {import('express').Request} req - Petición.
 * @param {import('express').Response} res - Respuesta.
 */
function notFoundHandler(req, res) {
  return responseHelper.error(res, `Ruta ${req.method} ${req.originalUrl} no encontrada en este servidor`, 404);
}

/**
 * Manejador Global de Errores (Middleware de 4 parámetros).
 * Captura todos los errores lanzados con next(err) en la aplicación.
 * @param {Error} err - Objeto de error capturado.
 * @param {import('express').Request} req - Petición.
 * @param {import('express').Response} res - Respuesta.
 * @param {import('express').NextFunction} _next - Siguiente middleware (no usado).
 */
function globalErrorHandler(err, req, res, _next) {
  // 1. Manejo de excepciones personalizadas de MySQL (Triggers/Procedures)
  if (err.code === "ER_SIGNAL_EXCEPTION" || err.sqlState === "45000") {
    const mapped = parseSqlSignalMessage(err.sqlMessage || err.message);
    if (mapped) {
      return responseHelper.error(res, mapped.message, mapped.statusCode);
    }

    return res.status(422).json({
      success: false,
      message: err.sqlMessage || err.message || "REGLA_NEGOCIO_VIOLADA",
      code: "REGLA_NEGOCIO_VIOLADA",
    });
  }

  // 2. Manejo de duplicados (Unique Keys)
  if (err.code === "ER_DUP_ENTRY") {
    return responseHelper.error(res, "Ya existe un registro con estos datos únicos", 409);
  }

  // 3. Manejo de integridad referencial (Foreign Keys)
  if (err.code === "ER_NO_REFERENCED_ROW_2" || err.code === "ER_NO_REFERENCED_ROW") {
    return responseHelper.error(res, "No se puede completar la acción: El registro referenciado no existe", 422);
  }

  // 4. Manejo de AppError (Errores operativos previstos)
  if (err instanceof AppError) {
    return responseHelper.error(res, err.message, err.statusCode, err.errors);
  }

  // 5. Manejo de fallos en el parseo de JSON (Request Body corrupto)
  if (err.type === "entity.parse.failed") {
    return responseHelper.error(res, "El cuerpo de la solicitud (JSON) está mal formado", 400);
  }

  // 6. Manejo de errores genéricos o no controlados
  const statusCode = err.statusCode || 500;
  const message = statusCode === 500 ? "Error interno del servidor. Por favor intente más tarde." : err.message;

  // Registrar errores 500 en consola/logs para depuración
  if (statusCode === 500) {
    console.error(`[FATAL ERROR] ${new Date().toISOString()}`, {
      message: err.message,
      stack: env.nodeEnv === "development" ? err.stack : "Stack oculta en producción",
      url: req.originalUrl,
      method: req.method,
    });
  }

  return responseHelper.error(res, message, statusCode);
}

module.exports = {
  notFoundHandler,
  globalErrorHandler,
};

