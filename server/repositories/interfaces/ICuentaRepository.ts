import type { DetallePedidoEntity } from './IPedidosRepository.js';

export interface CuentaEntity {
    id: number;
    mesa_id: number;
    pedido_id?: number;
    mesa_numero?: number;
    mesa_zona?: string;
    subtotal?: number;
    descuento?: number;
    total?: number;
    estado?: string;
    pedido_ids?: string;
    mesero_id?: number | null;
    mesero_nombre?: string | null;
    cajero_nombre?: string | null;
    items?: DetallePedidoEntity[];
    [key: string]: unknown;
}

export interface PrecuentaInput {
    mesa_id: number;
    pedido_id: number;
    descuento?: number;
}

export interface PrecuentaResult {
    id: number;
    mesa_id: number;
    pedido_id: number;
    subtotal: number;
    descuento: number;
    total: number;
}

export interface ICuentaRepository {
    findAll(): Promise<CuentaEntity[]>;
    findById(id: number): Promise<CuentaEntity | null>;
    findByMesaId(mesaId: number): Promise<CuentaEntity | null>;
    findMesaIdsConCuentaAbierta(): Promise<number[]>;
    generarPrecuenta(input: PrecuentaInput): Promise<PrecuentaResult>;
}
