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
    'mesa:estado_cambiado': { mesaId: number; estado: string; mesaNumero?: number };
    'pago:procesado': { cuentaId: number; mesaId: number; total: number; pagos: any[]; cajeroId?: number };
    'pago:confirmado': { cuentaId: number; mesaId: number; total: number; pagos?: any[]; cajeroId?: number };
    'pago:pendiente': { cuentaId: number; mesaId: number; total: number; pagos: any[]; meseroId?: number };
    'usuario:desactivado': { userId: number; motivo?: string };
    'usuario:foto_actualizada': { userId: number };
    'producto:actualizado': { productoId?: number; producto?: any; activo?: boolean; suspendido?: boolean };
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
