/**
 * Sanitización de textos para prevenir inyección.
 * Fuente única compartida por todos los schemas.
 */

/** Caracteres permitidos: alfanuméricos, espacios, puntuación básica de negocio */
const ALLOWED_CHARS = /[^\w\s,\.\-\(\)\/]/g;
/** Variante más restrictiva para motivos/referencias (sin paréntesis ni slash) */
const ALLOWED_CHARS_STRICT = /[^\w\s,\.\-\(\)]/g;
/** Variante para referencias de pago (solo alfanumérico, espacio, guion y punto) */
const ALLOWED_CHARS_REFERENCE = /[^\w\s\-\.]/g;

export const sanitizeTexto = (val: string | null | undefined): string | null | undefined => {
    if (!val) return val;
    return val.replace(ALLOWED_CHARS, '').trim();
};

export const sanitizeMotivo = (val: string | null | undefined): string | null | undefined => {
    if (!val) return val;
    return val.replace(ALLOWED_CHARS_STRICT, '').trim();
};

export const sanitizeReferencia = (val: string | null | undefined): string | null | undefined => {
    if (!val) return val;
    return val.replace(ALLOWED_CHARS_REFERENCE, '').trim();
};
