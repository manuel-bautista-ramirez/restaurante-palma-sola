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
    mesa_zona?: string | null;
    mesero_id: number;
    mesero_nombre?: string;
    mesa_mesero_id?: number | null;
    mesa_mesero_nombre?: string | null;
    cuenta_estado?: string;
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
    findAll(mesa_id?: number, estado?: string, area?: string, mesero_id?: number): Promise<PedidoEntity[]>;
    findById(id: number): Promise<PedidoEntity | null>;
    createTransactional(
        mesa_id: number,
        mesero_id: number,
        items: ItemComandaInput[]
    ): Promise<number>;
    updateItemEstado(pedidoId: number, itemId: number, estado: string): Promise<boolean>;
    /** Marca un ítem como 'entregado' por el mesero. Solo se llama desde este método. */
    marcarEntregado(pedidoId: number, itemId: number): Promise<boolean>;
    eliminarItem(pedidoId: number, itemId: number): Promise<{ success: boolean; pedidoCancelado: boolean; mesa_id: number; liberarMesa: boolean }>;
    cambiarItem(
        pedidoId: number,
        itemId: number,
        nuevoProductoId: number,
        cantidad?: number,
        observaciones?: string | null
    ): Promise<{ success: boolean; mesa_id: number; item: DetallePedidoEntity; itemAnteriorNombre: string }>;
    cancelar(id: number): Promise<{ success: boolean; mesa_id: number; liberarMesa: boolean }>;
}
