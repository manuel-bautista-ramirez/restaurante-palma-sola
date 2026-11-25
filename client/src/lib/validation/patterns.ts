/**
 * Expresiones regulares reutilizables — fuente única para todo el cliente.
 * Cada patrón es inmutable y documenta qué formato valida.
 * OCP: un patrón nuevo = una entrada aquí; las reglas solo referencian.
 */
export const PATTERNS = {
  /** Solo dígitos (cantidades, números de mesa). */
  DIGITOS: /^\d+$/,

  /** Entero positivo dentro de un rango de texto (ej. "1"–"999"). */
  ENTERO_POSITIVO: /^[1-9]\d{0,5}$/,

  /** Decimal positivo con hasta 2 decimales (precios, montos). */
  MONTO: /^\d{1,7}(\.\d{1,2})?$/,

  /** Usuario: 3–50 chars, letras/números/._- (sin espacios ni símbolos raros). */
  USUARIO: /^[a-zA-Z0-9][a-zA-Z0-9._-]{2,49}$/,

  /** Nombre de persona: letras (incluye acentos), espacios, ., ', - */
  NOMBRE_PERSONA: /^[\p{L}][\p{L}\s.'\-]{1,99}$/u,

  /** Texto de negocio general: letras, números, espacios y puntuación común. */
  TEXTO_NEGOCIO: /^[\p{L}\p{N}][\p{L}\p{N}\s.,()\-\/']{0,199}$/u,

  /** Teléfono: dígitos con símbolos telefónicos comunes. */
  TELEFONO: /^[+()\-.\s\d]{7,20}$/,

  /** Correo electrónico básico. */
  EMAIL: /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/,

  /** Código de producto: alfanumérico/guion/guion bajo, 2–50 chars (se normaliza a mayúsculas). */
  CODIGO_PRODUCTO: /^[A-Za-z0-9][A-Za-z0-9\-_]{1,49}$/,
} as const;
