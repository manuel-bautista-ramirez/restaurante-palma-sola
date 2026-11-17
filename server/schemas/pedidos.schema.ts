import { z } from 'zod';
import { ITEM_STATES } from '../constants/index.js';

// 'entregado' se excluye: solo se alcanza vía el endpoint dedicado
// PATCH /:pedidoId/items/:itemId/entregar, nunca por el cambio genérico de estado.
const ESTADOS_EDITABLES = (Object.values(ITEM_STATES) as string[])
    .filter(s => s !== ITEM_STATES.DELIVERED) as [string, ...string[]];

export const itemPedidoSchema = z.object({
    producto_id: z.number({ message: 'El ID del producto debe ser numérico' }).int().positive('El ID del producto debe ser positivo'),
    cantidad: z.number({ message: 'La cantidad debe ser numérica' }).int().min(1, 'La cantidad mínima es 1').max(50, 'La cantidad máxima es 50'),
    observaciones: z.string().trim().max(500, 'Las observaciones no pueden exceder 500 caracteres').optional().nullable()
});

export const crearPedidoSchema = z.object({
    mesa_id: z.number({ message: 'El ID de la mesa debe ser numérico' }).int().positive('El ID de la mesa debe ser positivo'),
    items: z.array(itemPedidoSchema).min(1, 'Debe incluir al menos un producto en la comanda').max(100, 'Máximo 100 ítems por pedido')
});

export const cambiarEstadoItemSchema = z.object({
    estado: z.enum(ESTADOS_EDITABLES)
});

export const cambiarItemSchema = z.object({
    nuevo_producto_id: z.number({ message: 'El ID del producto debe ser numérico' }).int().positive('El ID del producto debe ser positivo'),
    cantidad: z.number({ message: 'La cantidad debe ser numérica' }).int().min(1, 'La cantidad mínima es 1').max(50, 'La cantidad máxima es 50').optional(),
    observaciones: z.string().trim().max(500, 'Las observaciones no pueden exceder 500 caracteres').optional().nullable()
});

export type CrearPedidoDTO = z.infer<typeof crearPedidoSchema>;
export type CambiarEstadoItemDTO = z.infer<typeof cambiarEstadoItemSchema>;
export type CambiarItemDTO = z.infer<typeof cambiarItemSchema>;
