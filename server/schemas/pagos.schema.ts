import { z } from 'zod';
import { VALIDATION_MESSAGES as M } from '../constants/index.js';
import { PAYMENT_METHODS } from '../constants/index.js';
import {
    idCuenta, montoPago, referenciaPago
} from './fields.js';

const METODOS_VALIDOS = Object.values(PAYMENT_METHODS) as [string, ...string[]];

export const itemPagoSchema = z.object({
    metodo_pago: z.enum(METODOS_VALIDOS, { message: M.UNO_DE('Método de pago', METODOS_VALIDOS.join(', ')) }),
    monto: montoPago,
    efectivo_recibido: z.number().nonnegative().max(999999.99, M.MONTO_MAX).optional(),
    referencia: referenciaPago
});

export const procesarPagoSchema = z.object({
    cuenta_id: idCuenta,
    pagos: z.array(itemPagoSchema)
        .min(1, M.MIN_1_PAGO)
        .max(10, M.MAX_10_PAGOS)
});

export const confirmarPagoSchema = z.object({
    cuenta_id: idCuenta
});

export type ItemPagoDTO = z.infer<typeof itemPagoSchema>;
export type ProcesarPagoDTO = z.infer<typeof procesarPagoSchema>;
export type ConfirmarPagoDTO = z.infer<typeof confirmarPagoSchema>;
