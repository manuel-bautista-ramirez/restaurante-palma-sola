import {
    IPedidosRepository,
    PedidoEntity,
    ItemComandaInput
} from '@/repositories/interfaces/IPedidosRepository';
import { IMesasRepository } from '@/repositories/interfaces/IMesasRepository';
import { AppError, NotFoundError, BadRequestError } from '@/core/errors/AppError';
import { eventBus } from '@/core/events/eventBus';
import { Result, ok, err } from '@/core/result/Result';
import { MESA_STATES, ITEM_STATES, type ItemState } from '@/constants/index.js';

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
            return err(new NotFoundError(`El pedido #${id} no fue encontrado.`));
        }
        return ok(pedido);
    }

    async create(mesa_id: number, mesero_id: number, items: ItemComandaInput[]): Promise<Result<PedidoEntity, AppError>> {
        if (!items || items.length === 0) {
            return err(new BadRequestError('El pedido debe incluir al menos un producto.'));
        }

        const mesa = await this.mesasRepo.findById(mesa_id);
        if (!mesa) {
            return err(new NotFoundError(`La mesa con ID ${mesa_id} no existe.`));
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
        } catch (dbErr: any) {
            return err(dbErr);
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
            return err(new NotFoundError(`Ítem #${itemId} no encontrado en el pedido #${pedidoId}.`));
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
            return err(new BadRequestError('No se pudo actualizar el estado del ítem.'));
        }

        // Si el estado es 'en_preparacion', notificar cambio de estado de mesa a 'en_proceso' (Preparando)
        if (nuevoEstado === ITEM_STATES.IN_PREPARATION && pedido.mesa_id) {
            await this.mesasRepo.updateEstado(pedido.mesa_id, MESA_STATES.IN_PROGRESS);
            eventBus.emitEvent('mesa:estado_cambiado', {
                mesaId: pedido.mesa_id,
                estado: MESA_STATES.IN_PROGRESS,
                mesaNumero: pedido.mesa_numero
            });
        }

        // Si el estado es 'servido', solo pasar la mesa a 'servido' si ya se completaron TODOS los platillos
        if (nuevoEstado === ITEM_STATES.SERVED && pedido.mesa_id) {
            const pedidoActualizado = await this.getById(pedidoId);
            if (pedidoActualizado.isOk()) {
                const itemsIncompletos = (pedidoActualizado.value.items || []).filter(
                    (i: any) => i.estado_item === ITEM_STATES.PENDING || i.estado_item === ITEM_STATES.IN_PREPARATION
                );

                if (itemsIncompletos.length === 0) {
                    // Todos los platillos fueron preparados/servidos -> la mesa completa pasa a 'servido'
                    await this.mesasRepo.updateEstado(pedido.mesa_id, MESA_STATES.SERVED);
                    eventBus.emitEvent('mesa:estado_cambiado', {
                        mesaId: pedido.mesa_id,
                        estado: MESA_STATES.SERVED,
                        mesaNumero: pedido.mesa_numero
                    });
                } else {
                    // Aún hay platillos pendientes o en preparación -> la mesa sigue en 'en_proceso' (Preparando)
                    await this.mesasRepo.updateEstado(pedido.mesa_id, MESA_STATES.IN_PROGRESS);
                    eventBus.emitEvent('mesa:estado_cambiado', {
                        mesaId: pedido.mesa_id,
                        estado: MESA_STATES.IN_PROGRESS,
                        mesaNumero: pedido.mesa_numero
                    });
                }
            }
        }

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
            return err(new NotFoundError(`Ítem #${itemId} no encontrado en el pedido #${pedidoId}.`));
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
            return err(new BadRequestError(`El ítem debe estar en estado '${ITEM_STATES.READY}' o '${ITEM_STATES.IN_DELIVERY}' para poder entregarlo. Estado actual: '${item.estado_item}'.`));
        }

        const updated = await this.pedidosRepo.marcarEntregado(pedidoId, itemId);
        if (!updated) {
            return err(new BadRequestError('No se pudo marcar el ítem como entregado.'));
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

        // Verificar si todos los ítems fueron entregados para actualizar estado de mesa a 'servido'
        const pedidoPostEntrega = await this.getById(pedidoId);
        if (pedidoPostEntrega.isOk()) {
            const noEntregados = (pedidoPostEntrega.value.items || []).filter(
                (i: any) => i.estado_item !== ITEM_STATES.DELIVERED
            );
            if (noEntregados.length === 0 && pedido.mesa_id) {
                await this.mesasRepo.updateEstado(pedido.mesa_id, MESA_STATES.WAITING_PAYMENT);
                eventBus.emitEvent('mesa:estado_cambiado', {
                    mesaId: pedido.mesa_id,
                    estado: MESA_STATES.WAITING_PAYMENT,
                    mesaNumero: pedido.mesa_numero
                });
            }
        }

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
                return err(new NotFoundError(`El pedido #${pedidoId} no existe.`));
            }

            const item = (pedido.items || []).find(i => i.id === itemId);
            if (!item) {
                return err(new NotFoundError(`El ítem #${itemId} no pertenece al pedido #${pedidoId}.`));
            }

            if (item.estado_item !== ITEM_STATES.PENDING) {
                return err(new BadRequestError(`No se puede eliminar el producto "${item.producto_nombre}" porque ya se encuentra en estado '${item.estado_item}' (solo se puede eliminar antes de iniciar su preparación).`));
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
                message: `"${item.producto_nombre}" eliminado del pedido.`
            });
        } catch (elimErr: any) {
            return err(elimErr instanceof AppError ? elimErr : new BadRequestError(elimErr.message));
        }
    }

    async cambiarItem(
        pedidoId: number,
        itemId: number,
        data: { nuevo_producto_id: number; cantidad?: number; observaciones?: string }
    ): Promise<Result<{ success: boolean; message: string; mesa_id: number; item: any }, AppError>> {
        try {
            const pedido = await this.pedidosRepo.findById(pedidoId);
            if (!pedido) {
                return err(new NotFoundError(`El pedido #${pedidoId} no existe.`));
            }

            const item = (pedido.items || []).find(i => i.id === itemId);
            if (!item) {
                return err(new NotFoundError(`El ítem #${itemId} no pertenece al pedido #${pedidoId}.`));
            }

            if (item.estado_item !== ITEM_STATES.PENDING) {
                return err(new BadRequestError(`No se puede cambiar el platillo "${item.producto_nombre}" porque ya se encuentra en estado '${item.estado_item}' (solo se puede cambiar antes de iniciar su preparación).`));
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
                message: `Platillo cambiado exitosamente por "${resultado.item.producto_nombre}".`,
                mesa_id: resultado.mesa_id,
                item: resultado.item
            });
        } catch (cambioErr: any) {
            return err(cambioErr instanceof AppError ? cambioErr : new BadRequestError(cambioErr.message));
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

            return ok({ success: true, message: `Pedido #${id} cancelado exitosamente.` });
        } catch (cancelErr: any) {
            return err(cancelErr);
        }
    }
}
