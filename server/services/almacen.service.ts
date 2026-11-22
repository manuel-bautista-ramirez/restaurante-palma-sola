import {
    IAlmacenRepository,
    InsumoAlmacenEntity,
    InsumoAlmacenInput,
    TipoMovimientoAlmacen
} from '../repositories/interfaces/IAlmacenRepository';
import { AppError, BadRequestError, NotFoundError } from '../core/errors/AppError';
import { Result, ok, err } from '../core/result/Result';
import { ALMACEN_CATEGORIAS, ALMACEN_MOVIMIENTOS, ALMACEN_MESSAGES } from '../constants/index.js';

const CATEGORIAS_VALIDAS = Object.values(ALMACEN_CATEGORIAS);
const TIPOS_MOVIMIENTO_VALIDOS = Object.values(ALMACEN_MOVIMIENTOS);

export class AlmacenService {
    constructor(private readonly almacenRepo: IAlmacenRepository) {}

    async getAll(categoria?: string): Promise<Result<InsumoAlmacenEntity[], AppError>> {
        const insumos = await this.almacenRepo.findAll(categoria);
        return ok(insumos);
    }

    async create(input: InsumoAlmacenInput): Promise<Result<InsumoAlmacenEntity, AppError>> {
        const error = this.validarInsumo(input);
        if (error) return err(error);

        const id = await this.almacenRepo.create(input);
        const insumo = await this.almacenRepo.findById(id);
        return ok(insumo!);
    }

    async update(id: number, input: InsumoAlmacenInput): Promise<Result<InsumoAlmacenEntity, AppError>> {
        if (!Number.isInteger(id)) {
            return err(new BadRequestError(ALMACEN_MESSAGES.INVALID_INSUMO_ID));
        }
        const error = this.validarInsumo(input);
        if (error) return err(error);

        const updated = await this.almacenRepo.update(id, input);
        if (!updated) {
            return err(new NotFoundError(ALMACEN_MESSAGES.INSUMO_NOT_FOUND));
        }
        const insumo = await this.almacenRepo.findById(id);
        return ok(insumo!);
    }

    async delete(id: number): Promise<Result<{ message: string }, AppError>> {
        if (!Number.isInteger(id)) {
            return err(new BadRequestError(ALMACEN_MESSAGES.INVALID_INSUMO_ID));
        }
        const deleted = await this.almacenRepo.delete(id);
        if (!deleted) {
            return err(new NotFoundError(ALMACEN_MESSAGES.INSUMO_NOT_FOUND));
        }
        return ok({ message: 'Insumo eliminado del almacén correctamente.' });
    }

    async registrarMovimiento(
        id: number,
        tipo: TipoMovimientoAlmacen,
        cantidad: number,
        motivo?: string
    ): Promise<Result<InsumoAlmacenEntity, AppError>> {
        if (!Number.isInteger(id)) {
            return err(new BadRequestError(ALMACEN_MESSAGES.INVALID_INSUMO_ID));
        }
        if (!TIPOS_MOVIMIENTO_VALIDOS.includes(tipo)) {
            return err(new BadRequestError(ALMACEN_MESSAGES.INVALID_MOVEMENT_TYPE));
        }
        const cantNum = Number(cantidad);
        if (isNaN(cantNum) || cantNum < 0) {
            return err(new BadRequestError(ALMACEN_MESSAGES.QUANTITY_POSITIVE));
        }

        const updated = await this.almacenRepo.registrarMovimiento(id, tipo, cantNum, motivo);
        if (!updated) {
            return err(new NotFoundError(ALMACEN_MESSAGES.INSUMO_NOT_FOUND));
        }
        const insumo = await this.almacenRepo.findById(id);
        return ok(insumo!);
    }

    private validarInsumo(input: InsumoAlmacenInput): BadRequestError | null {
        if (!input.nombre || typeof input.nombre !== 'string' || input.nombre.trim().length === 0) {
            return new BadRequestError(ALMACEN_MESSAGES.INSUMO_NAME_REQUIRED);
        }
        if (!CATEGORIAS_VALIDAS.includes(input.categoria)) {
            return new BadRequestError(ALMACEN_MESSAGES.INVALID_CATEGORY(CATEGORIAS_VALIDAS.join(' o ')));
        }
        return null;
    }
}
