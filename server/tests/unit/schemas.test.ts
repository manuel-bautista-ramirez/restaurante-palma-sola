import { crearPedidoSchema, cambiarEstadoItemSchema } from '@/schemas/pedidos.schema.js';
import { procesarPagoSchema } from '@/schemas/pagos.schema.js';
import { cambiarEstadoMesaSchema } from '@/schemas/mesas.schema.js';

describe('Validación de Esquemas Zod (DTOs)', () => {
    describe('crearPedidoSchema', () => {
        it('debe validar un pedido con estructura correcta', () => {
            const data = {
                mesa_id: 3,
                items: [
                    { producto_id: 1, cantidad: 2, observaciones: 'Término medio' },
                    { producto_id: 4, cantidad: 1 }
                ]
            };
            const result = crearPedidoSchema.safeParse(data);
            expect(result.success).toBe(true);
        });

        it('debe rechazar un pedido sin items', () => {
            const data = { mesa_id: 3, items: [] };
            const result = crearPedidoSchema.safeParse(data);
            expect(result.success).toBe(false);
        });

        it('debe rechazar mesa_id negativo o cantidad 0', () => {
            const data = {
                mesa_id: -1,
                items: [{ producto_id: 1, cantidad: 0 }]
            };
            const result = crearPedidoSchema.safeParse(data);
            expect(result.success).toBe(false);
        });
    });

    describe('cambiarEstadoItemSchema', () => {
        it('debe aceptar estados válidos', () => {
            const estados = ['pendiente', 'en_preparacion', 'listo', 'en_entrega', 'servido'];
            for (const estado of estados) {
                expect(cambiarEstadoItemSchema.safeParse({ estado }).success).toBe(true);
            }
        });

        it('debe rechazar estados inexistentes', () => {
            expect(cambiarEstadoItemSchema.safeParse({ estado: 'quemado' }).success).toBe(false);
        });
    });

    describe('procesarPagoSchema', () => {
        it('debe validar pagos mixtos correctamente', () => {
            const data = {
                cuenta_id: 15,
                pagos: [
                    { metodo_pago: 'efectivo', monto: 200, efectivo_recibido: 300 },
                    { metodo_pago: 'tarjeta', monto: 150, referencia: 'AUTH-1234' }
                ]
            };
            const result = procesarPagoSchema.safeParse(data);
            expect(result.success).toBe(true);
        });

        it('debe rechazar métodos de pago no permitidos', () => {
            const data = {
                cuenta_id: 15,
                pagos: [{ metodo_pago: 'cripto', monto: 100 }]
            };
            const result = procesarPagoSchema.safeParse(data);
            expect(result.success).toBe(false);
        });

        it('debe rechazar montos menores o iguales a cero', () => {
            const data = {
                cuenta_id: 15,
                pagos: [{ metodo_pago: 'efectivo', monto: -50 }]
            };
            const result = procesarPagoSchema.safeParse(data);
            expect(result.success).toBe(false);
        });
    });

    describe('cambiarEstadoMesaSchema', () => {
        it('debe permitir los 6 estados del plano de mesas', () => {
            const estados = ['disponible', 'ocupada', 'en_proceso', 'servido', 'esperando_pago', 'pagada'];
            for (const estado of estados) {
                expect(cambiarEstadoMesaSchema.safeParse({ estado }).success).toBe(true);
            }
        });

        it('debe rechazar estados no reconocidos', () => {
            expect(cambiarEstadoMesaSchema.safeParse({ estado: 'cerrada' }).success).toBe(false);
        });
    });
});
