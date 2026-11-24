import { z } from 'zod';
import { MESA_STATES } from '../constants/index.js';

const ESTADOS_VALIDOS = Object.values(MESA_STATES) as [string, ...string[]];

export const cambiarEstadoMesaSchema = z.object({
    estado: z.enum(ESTADOS_VALIDOS),
    cliente_reserva: z.string().trim().max(100).optional()
});

export type CambiarEstadoMesaDTO = z.infer<typeof cambiarEstadoMesaSchema>;
