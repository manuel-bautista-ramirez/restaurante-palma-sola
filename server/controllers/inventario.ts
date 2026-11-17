import { Request, Response, NextFunction } from 'express';
import { InventarioService } from '../services/inventario.service';

export class InventarioController {
    constructor(private readonly inventarioService: InventarioService) {}

    getAll = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const result = await this.inventarioService.getAll();
            if (result.isErr()) return next(result.error);
            res.json(result.value);
        } catch (err) {
            next(err);
        }
    };

    restock = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const { cantidad, motivo } = req.body;
            const productoId = Number(req.params.productoId);

            const result = await this.inventarioService.restock({
                producto_id: productoId,
                cantidad,
                motivo
            });

            if (result.isErr()) return next(result.error);
            res.json(result.value);
        } catch (err) {
            next(err);
        }
    };

    ajuste = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const { tipo, cantidad, motivo } = req.body;
            const productoId = Number(req.params.productoId);

            const result = await this.inventarioService.ajuste({
                producto_id: productoId,
                tipo,
                cantidad,
                motivo
            });

            if (result.isErr()) return next(result.error);
            res.json(result.value);
        } catch (err) {
            next(err);
        }
    };

    getMovimientos = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const result = await this.inventarioService.getMovimientos();
            if (result.isErr()) return next(result.error);
            res.json(result.value);
        } catch (err) {
            next(err);
        }
    };
}
