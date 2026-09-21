import { ItemPagoDTO } from '@/schemas/pagos.schema';

export interface CuentaEntity {
    id: number;
    mesa_id: number;
    pedido_id: number;
    subtotal: number;
    descuento: number;
    total: number;
    estado: string;
    mesero_id?: number | null;
    cajero_id?: number | null;
}

export interface PagoEntity {
    id: number;
    cuenta_id: number;
    cajero_id: number;
    metodo_pago: string;
    monto: number;
    efectivo_recibido: number;
    cambio: number;
    referencia?: string | null;
    fecha_pago: string | Date;
}

export interface IPagosRepository {
    findAll(): Promise<any[]>;
    findCuentaById(id: number): Promise<CuentaEntity | null>;
    findCuentasByMesaId(mesa_id: number): Promise<CuentaEntity[]>;
    findPagosByMesaId(mesa_id: number): Promise<PagoEntity[]>;
    procesarPagoPendiente(
        cuenta: CuentaEntity,
        mesero_id: number,
        pagos: ItemPagoDTO[]
    ): Promise<PagoEntity[]>;
    confirmarPago(cuenta_id: number, cajero_id: number): Promise<CuentaEntity>;
    procesarPagoTransaccional(
        cuenta: CuentaEntity,
        cajero_id: number,
        pagos: ItemPagoDTO[]
    ): Promise<PagoEntity[]>;
}
