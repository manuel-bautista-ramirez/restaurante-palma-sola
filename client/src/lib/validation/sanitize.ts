/**
 * Sanitización/normalización de valores ANTES de enviar el formulario.
 * Espejo del sanitize.ts del servidor: el cliente normaliza para UX y
 * el servidor vuelve a sanitizar como capa de seguridad.
 */

/** Quita caracteres no permitidos en textos de negocio y recorta espacios. */
const ALLOWED_NEGOCIO = /[^\p{L}\p{N}\s.,()\-/'¡!¿?]/gu;

export const sanitizeTexto = (val: unknown): string =>
  String(val ?? '').replace(ALLOWED_NEGOCIO, '').replace(/\s+/g, ' ').trim();

/** Normaliza espacios y pasa a mayúsculas (códigos, referencias). */
export const sanitizeCodigo = (val: unknown): string =>
  String(val ?? '').trim().toUpperCase().replace(/\s+/g, '');

/** Número desde input: acepta coma decimal, devuelve number o null si inválido. */
export const toNumber = (val: unknown): number | null => {
  if (val === null || val === undefined || val === '') return null;
  const n = Number(String(val).trim().replace(',', '.'));
  return Number.isFinite(n) ? n : null;
};

/** Entero desde input; null si no es entero válido. */
export const toInteger = (val: unknown): number | null => {
  const n = toNumber(val);
  return n !== null && Number.isInteger(n) ? n : null;
};
