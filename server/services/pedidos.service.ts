import {
    IPedidosRepository,
    PedidoEntity,
    DetallePedidoEntity,
    ItemComandaInput
} from '@/repositories/interfaces/IPedidosRepository';
import { IMesasRepository } from '@/repositories/interfaces/IMesasRepository';
import { AppError, NotFoundError, BadRequestError } from '@/core/errors/AppError';
import { eventBus } from '@/core/events/eventBus';
import { Result, ok, err } from '@/core/result/Result';
import { MESA_STATES, ITEM_STATES, PEDIDO_MESSAGES, type ItemState, type MesaState } from '@/constants/index.js';

export class PedidosService {
    constructor(
        private readonly pedidosRepo: IPedidosRepository,
        private readonly mesasRepo: IMesasRepository
    ) {}

    async getAll(mesa_id?: number, estado?: string, area?: string, mesero_id?: number): Promise<Result<PedidoEntity[], AppError>> {
        const pedidos = await this.pedidosRepo.findAll(mesa_id, estado, area, mesero_id);
        return ok(pedidos);
    }

    async getById(id: number): Promise<Result<PedidoEntity, NotFoundError>> {
        const pedido = await this.pedidosRepo.findById(id);
        if (!pedido) {
            return err(new NotFoundError(PEDIDO_MESSAGES.NOT_FOUND(id)));
        }
        return ok(pedido);
    }

    async create(mesa_id: number, mesero_id: number, items: ItemComandaInput[]): Promise<Result<PedidoEntity, AppError>> {
        if (!items || items.length === 0) {
            return err(new BadRequestError(PEDIDO_MESSAGES.EMPTY_ITEMS));
        }

        const mesa = await this.mesasRepo.findById(mesa_id);
        if (!mesa) {
            return err(new NotFoundError(PEDIDO_MESSAGES.MESA_NOT_FOUND(mesa_id)));
        }

        try {
            const pedidoId = await this.pedidosRepo.createTransactional(mesa_id, mesero_id, items);
            const pedidoResult = await this.getById(pedidoId);

            if (pedidoResult.isErr()) {
                return err(pedidoResult.error);
            }

            const nuevoPedido = pedidoResult.value;

            // Notificar en tiempo real mediante el EventBus
            eventBus.emitEvent('pedido:creado', { pedido: nuevoPedido });
            eventBus.emitEvent('mesa:estado_cambiado', {
                mesaId: mesa_id,
                estado: MESA_STATES.OCCUPIED, // Pedido realizado, aún no preparando
                mesaNumero: nuevoPedido.mesa_numero
            });

            return ok(nuevoPedido);
        } catch (dbErr) {
            return err(dbErr as AppError);
        }
    }

    async updateItemEstado(pedidoId: number, itemId: number, nuevoEstado: ItemState): Promise<Result<{
        pedidoId: number;
        itemId: number;
        estado: string;
        productoNombre?: string;
        mesaNumero?: number;
    }, AppError>> {
        const pedidoResult = await this.getById(pedidoId);
        if (pedidoResult.isErr()) {
            return err(pedidoResult.error);
        }

        const pedido = pedidoResult.value;
        const item = pedido.items?.find(i => i.id === itemId);

        if (!item) {
            return err(new NotFoundError(PEDIDO_MESSAGES.ITEM_NOT_FOUND(itemId, pedidoId)));
        }

        // Idempotencia: si ya tiene el estado solicitado, responder con éxito
        if (item.estado_item === nuevoEstado) {
            return ok({
                pedidoId,
                itemId,
                estado: nuevoEstado,
                productoNombre: item.producto_nombre,
                mesaNumero: pedido.mesa_numero
            });
        }

        const updated = await this.pedidosRepo.updateItemEstado(pedidoId, itemId, nuevoEstado);
        if (!updated) {
            return err(new BadRequestError(PEDIDO_MESSAGES.ITEM_STATE_UPDATE_FAILED));
        }

        await this.sincronizarEstadoMesa(pedidoId, pedido, nuevoEstado);

        eventBus.emitEvent('item:estado_cambiado', {
            pedidoId,
            itemId,
            estado: nuevoEstado,
            productoNombre: item.producto_nombre,
            area: item.area,
            mesaNumero: pedido.mesa_numero,
            mesero_id: pedido.mesero_id,
            mesero_nombre: pedido.mesero_nombre,
            mesero_responsable_id: pedido.mesa_mesero_id ?? pedido.mesero_id,
            mesero_responsable_nombre: pedido.mesa_mesero_nombre || pedido.mesero_nombre,
            mesero_ayudante_nombre: pedido.mesero_id !== (pedido.mesa_mesero_id ?? pedido.mesero_id)
                ? pedido.mesero_nombre || null
                : null
        });

        return ok({
            pedidoId,
            itemId,
            estado: nuevoEstado,
            productoNombre: item.producto_nombre,
            mesaNumero: pedido.mesa_numero
        });
    }

