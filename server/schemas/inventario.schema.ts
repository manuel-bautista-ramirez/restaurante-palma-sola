import { z } from 'zod';
import { sanitizeMotivo } from './sanitize.js';
import { INVENTARIO_TIPOS } from '../constants/index.js';

const TIPOS_VALIDOS = Object.values(INVENTARIO_TIPOS) as [string, ...string[]];

export const restockSchema = z.object({
    cantidad: z
        .number({ message: 'La cantidad debe ser un número' })
        .int('La cantidad debe ser un número entero')
        .positive('La cantidad debe ser mayor a 0')
        .max(100000, 'La cantidad máxima es 100,000'),
    motivo: z.string().trim().max(500, 'El motivo no puede exceder 500 caracteres').optional().nullable()
        .transform(sanitizeMotivo),
});

export const ajusteInventarioSchema = z.object({
    tipo: z.enum(TIPOS_VALIDOS, {
        message: `Tipo debe ser: ${TIPOS_VALIDOS.join(', ')}`
    }),
    cantidad: z
        .number({ message: 'La cantidad debe ser un número' })
        .int('La cantidad debe ser un número entero')
        .positive('La cantidad debe ser mayor a 0')
        .max(100000, 'La cantidad máxima es 100,000'),
    motivo: z.string().trim().max(500, 'El motivo no puede exceder 500 caracteres').optional().nullable()
        .transform(sanitizeMotivo),
});

export type RestockDTO = z.infer<typeof restockSchema>;
export type AjusteInventarioDTO = z.infer<typeof ajusteInventarioSchema>;
