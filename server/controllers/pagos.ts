import { Request, Response, NextFunction } from 'express';
import { PagosService } from '@/services/pagos.service';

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

    procesarPago = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const { cuenta_id, pagos } = req.body;
            const cajero_id = req.user.id;

            const result = await this.pagosService.procesarPago(cuenta_id, cajero_id, pagos);
            if (result.isErr()) return next(result.error);

            res.json({
                message: 'Pago procesado exitosamente',
                cuenta_id,
                total: result.value.cuenta.total,
                pagos: result.value.pagos
            });
        } catch (err) {
            next(err);
        }
    };
}
