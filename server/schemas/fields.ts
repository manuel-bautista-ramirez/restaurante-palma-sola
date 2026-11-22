import { z } from 'zod';
import { VALIDATION_MESSAGES as M } from '../constants/index.js';
import { sanitizeMotivo, sanitizeReferencia, sanitizeTexto } from './sanitize.js';

/**
 * Campos Zod reutilizables.
 * Cada builder encapsula tipo + rango + mensaje centralizado + sanitización.
 * OCP: un campo nuevo = un builder aquí; los schemas solo componen.
 */

// --- IDs positivos -------------------------------------------------------

export const idProducto = z
    .number({ message: M.ID_PRODUCTO_NUMERICO })
    .int()
    .positive(M.ID_PRODUCTO_POSITIVO);

export const idMesa = z
    .number({ message: M.ID_MESA_NUMERICO })
    .int()
    .positive(M.ID_MESA_POSITIVO);

export const idCuenta = z
    .number({ message: M.ID_CUENTA_NUMERICO })
    .int()
    .positive(M.ID_CUENTA_POSITIVO);

export const idCategoria = z
    .number({ message: M.ID_CATEGORIA_NUMERICO })
    .int()
    .positive(M.ID_CATEGORIA_POSITIVO);

// --- Cantidades ----------------------------------------------------------

/** Cantidad de un ítem dentro de una comanda/pedido (1–50). */
export const cantidadComanda = z
    .number({ message: M.CANTIDAD_NUMERICA })
    .int(M.CANTIDAD_ENTERA)
    .min(1, M.CANTIDAD_MIN_1)
    .max(50, M.CANTIDAD_MAX_50);

/** Cantidad en movimientos de inventario/almacén (entero positivo, tope 100k). */
export const cantidadInventario = z
    .number({ message: M.CANTIDAD_NUMERO })
    .int(M.CANTIDAD_ENTERA)
    .positive(M.CANTIDAD_MAYOR_CERO)
    .max(100000, M.CANTIDAD_MAX_100K);

// --- Dinero ---------------------------------------------------------------

export const montoPago = z
    .number({ message: M.MONTO_NUMERICO })
    .positive(M.MONTO_MAYOR_CERO)
    .max(999999.99, M.MONTO_MAX);

export const precioProducto = z
    .number({ message: M.PRECIO_NUMERICO })
    .positive(M.PRECIO_MAYOR_CERO)
    .max(999999.99, M.PRECIO_MAX);

// --- Textos opcionales saneados -------------------------------------------

export const observacionesTexto = z
    .string().trim().max(500, M.OBSERVACIONES_MAX_500)
    .optional().nullable();

export const motivoTexto = z
    .string().trim().max(500, M.MOTIVO_MAX_500)
    .optional().nullable()
    .transform(sanitizeMotivo);

export const referenciaPago = z
    .string().trim().max(100, M.REFERENCIA_MAX_100)
    .optional().nullable()
    .transform(sanitizeReferencia);

export const descripcionTexto = z
    .string().trim().max(500, M.DESCRIPCION_MAX_500)
    .optional().nullable()
    .transform(sanitizeTexto);

/** Nombre requerido con largo configurable (producto: 100, categoría: 50). */
export const nombreTexto = (maxChars: number, maxMessage: string) =>
    z.string().trim().min(2, M.NOMBRE_MIN_2).max(maxChars, maxMessage)
        .transform(sanitizeTexto);

export const codigoProducto = z
    .string().trim().min(1, M.CODIGO_REQUERIDO).max(50, M.CODIGO_MAX_50)
        .transform(sanitizeTexto);
