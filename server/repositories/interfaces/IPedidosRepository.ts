export interface DetallePedidoEntity {
    id: number;
    pedido_id: number;
    producto_id: number;
    producto_nombre?: string;
    codigo?: string;
    area?: string;
    cantidad: number;
    precio_unitario: number;
    observaciones?: string | null;
    estado_item: string;
}

export interface PedidoEntity {
    id: number;
    mesa_id: number;
    mesa_numero?: number;
    mesero_id: number;
    mesero_nombre?: string;
    estado: string;
    fecha_creacion: string | Date;
    items?: DetallePedidoEntity[];
}

export interface ItemComandaInput {
    producto_id: number;
    cantidad: number;
    observaciones?: string | null;
}

export interface IPedidosRepository {
    findAll(mesa_id?: number, estado?: string, area?: string): Promise<PedidoEntity[]>;
    findById(id: number): Promise<PedidoEntity | null>;
    createTransactional(
        mesa_id: number,
        mesero_id: number,
        items: ItemComandaInput[]
    ): Promise<number>;
    updateItemEstado(pedidoId: number, itemId: number, estado: string): Promise<boolean>;
    cancelar(id: number): Promise<{ success: boolean; mesa_id: number; liberarMesa: boolean }>;
}
