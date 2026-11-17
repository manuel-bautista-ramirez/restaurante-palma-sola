import type { StockState, InventarioTipo, AlmacenMovimiento, InventarioOrigen, AjusteInventarioTipo } from '../../constants/index.js';

export interface InventarioEntity {
    id: number;
    producto_id: number;
    existencia_actual: number;
    existencia_minima: number;
    ultima_actualizacion: string;
    producto_nombre?: string;
    codigo?: string;
    precio?: number;
    area?: string;
    categoria_nombre?: string;
    estado_stock?: StockState;
}

export interface MovimientoInventarioEntity {
    id: number;
    inventario_id?: number | null;
    insumo_id?: number | null;
    origen?: InventarioOrigen;
    tipo_movimiento: InventarioTipo | AlmacenMovimiento;
    cantidad: number;
    unidad_medida?: string;
    motivo?: string;
    fecha: string;
    producto_id?: number | null;
    producto_nombre?: string;
    codigo?: string;
}

export interface RestockInput {
    producto_id: number;
    cantidad: number;
    motivo?: string;
}

export interface AjusteInput {
    producto_id: number;
    tipo: AjusteInventarioTipo;
    cantidad: number;
    motivo: string;
}

export interface IInventarioRepository {
    findAll(): Promise<InventarioEntity[]>;
    findByProductoId(productoId: number): Promise<InventarioEntity | null>;
    restock(productoId: number, cantidad: number, motivo?: string): Promise<void>;
    ajuste(productoId: number, tipo: string, cantidad: number, motivo: string): Promise<void>;
    getMovimientos(): Promise<MovimientoInventarioEntity[]>;
    actualizarExistenciaPorVenta(productoId: number, cantidad: number): Promise<void>;
}