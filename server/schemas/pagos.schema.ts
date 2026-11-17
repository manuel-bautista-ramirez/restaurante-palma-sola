import { z } from 'zod';
import { sanitizeReferencia } from './sanitize.js';
import { PAYMENT_METHODS } from '../constants/index.js';

const METODOS_VALIDOS = Object.values(PAYMENT_METHODS) as [string, ...string[]];

export const itemPagoSchema = z.object({
    metodo_pago: z.enum(METODOS_VALIDOS, { message: `Método de pago debe ser: ${METODOS_VALIDOS.join(', ')}` }),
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
