import { eventBus } from '@/core/events/eventBus.js';
import type { PedidoEntity } from '@/repositories/interfaces/IPedidosRepository.js';

describe('DomainEventBus', () => {
    it('debe registrar y recibir eventos pedido:creado', (done) => {
        const testPedido: PedidoEntity = {
            id: 101,
            mesa_id: 5,
            mesero_id: 1,
            estado: 'pendiente',
            fecha_creacion: '2026-01-01 00:00:00',
            mesa_numero: 5,
            items: [{
                id: 1,
                pedido_id: 101,
                producto_id: 1,
                cantidad: 1,
                precio_unitario: 100,
                estado_item: 'pendiente',
                producto_nombre: 'Pescado frito',
                area: 'cocina'
            }]
        };

        const handler = (payload: { pedido: any }) => {
            expect(payload.pedido.id).toBe(101);
            expect(payload.pedido.mesa_numero).toBe(5);
            eventBus.off('pedido:creado', handler);
            done();
        };

        eventBus.onEvent('pedido:creado', handler);
        eventBus.emitEvent('pedido:creado', { pedido: testPedido });
    });

    it('debe emitir y escuchar item:estado_cambiado', (done) => {
        const handler = (payload: any) => {
            expect(payload.pedidoId).toBe(200);
            expect(payload.itemId).toBe(12);
            expect(payload.estado).toBe('listo');
            eventBus.off('item:estado_cambiado', handler);
            done();
        };

        eventBus.onEvent('item:estado_cambiado', handler);
        eventBus.emitEvent('item:estado_cambiado', {
            pedidoId: 200,
            itemId: 12,
            estado: 'listo',
            productoNombre: 'Margarita',
            area: 'bar'
        });
    });

    it('debe emitir y escuchar mesa:estado_cambiado', (done) => {
        const handler = (payload: any) => {
            expect(payload.mesaId).toBe(4);
            expect(payload.estado).toBe('servido');
            eventBus.off('mesa:estado_cambiado', handler);
            done();
        };

        eventBus.onEvent('mesa:estado_cambiado', handler);
        eventBus.emitEvent('mesa:estado_cambiado', {
            mesaId: 4,
            estado: 'servido'
        });
    });
});
