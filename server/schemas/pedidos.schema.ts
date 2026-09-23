import { z } from 'zod';

export const itemPedidoSchema = z.object({
    producto_id: z.number({ message: 'El ID del producto debe ser numérico' }).int().positive('El ID del producto debe ser positivo'),
    cantidad: z.number({ message: 'La cantidad debe ser numérica' }).int().min(1, 'La cantidad mínima es 1'),
    observaciones: z.string().trim().max(255).optional().nullable()
});

export const crearPedidoSchema = z.object({
    mesa_id: z.number({ message: 'El ID de la mesa debe ser numérico' }).int().positive('El ID de la mesa debe ser positivo'),
    items: z.array(itemPedidoSchema).min(1, 'Debe incluir al menos un producto en la comanda')
});

export const cambiarEstadoItemSchema = z.object({
    estado: z.enum(['pendiente', 'en_preparacion', 'listo', 'en_entrega', 'servido'])
});

export type CrearPedidoDTO = z.infer<typeof crearPedidoSchema>;
export type CambiarEstadoItemDTO = z.infer<typeof cambiarEstadoItemSchema>;
