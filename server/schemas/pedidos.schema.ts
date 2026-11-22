import { z } from 'zod';
import { VALIDATION_MESSAGES as M } from '../constants/index.js';
import { ITEM_STATES } from '../constants/index.js';
import {
    idProducto, idMesa, cantidadComanda, observacionesTexto
} from './fields.js';

// 'entregado' se excluye: solo se alcanza vía el endpoint dedicado
// PATCH /:pedidoId/items/:itemId/entregar, nunca por el cambio genérico de estado.
const ESTADOS_EDITABLES = (Object.values(ITEM_STATES) as string[])
    .filter(s => s !== ITEM_STATES.DELIVERED) as [string, ...string[]];

export const itemPedidoSchema = z.object({
    producto_id: idProducto,
    cantidad: cantidadComanda,
    observaciones: observacionesTexto
});

export const crearPedidoSchema = z.object({
    mesa_id: idMesa,
    items: z.array(itemPedidoSchema)
        .min(1, M.MIN_1_ITEM_PEDIDO)
        .max(100, M.MAX_100_ITEMS)
});

export const cambiarEstadoItemSchema = z.object({
    estado: z.enum(ESTADOS_EDITABLES)
});

export const cambiarItemSchema = z.object({
    nuevo_producto_id: idProducto,
    cantidad: cantidadComanda.optional(),
    observaciones: observacionesTexto
});

export type CrearPedidoDTO = z.infer<typeof crearPedidoSchema>;
export type CambiarEstadoItemDTO = z.infer<typeof cambiarEstadoItemSchema>;
export type CambiarItemDTO = z.infer<typeof cambiarItemSchema>;
