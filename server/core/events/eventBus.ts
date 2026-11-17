import { EventEmitter } from 'events';
import type { MesaState, ItemState } from '../../constants/index.js';
import type { PedidoEntity } from '../../repositories/interfaces/IPedidosRepository.js';
import type { PagoEntity } from '../../repositories/interfaces/IPagosRepository.js';
import type { ProductoEntity } from '../../repositories/interfaces/IProductosRepository.js';

export type DomainEvents = {
    'pedido:creado': { pedido: PedidoEntity };
    'item:estado_cambiado': {
        pedidoId: number;
        itemId: number;
        estado: ItemState;
        productoNombre?: string;
        area?: string;
        mesaNumero?: number;
        mesero_id?: number;
        mesero_nombre?: string;
        mesero_responsable_id?: number;
        mesero_responsable_nombre?: string;
        mesero_ayudante_nombre?: string | null;
    };
    'item:eliminado': {
        pedidoId: number;
        itemId: number;
        mesaId?: number;
        mesaNumero?: number;
        productoNombre?: string;
        area?: string;
    };
    'item:cambiado': {
        pedidoId: number;
        itemId: number;
        mesaId?: number;
        mesaNumero?: number;
        productoAnterior?: string;
        nuevoProducto?: string;
        area?: string;
    };
    'pedido:cancelado': { pedidoId: number; mesaId: number };
    'mesa:estado_cambiado': { mesaId: number; estado: MesaState; mesaNumero?: number };
    'pago:procesado': { cuentaId: number; mesaId: number; total: number; pagos: PagoEntity[]; cajeroId?: number };
    'pago:confirmado': { cuentaId: number; mesaId: number; total: number; pagos?: PagoEntity[]; cajeroId?: number };
    'pago:pendiente': { cuentaId: number; mesaId: number; total: number; pagos: PagoEntity[]; meseroId?: number };
    'usuario:desactivado': { userId: number; motivo?: string };
    'usuario:foto_actualizada': { userId: number };
    'producto:actualizado': { productoId?: number; producto?: ProductoEntity | null; activo?: boolean; suspendido?: boolean };
};

class DomainEventBus extends EventEmitter {
    emitEvent<K extends keyof DomainEvents>(event: K, payload: DomainEvents[K]): boolean {
        return this.emit(event, payload);
    }

    onEvent<K extends keyof DomainEvents>(event: K, listener: (payload: DomainEvents[K]) => void): this {
        return this.on(event, listener);
    }
}

export const eventBus = new DomainEventBus();
