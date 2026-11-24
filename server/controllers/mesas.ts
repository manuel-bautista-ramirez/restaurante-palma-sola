import { Request, Response, NextFunction } from 'express';
import { MesasService } from '@/services/mesas.service';
import { HTTP_STATUS, MESA_MESSAGES } from '../constants/index.js';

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
            const { numero, zona } = req.body;
            const result = await this.mesasService.create(Number(numero), 4, zona);
            if (result.isErr()) return next(result.error);
            res.status(HTTP_STATUS.CREATED).json({
                message: MESA_MESSAGES.CREATED,
                mesa: result.value
            });
        } catch (err) {
            next(err);
        }
    };

    update = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const { numero, zona } = req.body;
            const result = await this.mesasService.update(Number(req.params.id), numero ? Number(numero) : undefined, undefined, zona);
            if (result.isErr()) return next(result.error);
            res.json({ message: MESA_MESSAGES.UPDATED });
        } catch (err) {
            next(err);
        }
    };

    updateEstado = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const { estado, cliente_reserva } = req.body;
            const result = await this.mesasService.updateEstado(Number(req.params.id), estado, cliente_reserva);
            if (result.isErr()) return next(result.error);
            res.json({ message: MESA_MESSAGES.STATE_UPDATED, ...result.value });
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
