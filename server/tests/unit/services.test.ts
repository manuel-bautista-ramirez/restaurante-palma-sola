import { MesasService } from '@/services/mesas.service';
import { PedidosService } from '@/services/pedidos.service';
import { IMesasRepository, MesaEntity } from '@/repositories/interfaces/IMesasRepository';
import { IPedidosRepository, PedidoEntity, ItemComandaInput } from '@/repositories/interfaces/IPedidosRepository';
import { ConflictError, NotFoundError, BadRequestError } from '@/core/errors/AppError';
import { eventBus } from '@/core/events/eventBus';

// ==========================================
// MOCK REPOSITORIES EN MEMORIA (TEST DOUBLES)
// ==========================================

class MockMesasRepository implements IMesasRepository {
    private mesas: MesaEntity[] = [
        { id: 1, numero: 1, capacidad: 4, estado: 'disponible', zona: null, cliente_reserva: null },
        { id: 2, numero: 2, capacidad: 6, estado: 'ocupada', zona: null, cliente_reserva: null }
    ];

    async findAll(): Promise<MesaEntity[]> {
        return [...this.mesas];
    }

    async findById(id: number): Promise<MesaEntity | null> {
        return this.mesas.find(m => m.id === id) || null;
    }

    async findByNumero(numero: number): Promise<MesaEntity | null> {
        return this.mesas.find(m => m.numero === numero) || null;
    }

    async create(numero: number, capacidad: number, zona?: string): Promise<number> {
        const id = this.mesas.length + 1;
        this.mesas.push({ id, numero, capacidad, estado: 'disponible', zona: zona ?? null, cliente_reserva: null });
        return id;
    }

    async update(id: number, numero?: number, capacidad?: number, zona?: string): Promise<boolean> {
        const mesa = this.mesas.find(m => m.id === id);
        if (!mesa) return false;
        if (numero !== undefined) mesa.numero = numero;
        if (capacidad !== undefined) mesa.capacidad = capacidad;
        if (zona !== undefined) mesa.zona = zona;
        return true;
    }

    async updateEstado(id: number, estado: string, clienteReserva?: string): Promise<boolean> {
        const mesa = this.mesas.find(m => m.id === id);
        if (!mesa) return false;
        mesa.estado = estado;
        if (clienteReserva !== undefined) mesa.cliente_reserva = clienteReserva;
        return true;
    }

    async delete(id: number): Promise<boolean> {
        const idx = this.mesas.findIndex(m => m.id === id);
        if (idx === -1) return false;
        this.mesas.splice(idx, 1);
        return true;
    }
}

class MockPedidosRepository implements IPedidosRepository {
    private pedidos: PedidoEntity[] = [];

    async findAll(): Promise<PedidoEntity[]> {
        return [...this.pedidos];
    }

    async findById(id: number): Promise<PedidoEntity | null> {
        return this.pedidos.find(p => p.id === id) || null;
    }

    setMesaResponsable(pedidoId: number, meseroId: number, meseroNombre: string): void {
        const pedido = this.pedidos.find(p => p.id === pedidoId);
        if (!pedido) return;
        pedido.mesa_mesero_id = meseroId;
        pedido.mesa_mesero_nombre = meseroNombre;
    }

    async createTransactional(mesa_id: number, mesero_id: number, items: ItemComandaInput[]): Promise<number> {
        const id = this.pedidos.length + 1;
        this.pedidos.push({
            id,
            mesa_id,
            mesa_numero: 1,
            mesero_id,
            mesero_nombre: 'Carlos',
            estado: 'pendiente',
            fecha_creacion: new Date(),
            items: items.map((it, idx) => ({
                id: idx + 1,
                pedido_id: id,
                producto_id: it.producto_id,
                producto_nombre: 'Platillo Test',
                area: 'cocina',
                cantidad: it.cantidad,
                precio_unitario: 100,
                estado_item: 'pendiente'
            }))
        });
        return id;
    }

    async updateItemEstado(pedidoId: number, itemId: number, estado: string): Promise<boolean> {
        const pedido = this.pedidos.find(p => p.id === pedidoId);
        if (!pedido || !pedido.items) return false;
        const item = pedido.items.find(i => i.id === itemId);
        if (!item) return false;
        item.estado_item = estado;
        return true;
    }

    async marcarEntregado(pedidoId: number, itemId: number): Promise<boolean> {
        const pedido = this.pedidos.find(p => p.id === pedidoId);
        const item = pedido?.items?.find(i => i.id === itemId);
        if (!item) return false;
        item.estado_item = 'entregado';
        return true;
    }

    async eliminarItem(pedidoId: number, itemId: number): Promise<{ success: boolean; pedidoCancelado: boolean; mesa_id: number; liberarMesa: boolean }> {
        const pedido = this.pedidos.find(p => p.id === pedidoId);
        if (!pedido?.items) return { success: false, pedidoCancelado: false, mesa_id: 0, liberarMesa: false };
        const idx = pedido.items.findIndex(i => i.id === itemId);
        if (idx === -1) return { success: false, pedidoCancelado: false, mesa_id: pedido.mesa_id, liberarMesa: false };
        pedido.items.splice(idx, 1);
        const pedidoCancelado = pedido.items.length === 0;
        if (pedidoCancelado) pedido.estado = 'cancelado';
        return { success: true, pedidoCancelado, mesa_id: pedido.mesa_id, liberarMesa: pedidoCancelado };
    }

