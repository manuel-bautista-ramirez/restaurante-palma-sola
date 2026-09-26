import { EventEmitter } from 'events';

export type DomainEvents = {
    'pedido:creado': { pedido: any };
    'item:estado_cambiado': {
        pedidoId: number;
        itemId: number;
        estado: string;
        productoNombre?: string;
        area?: string;
        mesaNumero?: number;
        mesero_id?: number;
    };
    'item:eliminado': {
        pedidoId: number;
        itemId: number;
        mesaId?: number;
        mesaNumero?: number;
        productoNombre?: string;
        area?: string;
    };
    'pedido:cancelado': { pedidoId: number; mesaId: number };
    'mesa:estado_cambiado': { mesaId: number; estado: string; mesaNumero?: number };
    'pago:procesado': { cuentaId: number; mesaId: number; total: number; pagos: any[] };
    'pago:confirmado': { cuentaId: number; mesaId: number; total: number; pagos: any[] };
    'pago:pendiente': { cuentaId: number; mesaId: number; total: number; pagos: any[] };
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
