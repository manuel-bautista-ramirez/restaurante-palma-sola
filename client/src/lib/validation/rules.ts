import { PATTERNS } from './patterns';
import { VALIDATION_MESSAGES as M } from './messages';

/**
 * Reglas de validación reutilizables.
 * Cada regla recibe el valor crudo del campo y devuelve el mensaje de
 * error (clave centralizada) o null si es válido.
 * OCP: una regla nueva = un builder aquí; los formularios solo componen.
 */
export type Rule = (value: unknown) => string | null;

const isBlank = (v: unknown): boolean =>
  v === null || v === undefined || (typeof v === 'string' && v.trim() === '');

/** Campo obligatorio: no vacío tras trim. */
export const required = (message: string = M.REQUIRED): Rule =>
  (value) => (isBlank(value) ? message : null);

export const minLength = (min: number, message?: string): Rule =>
  (value) => {
    if (isBlank(value)) return null; // la obligatoriedad la decide `required`
    const len = String(value).trim().length;
    return len < min ? (message ?? M.MIN_LENGTH(min)) : null;
  };

export const maxLength = (max: number, message?: string): Rule =>
  (value) => {
    if (isBlank(value)) return null;
    const len = String(value).trim().length;
    return len > max ? (message ?? M.MAX_LENGTH(max)) : null;
  };

/** El valor (string) debe cumplir el patrón regex. Vacío pasa; usar con required si aplica. */
export const matches = (pattern: RegExp, message: string = M.INVALID_FORMAT): Rule =>
  (value) => {
    if (isBlank(value)) return null;
    return pattern.test(String(value).trim()) ? null : message;
  };

/** Numérico estricto (acepta decimales con punto o coma). */
export const isNumeric = (message: string = M.NOT_NUMERIC): Rule =>
  (value) => {
    if (isBlank(value)) return null;
    const n = Number(String(value).trim().replace(',', '.'));
    return Number.isFinite(n) ? null : message;
  };

export const isInteger = (message: string = M.NOT_INTEGER): Rule =>
  (value) => {
    if (isBlank(value)) return null;
    const n = Number(String(value).trim());
    return Number.isInteger(n) ? null : message;
  };

export const positive = (message: string = M.MUST_BE_POSITIVE): Rule =>
  (value) => {
    if (isBlank(value)) return null;
    const n = Number(String(value).trim().replace(',', '.'));
    return Number.isFinite(n) && n > 0 ? null : message;
  };

export const zeroOrMore = (message: string = M.MUST_BE_ZERO_OR_MORE): Rule =>
  (value) => {
    if (isBlank(value)) return null;
    const n = Number(String(value).trim().replace(',', '.'));
    return Number.isFinite(n) && n >= 0 ? null : message;
  };

export const inRange = (min: number, max: number, message?: string): Rule =>
  (value) => {
    if (isBlank(value)) return null;
    const n = Number(String(value).trim().replace(',', '.'));
    if (!Number.isFinite(n)) return M.NOT_NUMERIC;
    return n >= min && n <= max ? null : (message ?? M.OUT_OF_RANGE(min, max));
  };

/** El valor debe pertenecer a un conjunto de opciones. */
export const oneOf = <T>(options: readonly T[], message: string = M.INVALID_OPTION): Rule =>
  (value) => {
    if (isBlank(value)) return null;
    return options.includes(value as T) ? null : message;
  };

/** Regla personalizada: la lógica vive en el call-site, el mensaje es centralizado. */
export const custom = (fn: (value: unknown) => boolean, message: string): Rule =>
  (value) => {
    if (isBlank(value)) return null;
    return fn(value) ? null : message;
  };

// --- Compuestas de dominio (reutilizables entre formularios) ---------------

export const nombrePersona = (max = 100): Rule[] => [
  required(),
  minLength(2),
  maxLength(max),
  matches(PATTERNS.NOMBRE_PERSONA, M.INVALID_NOMBRE),
];

export const textoNegocio = (max = 200, requiredMsg?: string): Rule[] => [
  required(requiredMsg),
  maxLength(max),
  matches(PATTERNS.TEXTO_NEGOCIO, M.INVALID_TEXTO),
];

export const usuarioLogin = (): Rule[] => [
  required(),
  matches(PATTERNS.USUARIO, M.INVALID_USUARIO),
];

export const passwordLogin = (): Rule[] => [required(), minLength(6)];

export const codigoProducto = (): Rule[] => [
  required(),
  matches(PATTERNS.CODIGO_PRODUCTO, M.INVALID_CODIGO),
];

export const precioPositivo = (max = 999999.99): Rule[] => [
  required(),
  isNumeric(),
  positive(),
  inRange(0.01, max),
];

export const enteroPositivo = (min = 1, max = 999): Rule[] => [
  required(),
  isInteger(),
  inRange(min, max),
];

export const telefonoOpcional = (): Rule[] => [
  maxLength(20),
  matches(PATTERNS.TELEFONO, M.INVALID_TELEFONO),
];
