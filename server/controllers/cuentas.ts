import { Request, Response, NextFunction } from 'express';
import { CuentasService } from '../services/cuentas.service';
import { USER_ROLES, HTTP_STATUS, CUENTA_MESSAGES } from '../constants/index.js';

export class CuentasController {
    constructor(private readonly cuentasService: CuentasService) {}

    getAll = async (req: Request, res: Response, next: NextFunction) => {
        try {
            // Si el usuario autenticado es mesero, solo retornar cuentas de las mesas que él está atendiendo
            if (req.user?.rol === USER_ROLES.WAITER) {
                const result = await this.cuentasService.getAll(req.user.id);
                if (result.isErr()) return next(result.error);
                return res.json(result.value);
            }

            // Si se pasa query param mesero_id (para administradores y cajeros que filtren)
            const meseroId = req.query.mesero_id ? Number(req.query.mesero_id) : undefined;
            const result = await this.cuentasService.getAll(meseroId);
            if (result.isErr()) return next(result.error);
            res.json(result.value);
        } catch (err) {
            next(err);
        }
    };

    getById = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const result = await this.cuentasService.getById(Number(req.params.id));
            if (result.isErr()) return next(result.error);
            if (!result.value) {
                return res.status(HTTP_STATUS.NOT_FOUND).json({ error: CUENTA_MESSAGES.NOT_FOUND });
            }
            res.json(result.value);
        } catch (err) {
            next(err);
        }
    };

    getByMesa = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const result = await this.cuentasService.getByMesaId(Number(req.params.mesaId));
            if (result.isErr()) return next(result.error);
            if (!result.value) {
                return res.status(HTTP_STATUS.NOT_FOUND).json({ error: CUENTA_MESSAGES.ACTIVE_NOT_FOUND });
            }
            res.json(result.value);
        } catch (err) {
            next(err);
        }
    };

    generarPrecuenta = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const { mesa_id, pedido_id, descuento } = req.body;
            const result = await this.cuentasService.generarPrecuenta({
                mesa_id: Number(mesa_id),
                pedido_id: Number(pedido_id),
                descuento: descuento !== undefined ? parseFloat(descuento) : undefined
            });
            if (result.isErr()) return next(result.error);
            res.status(HTTP_STATUS.CREATED).json({
                message: CUENTA_MESSAGES.PRECUENTA_GENERATED,
                cuenta: result.value
            });
        } catch (err) {
            next(err);
        }
    };
}
