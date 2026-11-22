import {
    IInventarioRepository,
    InventarioEntity,
    MovimientoInventarioEntity,
    RestockInput,
    AjusteInput
} from '@/repositories/interfaces/IInventarioRepository';
import { AppError, NotFoundError, BadRequestError } from '@/core/errors/AppError';
import { Result, ok, err } from '@/core/result/Result';
import { INVENTARIO_TIPOS, INVENTARIO_MESSAGES } from '@/constants/index.js';

export class InventarioService {
    constructor(private readonly inventarioRepo: IInventarioRepository) {}

    async getAll(): Promise<Result<InventarioEntity[], AppError>> {
        const inventario = await this.inventarioRepo.findAll();
        return ok(inventario);
    }

    async getByProductoId(productoId: number): Promise<Result<InventarioEntity, NotFoundError>> {
        const inventario = await this.inventarioRepo.findByProductoId(productoId);
        if (!inventario) {
            return err(new NotFoundError(INVENTARIO_MESSAGES.INVENTORY_NOT_FOUND(productoId)));
        }
        return ok(inventario);
    }

    async restock(input: RestockInput): Promise<Result<{ message: string; producto_id: number }, AppError>> {
        const { producto_id, cantidad, motivo } = input;

        if (!cantidad || cantidad <= 0) {
            return err(new BadRequestError(INVENTARIO_MESSAGES.QUANTITY_POSITIVE));
        }

        const inventario = await this.inventarioRepo.findByProductoId(producto_id);
        if (!inventario) {
            return err(new NotFoundError(INVENTARIO_MESSAGES.NOT_FOUND_INVENTORY));
        }

        await this.inventarioRepo.restock(producto_id, cantidad, motivo);

        return ok({
            message: `Stock actualizado: +${cantidad} unidades`,
            producto_id
        });
    }

    async ajuste(input: AjusteInput): Promise<Result<{ message: string; producto_id: number; tipo: string; cantidad: number }, AppError>> {
        const { producto_id, tipo, cantidad, motivo } = input;

        const tiposValidos = [INVENTARIO_TIPOS.WASTE_EXIT, INVENTARIO_TIPOS.ADJUSTMENT];
        if (!tiposValidos.includes(tipo)) {
            return err(new BadRequestError(INVENTARIO_MESSAGES.INVALID_TYPE(tiposValidos.join(', '))));
        }

        if (!cantidad || !motivo) {
            return err(new BadRequestError(INVENTARIO_MESSAGES.QUANTITY_AND_REASON_REQUIRED));
        }

        const inventario = await this.inventarioRepo.findByProductoId(producto_id);
        if (!inventario) {
            return err(new NotFoundError(INVENTARIO_MESSAGES.NOT_FOUND_INVENTORY));
        }

        await this.inventarioRepo.ajuste(producto_id, tipo, cantidad, motivo);

        return ok({
            message: 'Ajuste de inventario registrado.',
            producto_id,
            tipo,
            cantidad
        });
    }

    async getMovimientos(): Promise<Result<MovimientoInventarioEntity[], AppError>> {
        const movimientos = await this.inventarioRepo.getMovimientos();
        return ok(movimientos);
    }

    async actualizarExistenciaPorVenta(productoId: number, cantidad: number): Promise<void> {
        await this.inventarioRepo.actualizarExistenciaPorVenta(productoId, cantidad);
    }
}