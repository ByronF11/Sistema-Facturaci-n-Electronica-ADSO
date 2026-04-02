/**
 * @file AppError.js
 * @description Jerarquía de clases de error personalizadas para el sistema.
 * Permite manejar errores operativos de forma estandarizada enviando códigos HTTP correctos.
 */

/**
 * Clase base para errores operativos de la aplicación.
 */
class AppError extends Error {
  /**
   * Crea una instancia de AppError.
   * @param {string} message - Mensaje de error legible.
   * @param {number} statusCode - Código de estado HTTP (ej: 404, 500).
   * @param {Array} errors - Lista opcional de detalles de error adicionales.
   */
  constructor(message, statusCode, errors = []) {
    super(message);
    this.statusCode = statusCode;
    this.isOperational = true; // Indica que es un error previsto por la lógica del negocio
    this.errors = errors;
    Error.captureStackTrace(this, this.constructor);
  }
}

/**
 * Error 400: Petición incorrecta o mal formada.
 */
class BadRequestError extends AppError {
  constructor(message = "Solicitud inválida", errors = []) {
    super(message, 400, errors);
  }
}

/**
 * Error 401: Usuario no autenticado o credenciales inválidas.
 */
class UnauthorizedError extends AppError {
  constructor(message = "No autenticado") {
    super(message, 401);
  }
}

/**
 * Error 403: Usuario autenticado pero sin permisos para la acción solicitada.
 */
class ForbiddenError extends AppError {
  constructor(message = "No tiene permisos para esta acción") {
    super(message, 403);
  }
}

/**
 * Error 404: El recurso solicitado no existe.
 */
class NotFoundError extends AppError {
  constructor(message = "Recurso no encontrado") {
    super(message, 404);
  }
}

/**
 * Error 409: Conflicto con el estado actual del servidor (ej: duplicados).
 */
class ConflictError extends AppError {
  constructor(message = "Conflicto con el estado actual del recurso") {
    super(message, 409);
  }
}

/**
 * Error 422: Datos válidos sintácticamente pero no procesables (fallo de lógica de negocio).
 */
class UnprocessableEntityError extends AppError {
  constructor(message = "Entidad no procesable", errors = []) {
    super(message, 422, errors);
  }
}

module.exports = {
  AppError,
  BadRequestError,
  UnauthorizedError,
  ForbiddenError,
  NotFoundError,
  ConflictError,
  UnprocessableEntityError,
};

