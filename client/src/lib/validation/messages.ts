/**
 * Mensajes de validación centralizados — nunca hardcodear errores en reglas ni formularios.
 * Espejo del VALIDATION_MESSAGES del servidor para consistencia UX.
 */
export const VALIDATION_MESSAGES = {
  // Requeridos
  REQUIRED: 'Este campo es obligatorio',
  REQUIRED_GENERIC: (field: string) => `El campo ${field} es obligatorio`,

  // Longitudes
  MIN_LENGTH: (min: number) => `Debe tener al menos ${min} caracteres`,
  MAX_LENGTH: (max: number) => `No puede exceder ${max} caracteres`,

  // Patrones
  INVALID_FORMAT: 'El formato no es válido',
  INVALID_USUARIO: 'Usuario inválido: usa 3-50 letras, números, punto, guion o guion bajo',
  INVALID_NOMBRE: 'Nombre inválido: usa solo letras, espacios y signos básicos',
  INVALID_TEXTO: 'Contiene caracteres no permitidos',
  INVALID_TELEFONO: 'Teléfono inválido',
  INVALID_EMAIL: 'Correo electrónico inválido',
  INVALID_CODIGO: 'Código inválido: usa mayúsculas, números, guion o guion bajo',

  // Numéricos
  NOT_NUMERIC: 'Debe ser un número',
  NOT_INTEGER: 'Debe ser un número entero',
  MUST_BE_POSITIVE: 'Debe ser mayor a 0',
  MUST_BE_ZERO_OR_MORE: 'No puede ser negativo',
  OUT_OF_RANGE: (min: number, max: number) => `Debe estar entre ${min} y ${max}`,

  // Conjuntos
  INVALID_OPTION: 'Opción no válida',
} as const;
