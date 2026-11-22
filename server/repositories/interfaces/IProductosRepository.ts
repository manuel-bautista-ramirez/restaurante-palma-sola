export interface ProductoModificadores {
    permite_doble_guarnicion?: boolean;
    precio_doble_guarnicion?: number;
    permite_quitar_ingredientes?: boolean;
    permite_cambios?: boolean;
    [key: string]: unknown;
}

export interface ProductoEntity {
    id: number;
    categoria_id: number;
    categoria_nombre?: string;
    codigo: string;
    nombre: string;
    descripcion?: string | null;
    precio: number;
    area?: string;
    disponible?: boolean | number;
    controla_inventario?: boolean | number;
    ingredientes?: string[];
    guarniciones?: string[];
    modificadores?: ProductoModificadores;
    stock?: number;
    stock_minimo?: number;
    eliminado?: number;
    [key: string]: unknown;
}

export interface ProductoInput {
    categoria_id: number;
    codigo: string;
    nombre: string;
    descripcion?: string | null;
    precio: number;
    area?: string;
    disponible?: boolean;
    controla_inventario?: boolean;
    /** Acepta array (se serializa) o string JSON ya serializado. */
    ingredientes?: string[] | string;
    guarniciones?: string[] | string;
    modificadores?: ProductoModificadores | string;
    existencia_inicial?: number;
    existencia_minima?: number;
    stock?: number;
    stock_minimo?: number;
    [key: string]: unknown;
}

export interface CategoriaEntity {
    id: number;
    nombre: string;
    descripcion?: string | null;
    activa?: number | boolean;
}

export interface IProductosRepository {
    findAll(categoria_id?: number, area?: string): Promise<ProductoEntity[]>;
    findById(id: number): Promise<ProductoEntity | null>;
    create(data: ProductoInput): Promise<number>;
    update(id: number, data: Partial<ProductoInput>): Promise<boolean>;
    delete(id: number): Promise<{ deleted: boolean; deactivated: boolean; message: string }>;
    findCategorias(): Promise<CategoriaEntity[]>;
    createCategoria(nombre: string, descripcion?: string): Promise<CategoriaEntity>;
}
