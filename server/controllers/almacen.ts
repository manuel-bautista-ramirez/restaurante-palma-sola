import { Request, Response, NextFunction } from 'express';
import { AlmacenService } from '../services/almacen.service';
import type { InsumoAlmacenInput, TipoMovimientoAlmacen } from '../repositories/interfaces/IAlmacenRepository';
import { HTTP_STATUS } from '../constants/index.js';

export class AlmacenController {
    constructor(private readonly almacenService: AlmacenService) {}

    getInsumos = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const categoria = req.query.categoria as string | undefined;
            const result = await this.almacenService.getAll(categoria);
            if (result.isErr()) return next(result.error);
            res.json(result.value);
        } catch (err) {
            next(err);
        }
    };

    createInsumo = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const { nombre, categoria, unidad_medida, stock_actual, stock_minimo, costo_unitario, ubicacion, notas } = req.body;
            const input: InsumoAlmacenInput = {
                nombre,
                categoria,
                unidad_medida,
                stock_actual: Number(stock_actual) || 0,
                stock_minimo: Number(stock_minimo) || 1,
                costo_unitario: Number(costo_unitario) || 0,
                ubicacion,
                notas
            };
            const result = await this.almacenService.create(input);
            if (result.isErr()) return next(result.error);
            res.status(HTTP_STATUS.CREATED).json(result.value);
        } catch (err) {
            next(err);
        }
    };

    updateInsumo = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const id = Number(req.params.id);
            const { nombre, categoria, unidad_medida, stock_actual, stock_minimo, costo_unitario, ubicacion, notas } = req.body;
            const input: InsumoAlmacenInput = {
                nombre,
                categoria,
                unidad_medida,
                stock_actual: Number(stock_actual) || 0,
                stock_minimo: Number(stock_minimo) || 1,
                costo_unitario: Number(costo_unitario) || 0,
                ubicacion,
                notas
            };
            const result = await this.almacenService.update(id, input);
            if (result.isErr()) return next(result.error);
            res.json(result.value);
        } catch (err) {
            next(err);
        }
    };

    deleteInsumo = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const id = Number(req.params.id);
            const result = await this.almacenService.delete(id);
            if (result.isErr()) return next(result.error);
            res.json(result.value);
        } catch (err) {
            next(err);
        }
    };

    registrarMovimiento = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const id = Number(req.params.id);
            const { tipo, cantidad, motivo } = req.body;
            const result = await this.almacenService.registrarMovimiento(id, tipo as TipoMovimientoAlmacen, cantidad, motivo);
            if (result.isErr()) return next(result.error);
            res.json(result.value);
        } catch (err) {
            next(err);
        }
    };
}