    /**
     * Sincroniza el estado de la mesa según el estado del ítem:
     * - en_preparacion → mesa 'en_proceso'
     * - servido → mesa 'servido' solo si ya no quedan ítems pendientes/en preparación
     */
    private async sincronizarEstadoMesa(
        pedidoId: number,
        pedido: PedidoEntity,
        nuevoEstado: ItemState
    ): Promise<void> {
        if (!pedido.mesa_id) return;

        if (nuevoEstado === ITEM_STATES.IN_PREPARATION) {
            await this.cambiarEstadoMesa(pedido.mesa_id, MESA_STATES.IN_PROGRESS, pedido.mesa_numero);
            return;
        }

        if (nuevoEstado !== ITEM_STATES.SERVED) return;

        const pedidoActualizado = await this.getById(pedidoId);
        if (pedidoActualizado.isErr()) return;

        const itemsIncompletos = (pedidoActualizado.value.items || []).filter(
            (i) => i.estado_item === ITEM_STATES.PENDING || i.estado_item === ITEM_STATES.IN_PREPARATION
        );

        // Todos los platillos servidos → mesa 'servido'; si no, sigue 'en_proceso'
        const estadoMesa = itemsIncompletos.length === 0 ? MESA_STATES.SERVED : MESA_STATES.IN_PROGRESS;
        await this.cambiarEstadoMesa(pedido.mesa_id, estadoMesa, pedido.mesa_numero);
    }

    private async cambiarEstadoMesa(mesaId: number, estado: MesaState, mesaNumero?: number): Promise<void> {
        const updated = await this.mesasRepo.updateEstado(mesaId, estado);
        // Solo notificar si el estado realmente cambió (affectedRows = 0 si es igual)
        if (updated) {
            eventBus.emitEvent('mesa:estado_cambiado', { mesaId, estado, mesaNumero });
        }
    }

    /** Pasa la mesa a 'esperando_pago' cuando todos los ítems del pedido fueron entregados. */
    private async marcarPagoPendienteSiTodoEntregado(
        pedidoId: number,
        pedido: PedidoEntity
    ): Promise<void> {
        if (!pedido.mesa_id) return;

        const pedidoPostEntrega = await this.getById(pedidoId);
        if (pedidoPostEntrega.isErr()) return;

        const noEntregados = (pedidoPostEntrega.value.items || []).filter(
            (i) => i.estado_item !== ITEM_STATES.DELIVERED
        );

        if (noEntregados.length === 0) {
            await this.cambiarEstadoMesa(pedido.mesa_id, MESA_STATES.WAITING_PAYMENT, pedido.mesa_numero);
        }
    }

    async marcarEntregado(pedidoId: number, itemId: number): Promise<Result<{
        pedidoId: number;
        itemId: number;
        estado: string;
        productoNombre?: string;
        mesaNumero?: number;
    }, AppError>> {
        const pedidoResult = await this.getById(pedidoId);
        if (pedidoResult.isErr()) {
            return err(pedidoResult.error);
        }

        const pedido = pedidoResult.value;
        const item = pedido.items?.find(i => i.id === itemId);

        if (!item) {
            return err(new NotFoundError(PEDIDO_MESSAGES.ITEM_NOT_FOUND(itemId, pedidoId)));
        }

        // Si ya está entregado (por ejemplo, doble clic o concurrencia), responder con éxito idempotentemente
        if (item.estado_item === ITEM_STATES.DELIVERED) {
            return ok({
                pedidoId,
                itemId,
                estado: ITEM_STATES.DELIVERED,
                productoNombre: item.producto_nombre,
                mesaNumero: pedido.mesa_numero
            });
        }

        if (item.estado_item !== ITEM_STATES.READY && item.estado_item !== ITEM_STATES.IN_DELIVERY) {
            return err(new BadRequestError(PEDIDO_MESSAGES.ITEM_DELIVERY_STATE(item.estado_item)));
        }

        const updated = await this.pedidosRepo.marcarEntregado(pedidoId, itemId);
        if (!updated) {
            return err(new BadRequestError(PEDIDO_MESSAGES.ITEM_DELIVER_FAILED));
        }

        // Emitir evento para que el socket notifique a todos los clientes
        eventBus.emitEvent('item:estado_cambiado', {
            pedidoId,
            itemId,
            estado: ITEM_STATES.DELIVERED,
            productoNombre: item.producto_nombre,
            area: item.area,
            mesaNumero: pedido.mesa_numero,
            mesero_id: pedido.mesero_id,
            mesero_nombre: pedido.mesero_nombre,
            mesero_responsable_id: pedido.mesa_mesero_id ?? pedido.mesero_id,
            mesero_responsable_nombre: pedido.mesa_mesero_nombre || pedido.mesero_nombre,
            mesero_ayudante_nombre: pedido.mesero_id !== (pedido.mesa_mesero_id ?? pedido.mesero_id)
                ? pedido.mesero_nombre || null
                : null
        });

        // Si ya no quedan ítems sin entregar, la mesa pasa a 'esperando_pago'
        await this.marcarPagoPendienteSiTodoEntregado(pedidoId, pedido);

        return ok({
            pedidoId,
            itemId,
            estado: ITEM_STATES.DELIVERED,
            productoNombre: item.producto_nombre,
            mesaNumero: pedido.mesa_numero
        });
    }

