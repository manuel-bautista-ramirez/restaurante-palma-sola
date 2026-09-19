import { Request, Response, NextFunction } from 'express';
import { MesasService } from '@/services/mesas.service';

export class MesasController {
    constructor(private readonly mesasService: MesasService) {}

    getAll = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const result = await this.mesasService.getAll();
            if (result.isErr()) return next(result.error);
            res.json(result.value);
        } catch (err) {
            next(err);
        }
    };

    getById = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const result = await this.mesasService.getById(Number(req.params.id));
            if (result.isErr()) return next(result.error);
            res.json(result.value);
        } catch (err) {
            next(err);
        }
    };

    create = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const { numero, capacidad } = req.body;
            const result = await this.mesasService.create(numero, capacidad);
            if (result.isErr()) return next(result.error);
            res.status(201).json({
                message: 'Mesa creada exitosamente',
                mesa: result.value
            });
        } catch (err) {
            next(err);
        }
    };

    updateEstado = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const { estado } = req.body;
            const result = await this.mesasService.updateEstado(Number(req.params.id), estado);
            if (result.isErr()) return next(result.error);
            res.json({ message: 'Estado de mesa actualizado', ...result.value });
        } catch (err) {
            next(err);
        }
    };

    remove = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const result = await this.mesasService.remove(Number(req.params.id));
            if (result.isErr()) return next(result.error);
            res.json(result.value);
        } catch (err) {
            next(err);
        }
    };
}
