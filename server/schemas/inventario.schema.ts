import { z } from 'zod';
import { VALIDATION_MESSAGES as M } from '../constants/index.js';
import { INVENTARIO_TIPOS } from '../constants/index.js';
import { cantidadInventario, motivoTexto } from './fields.js';

const TIPOS_VALIDOS = Object.values(INVENTARIO_TIPOS) as [string, ...string[]];

export const restockSchema = z.object({
    cantidad: cantidadInventario,
    motivo: motivoTexto,
});

export const ajusteInventarioSchema = z.object({
    tipo: z.enum(TIPOS_VALIDOS, {
        message: M.UNO_DE('Tipo', TIPOS_VALIDOS.join(', '))
    }),
    cantidad: cantidadInventario,
    motivo: motivoTexto,
});

export type RestockDTO = z.infer<typeof restockSchema>;
export type AjusteInventarioDTO = z.infer<typeof ajusteInventarioSchema>;