    async eliminarItem(pedidoId: number, itemId: number): Promise<Result<{
        success: boolean;
        message: string;
        pedidoCancelado: boolean;
        mesa_id: number;
        liberarMesa: boolean;
    }, AppError>> {
        try {
            const pedido = await this.pedidosRepo.findById(pedidoId);
            if (!pedido) {
                return err(new NotFoundError(PEDIDO_MESSAGES.NOT_FOUND_SIMPLE(pedidoId)));
            }

            const item = (pedido.items || []).find(i => i.id === itemId);
            if (!item) {
                return err(new NotFoundError(PEDIDO_MESSAGES.ITEM_NOT_IN_PEDIDO(itemId, pedidoId)));
            }

            if (item.estado_item !== ITEM_STATES.PENDING) {
                return err(new BadRequestError(PEDIDO_MESSAGES.CANNOT_DELETE_ITEM(item.producto_nombre, item.estado_item)));
            }

            const resultado = await this.pedidosRepo.eliminarItem(pedidoId, itemId);

            // Emitir evento de ítem eliminado para actualizar KDS y comanderos
            eventBus.emitEvent('item:eliminado', {
                pedidoId,
                itemId,
                mesaId: resultado.mesa_id,
                mesaNumero: pedido.mesa_numero,
                productoNombre: item.producto_nombre,
                area: item.area
            });

            if (resultado.liberarMesa) {
                eventBus.emitEvent('mesa:estado_cambiado', {
                    mesaId: resultado.mesa_id,
                    estado: MESA_STATES.AVAILABLE
                });
            }

            return ok({
                ...resultado,
                message: PEDIDO_MESSAGES.ITEM_DELETED(item.producto_nombre)
            });
        } catch (elimErr) {
            return err(elimErr instanceof AppError ? elimErr : new BadRequestError(elimErr instanceof Error ? elimErr.message : String(elimErr)));
        }
    }

    async cambiarItem(
        pedidoId: number,
        itemId: number,
        data: { nuevo_producto_id: number; cantidad?: number; observaciones?: string }
    ): Promise<Result<{ success: boolean; message: string; mesa_id: number; item: DetallePedidoEntity }, AppError>> {
        try {
            const pedido = await this.pedidosRepo.findById(pedidoId);
            if (!pedido) {
                return err(new NotFoundError(PEDIDO_MESSAGES.NOT_FOUND_SIMPLE(pedidoId)));
            }

            const item = (pedido.items || []).find(i => i.id === itemId);
            if (!item) {
                return err(new NotFoundError(PEDIDO_MESSAGES.ITEM_NOT_IN_PEDIDO(itemId, pedidoId)));
            }

            if (item.estado_item !== ITEM_STATES.PENDING) {
                return err(new BadRequestError(PEDIDO_MESSAGES.CANNOT_CHANGE_ITEM(item.producto_nombre, item.estado_item)));
            }

            const resultado = await this.pedidosRepo.cambiarItem(
                pedidoId,
                itemId,
                data.nuevo_producto_id,
                data.cantidad,
                data.observaciones
            );

            // Emitir evento de ítem cambiado
            eventBus.emitEvent('item:cambiado', {
                pedidoId,
                itemId,
                mesaId: resultado.mesa_id,
                mesaNumero: pedido.mesa_numero,
                productoAnterior: resultado.itemAnteriorNombre,
                nuevoProducto: resultado.item.producto_nombre,
                area: resultado.item.area
            });

            return ok({
                success: true,
                message: PEDIDO_MESSAGES.ITEM_CHANGED(resultado.item.producto_nombre),
                mesa_id: resultado.mesa_id,
                item: resultado.item
            });
        } catch (cambioErr) {
            return err(cambioErr instanceof AppError ? cambioErr : new BadRequestError(cambioErr instanceof Error ? cambioErr.message : String(cambioErr)));
        }
    }

    async cancelar(id: number): Promise<Result<{ success: boolean; message: string }, AppError>> {
        try {
            const resultado = await this.pedidosRepo.cancelar(id);

            if (resultado.liberarMesa) {
                eventBus.emitEvent('mesa:estado_cambiado', {
                    mesaId: resultado.mesa_id,
                    estado: MESA_STATES.AVAILABLE
                });
            }

            eventBus.emitEvent('pedido:cancelado', {
                pedidoId: id,
                mesaId: resultado.mesa_id
            });

            return ok({ success: true, message: PEDIDO_MESSAGES.CANCELLED_SUCCESS(id) });
        } catch (cancelErr) {
            return err(cancelErr as AppError);
        }
    }
}
