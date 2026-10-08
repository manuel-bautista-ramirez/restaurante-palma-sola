import { z } from 'zod';

export const cambiarEstadoMesaSchema = z.object({
    estado: z.enum([
        'disponible',
        'ocupada',
        'en_proceso',
        'servido',
        'esperando_pago',
        'pagada',
        'reservada',
        'fuera_de_servicio'
    ]),
    cliente_reserva: z.string().optional()
});

export type CambiarEstadoMesaDTO = z.infer<typeof cambiarEstadoMesaSchema>;
