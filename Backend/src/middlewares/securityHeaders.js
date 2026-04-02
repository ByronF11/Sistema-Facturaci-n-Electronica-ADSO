/**
 * @file securityHeaders.js
 * @description Middleware para el endurecimiento de cabeceras HTTP mediante Helmet.
 * Implementa políticas de seguridad como CSP, HSTS y protección contra clickjacking.
 */

const helmet = require("helmet");

/**
 * Configura y retorna el middleware de Helmet con directivas personalizadas.
 * @returns {import('express').RequestHandler} Middleware de seguridad configurado.
 */
function securityHeaders() {
  return helmet({
    // Política de Seguridad de Contenido (CSP)
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", "data:"],
        connectSrc: ["'self'"],
        fontSrc: ["'self'"],
        objectSrc: ["'none'"],
        frameSrc: ["'none'"],
        baseUri: ["'self'"],
        formAction: ["'self'"],
      },
    },
    crossOriginEmbedderPolicy: true,
    crossOriginOpenerPolicy: { policy: "same-origin" },
    crossOriginResourcePolicy: { policy: "same-origin" },
    dnsPrefetchControl: { allow: false },
    frameguard: { action: "deny" }, // Evita clickjacking
    hsts: {
      maxAge: 31536000,
      includeSubDomains: true,
      preload: true,
    },
    ieNoOpen: true,
    noSniff: true, // Evita el MIME-sniffing
    permittedCrossDomainPolicies: { permittedPolicies: "none" },
    referrerPolicy: { policy: "strict-origin-when-cross-origin" },
    xssFilter: true, // Habilita el filtro XSS del navegador
  });
}

module.exports = securityHeaders;

