import { z } from 'zod';

// Sanitización de referencia para prevenir inyección
const sanitizeReferencia = (val: string | null | undefined) => {
    if (!val) return val;
    // Solo permitir caracteres alfanuméricos, espacios, guiones y puntos
    return val.replace(/[^\w\s\-\.]/g, '').trim();
};

export const itemPagoSchema = z.object({
    metodo_pago: z.enum(['efectivo', 'tarjeta', 'transferencia']),
    monto: z.number({ message: 'El monto debe ser numérico' }).positive('El monto debe ser mayor a 0').max(999999.99, 'El monto máximo es 999,999.99'),
    efectivo_recibido: z.number().nonnegative().max(999999.99, 'El monto máximo es 999,999.99').optional(),
    referencia: z.string().trim().max(100, 'La referencia no puede exceder 100 caracteres').optional().nullable()
        .transform(sanitizeReferencia)
});

export const procesarPagoSchema = z.object({
    cuenta_id: z.number({ message: 'El ID de la cuenta debe ser numérico' }).int().positive('El ID de la cuenta debe ser positivo'),
    pagos: z.array(itemPagoSchema).min(1, 'Debe registrar al menos un método de pago').max(10, 'Máximo 10 métodos de pago por cuenta')
});

export const confirmarPagoSchema = z.object({
    cuenta_id: z.number({ message: 'El ID de la cuenta debe ser numérico' }).int().positive('El ID de la cuenta debe ser positivo')
});

export type ItemPagoDTO = z.infer<typeof itemPagoSchema>;
export type ProcesarPagoDTO = z.infer<typeof procesarPagoSchema>;
export type ConfirmarPagoDTO = z.infer<typeof confirmarPagoSchema>;
