import { z } from 'zod';

// Sanitización de motivos para prevenir inyección
const sanitizeMotivo = (val: string | null | undefined) => {
    if (!val) return val;
    // Solo permitir caracteres alfanuméricos, espacios, comas, puntos y signos básicos
    return val.replace(/[^\w\s,\.\-\(\)]/g, '').trim();
};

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
    tipo: z.enum(['entrada', 'salida_merma', 'ajuste'], {
        message: 'Tipo debe ser: entrada, salida_merma o ajuste'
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
