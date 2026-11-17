import { z } from 'zod';

export const restockSchema = z.object({
    cantidad: z
        .number({ message: 'La cantidad debe ser un número' })
        .int('La cantidad debe ser un número entero')
        .positive('La cantidad debe ser mayor a 0'),
    motivo: z.string().trim().max(255).optional(),
});

export const ajusteInventarioSchema = z.object({
    tipo: z.enum(['entrada', 'salida_merma', 'ajuste'], {
        message: 'Tipo debe ser: entrada, salida_merma o ajuste'
    }),
    cantidad: z
        .number({ message: 'La cantidad debe ser un número' })
        .int('La cantidad debe ser un número entero')
        .positive('La cantidad debe ser mayor a 0'),
    motivo: z.string().trim().max(255).optional(),
});

export type RestockDTO = z.infer<typeof restockSchema>;
export type AjusteInventarioDTO = z.infer<typeof ajusteInventarioSchema>;
