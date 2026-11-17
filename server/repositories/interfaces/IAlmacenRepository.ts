export type CategoriaAlmacen = 'frio' | 'tiempo';
export type TipoMovimientoAlmacen = 'entrada' | 'salida' | 'merma' | 'ajuste';
export type EstadoStock = 'disponible' | 'bajo' | 'agotado';

export interface InsumoAlmacenEntity {
    id: number;
    nombre: string;
    categoria: CategoriaAlmacen;
    unidad_medida: string;
    stock_actual: number;
    stock_minimo: number;
    costo_unitario: number;
    ubicacion?: string | null;
    notas?: string | null;
    estado_stock: EstadoStock;
    fecha_actualizacion: string;
    fecha_creacion: string;
}

export interface InsumoAlmacenInput {
    nombre: string;
    categoria: CategoriaAlmacen;
    unidad_medida?: string;
    stock_actual?: number;
    stock_minimo?: number;
    costo_unitario?: number;
    ubicacion?: string | null;
    notas?: string | null;
}

export interface IAlmacenRepository {
    findAll(categoria?: string): Promise<InsumoAlmacenEntity[]>;
    findById(id: number): Promise<InsumoAlmacenEntity | null>;
    create(data: InsumoAlmacenInput): Promise<number>;
    update(id: number, data: InsumoAlmacenInput): Promise<boolean>;
    delete(id: number): Promise<boolean>;
    registrarMovimiento(id: number, tipo: TipoMovimientoAlmacen, cantidad: number, motivo?: string): Promise<boolean>;
}
