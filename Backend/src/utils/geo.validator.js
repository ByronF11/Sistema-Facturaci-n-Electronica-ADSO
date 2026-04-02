/**
 * @file geo.validator.js
 * @description Validador geográfico basado en el estándar DIVIPOLA de Colombia.
 * Asegura que los nombres de municipios y departamentos coincidan con la base de datos nacional.
 */

const { COLOMBIA_DATA } = require("../constants/colombia");

/**
 * Normaliza un texto para comparaciones seguras (quita acentos, espacios y pasa a minúsculas).
 * @param {string} text - Texto a normalizar.
 * @returns {string} Texto normalizado.
 */
const normalize = (text) =>
  (text || "").trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

/**
 * Validador compatible con express-validator para comprobar la existencia de un municipio.
 * El formato esperado es "Nombre Municipio, Nombre Departamento".
 * @param {string} value - Valor a validar.
 * @returns {boolean} True si es válido.
 * @throws {Error} Si el formato es incorrecto o la ubicación no existe en DIVIPOLA.
 */
const validateMunicipio = (value) => {
  if (!value) return true; // Si es opcional, se delega a .optional() en el esquema

  const parts = String(value)
    .split(",")
    .map((segment) => segment.trim())
    .filter(Boolean);

  const departamento = parts.pop();
  const municipio = parts.join(", ").trim();

  if (!municipio || !departamento) {
    throw new Error('El formato de ubicación debe ser "Municipio, Departamento"');
  }

  const normalizedMun = normalize(municipio);
  const normalizedDep = normalize(departamento);

  // Buscar el departamento en la base de datos constante
  const foundDept = COLOMBIA_DATA.find((d) => normalize(d.departamento) === normalizedDep);

  if (!foundDept) {
    throw new Error(`El departamento "${departamento}" no es válido en el territorio colombiano`);
  }

  // Buscar el municipio dentro del departamento encontrado
  const foundMun = foundDept.municipios.find((m) => normalize(m) === normalizedMun);

  if (!foundMun) {
    throw new Error(`El municipio "${municipio}" no pertenece al departamento de ${departamento} o no es válido`);
  }

  return true;
};

module.exports = { validateMunicipio };

