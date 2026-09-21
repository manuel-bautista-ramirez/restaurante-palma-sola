import { z } from 'zod';

export const itemPagoSchema = z.object({
    metodo_pago: z.enum(['efectivo', 'tarjeta', 'transferencia']),
    monto: z.number({ message: 'El monto debe ser numérico' }).positive('El monto debe ser mayor a 0'),
    efectivo_recibido: z.number().nonnegative().optional(),
    referencia: z.string().trim().max(100).optional().nullable()
});

export const procesarPagoSchema = z.object({
    cuenta_id: z.number({ message: 'El ID de la cuenta debe ser numérico' }).int().positive('El ID de la cuenta debe ser positivo'),
    pagos: z.array(itemPagoSchema).min(1, 'Debe registrar al menos un método de pago')
});

export const confirmarPagoSchema = z.object({
    cuenta_id: z.number({ message: 'El ID de la cuenta debe ser numérico' }).int().positive('El ID de la cuenta debe ser positivo')
});

export type ItemPagoDTO = z.infer<typeof itemPagoSchema>;
export type ProcesarPagoDTO = z.infer<typeof procesarPagoSchema>;
export type ConfirmarPagoDTO = z.infer<typeof confirmarPagoSchema>;