    async cambiarItem(
        pedidoId: number,
        itemId: number,
        nuevoProductoId: number,
        cantidad?: number,
        observaciones?: string | null
    ): Promise<{ success: boolean; mesa_id: number; item: any; itemAnteriorNombre: string }> {
        const pedido = this.pedidos.find(p => p.id === pedidoId);
        const item = pedido?.items?.find(i => i.id === itemId);
        if (!pedido || !item) throw new NotFoundError('Ítem no encontrado');
        const itemAnteriorNombre = item.producto_nombre || '';
        item.producto_id = nuevoProductoId;
        item.producto_nombre = 'Platillo Test';
        if (cantidad !== undefined) item.cantidad = cantidad;
        if (observaciones !== undefined) item.observaciones = observaciones;
        return { success: true, mesa_id: pedido.mesa_id, item, itemAnteriorNombre };
    }

    async cancelar(id: number): Promise<{ success: boolean; mesa_id: number; liberarMesa: boolean }> {
        const pedido = this.pedidos.find(p => p.id === id);
        if (!pedido) throw new NotFoundError('No existe');
        pedido.estado = 'cancelado';
        return { success: true, mesa_id: pedido.mesa_id, liberarMesa: true };
    }
}

// ==========================================
// PRUEBAS DE SERVICIOS CON RESULT PATTERN Y DI
// ==========================================

describe('Inyección de Dependencias + Patrón Result (MesasService y PedidosService)', () => {
    let mockMesasRepo: MockMesasRepository;
    let mockPedidosRepo: MockPedidosRepository;
    let mesasService: MesasService;
    let pedidosService: PedidosService;

    beforeEach(() => {
        mockMesasRepo = new MockMesasRepository();
        mockPedidosRepo = new MockPedidosRepository();
        mesasService = new MesasService(mockMesasRepo);
        pedidosService = new PedidosService(mockPedidosRepo, mockMesasRepo);
    });

    describe('MesasService con Result<T, E>', () => {
        it('debe retornar Ok con todas las mesas', async () => {
            const result = await mesasService.getAll();
            expect(result.isOk()).toBe(true);
            if (result.isOk()) {
                expect(result.value).toHaveLength(2);
                expect(result.value[0].numero).toBe(1);
            }
        });

        it('debe retornar Err(ConflictError) al intentar crear mesa duplicada', async () => {
            const result = await mesasService.create(1, 4);
            expect(result.isErr()).toBe(true);
            if (result.isErr()) {
                expect(result.error).toBeInstanceOf(ConflictError);
                expect(result.error.statusCode).toBe(409);
            }
        });

        it('debe retornar Ok con el estado de mesa actualizado', async () => {
            const result = await mesasService.updateEstado(1, 'en_proceso');
            expect(result.isOk()).toBe(true);
            if (result.isOk()) {
                expect(result.value.estado).toBe('en_proceso');
            }

            const mesaResult = await mesasService.getById(1);
            expect(mesaResult.isOk()).toBe(true);
            if (mesaResult.isOk()) {
                expect(mesaResult.value.estado).toBe('en_proceso');
            }
        });

        it('debe retornar Err(BadRequestError) al intentar eliminar mesa no disponible', async () => {
            const result = await mesasService.remove(2);
            expect(result.isErr()).toBe(true);
            if (result.isErr()) {
                expect(result.error).toBeInstanceOf(BadRequestError);
            }
        });
    });

    describe('PedidosService con Result<T, E>', () => {
        it('debe retornar Ok con la comanda creada', async () => {
            const result = await pedidosService.create(1, 10, [
                { producto_id: 1, cantidad: 2, observaciones: 'Sin picante' }
            ]);

            expect(result.isOk()).toBe(true);
            if (result.isOk()) {
                expect(result.value.id).toBe(1);
                expect(result.value.items).toHaveLength(1);
                expect(result.value.items![0].cantidad).toBe(2);
            }
        });

        it('debe retornar Err(NotFoundError) al crear comanda en mesa inexistente', async () => {
            const result = await pedidosService.create(999, 10, [{ producto_id: 1, cantidad: 1 }]);
            expect(result.isErr()).toBe(true);
            if (result.isErr()) {
                expect(result.error).toBeInstanceOf(NotFoundError);
                expect(result.error.statusCode).toBe(404);
            }
        });

        it('debe retornar Ok con el item actualizado a listo', async () => {
            await pedidosService.create(1, 10, [{ producto_id: 1, cantidad: 1 }]);
            const result = await pedidosService.updateItemEstado(1, 1, 'listo');
            expect(result.isOk()).toBe(true);
            if (result.isOk()) {
                expect(result.value.estado).toBe('listo');
            }
        });

        it('debe notificar al responsable y distinguir al mesero que capturó el pedido', async () => {
            await pedidosService.create(1, 20, [{ producto_id: 1, cantidad: 1 }]);
            mockPedidosRepo.setMesaResponsable(1, 10, 'Mesero responsable');
            let evento: unknown;
            const listener = (payload: unknown) => {
                evento = payload;
            };
            eventBus.once('item:estado_cambiado', listener);

            await pedidosService.updateItemEstado(1, 1, 'listo');

            expect(evento).toEqual(expect.objectContaining({
                mesero_id: 20,
                mesero_nombre: 'Carlos',
                mesero_responsable_id: 10,
                mesero_responsable_nombre: 'Mesero responsable',
                mesero_ayudante_nombre: 'Carlos'
            }));
            eventBus.off('item:estado_cambiado', listener);
        });
    });
});
