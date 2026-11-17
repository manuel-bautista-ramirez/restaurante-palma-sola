import { Request, Response, NextFunction } from 'express';
import { VentasService } from '@/services/ventas.service';
import { FiltrosVentas } from '@/repositories/interfaces/IVentasRepository';
import { USER_ROLES } from '../constants/index.js';

export class VentasController {
    constructor(private readonly ventasService: VentasService) {}

    getVentas = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const filtros: FiltrosVentas = {
                periodo: (req.query.periodo as any) || undefined,
                fechaInicio: (req.query.fechaInicio as string) || undefined,
                fechaFin: (req.query.fechaFin as string) || undefined,
                mesaId: req.query.mesaId ? Number(req.query.mesaId) : undefined,
                cajeroId: req.query.cajeroId ? Number(req.query.cajeroId) : undefined,
                meseroId: req.query.meseroId ? Number(req.query.meseroId) : undefined,
                metodoPago: (req.query.metodoPago as string) || undefined,
                search: (req.query.search as string) || undefined,
                limit: req.query.limit ? Number(req.query.limit) : undefined,
                offset: req.query.offset ? Number(req.query.offset) : undefined
            };

            // Si el usuario es mesero, solo puede ver las ventas de las mesas que él atendió
            if (req.user?.rol === USER_ROLES.WAITER) {
                filtros.meseroId = req.user.id;
            }

            const result = await this.ventasService.getVentas(filtros);
            if (result.isErr()) return next(result.error);

            res.json(result.value);
        } catch (err) {
            next(err);
        }
    };

    getById = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const id = Number(req.params.id);
            const result = await this.ventasService.getVentaById(id);
            if (result.isErr()) return next(result.error);

            res.json(result.value);
        } catch (err) {
            next(err);
        }
    };
}
