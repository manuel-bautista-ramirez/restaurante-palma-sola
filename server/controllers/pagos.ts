import { Request, Response, NextFunction } from 'express';
import { PagosService } from '@/services/pagos.service';
import { PAGO_MESSAGES } from '@/constants/index';
import { requireUser } from '@/core/middlewares/requireUser';

export class PagosController {
    constructor(private readonly pagosService: PagosService) {}

    getAll = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const result = await this.pagosService.getAll();
            if (result.isErr()) return next(result.error);
            res.json(result.value);
        } catch (err) {
            next(err);
        }
    };

    procesarPagoPendiente = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const { cuenta_id, pagos } = req.body;
            const mesero_id = requireUser(req).id;

            const result = await this.pagosService.procesarPagoPendiente(cuenta_id, mesero_id, pagos);
            if (result.isErr()) return next(result.error);

            res.json({
                message: PAGO_MESSAGES.PROCESSED_PENDING,
                cuenta_id,
                total: result.value.cuenta.total,
                pagos: result.value.pagos
            });
        } catch (err) {
            next(err);
        }
    };

    confirmarPago = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const { cuenta_id } = req.body;
            const cajero_id = requireUser(req).id;

            const result = await this.pagosService.confirmarPago(cuenta_id, cajero_id);
            if (result.isErr()) return next(result.error);

            res.json({
                message: PAGO_MESSAGES.CONFIRMED,
                cuenta_id,
                total: result.value.cuenta.total
            });
        } catch (err) {
            next(err);
        }
    };

    procesarPago = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const { cuenta_id, pagos } = req.body;
            const cajero_id = requireUser(req).id;

            const result = await this.pagosService.procesarPago(cuenta_id, cajero_id, pagos);
            if (result.isErr()) return next(result.error);

            res.json({
                message: PAGO_MESSAGES.PROCESSED,
                cuenta_id,
                total: result.value.cuenta.total,
                pagos: result.value.pagos
            });
        } catch (err) {
            next(err);
        }
    };
}
