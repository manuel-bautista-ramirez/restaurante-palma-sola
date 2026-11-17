import {
    IProductosRepository,
    ProductoEntity,
    ProductoInput,
    CategoriaEntity
} from '../repositories/interfaces/IProductosRepository';
import { AppError } from '../core/errors/AppError';
import { Result, ok } from '../core/result/Result';

export class ProductosService {
    constructor(private readonly productosRepo: IProductosRepository) {}

    async getAll(categoria_id?: number, area?: string): Promise<Result<ProductoEntity[], AppError>> {
        return ok(await this.productosRepo.findAll(categoria_id, area));
    }

    async getById(id: number): Promise<Result<ProductoEntity | null, AppError>> {
        return ok(await this.productosRepo.findById(id));
    }

    async create(data: ProductoInput): Promise<Result<number, AppError>> {
        return ok(await this.productosRepo.create(data));
    }

    async update(id: number, data: Partial<ProductoInput>): Promise<Result<boolean, AppError>> {
        return ok(await this.productosRepo.update(id, data));
    }

    async delete(id: number): Promise<Result<{ deleted: boolean; deactivated: boolean; message: string }, AppError>> {
        return ok(await this.productosRepo.delete(id));
    }

    async getCategorias(): Promise<Result<CategoriaEntity[], AppError>> {
        return ok(await this.productosRepo.findCategorias());
    }

    async createCategoria(nombre: string, descripcion?: string): Promise<Result<CategoriaEntity, AppError>> {
        return ok(await this.productosRepo.createCategoria(nombre, descripcion));
    }
}
