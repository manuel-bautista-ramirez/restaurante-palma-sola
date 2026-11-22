import { Request, Response, NextFunction } from 'express';
import { PedidosService } from '@/services/pedidos.service';
import { HTTP_STATUS, PEDIDO_MESSAGES } from '../constants/index.js';

export class PedidosController {
    constructor(private readonly pedidosService: PedidosService) {}

    getAll = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const mesa_id = req.query.mesa_id ? Number(req.query.mesa_id) : undefined;
            const estado = req.query.estado ? String(req.query.estado) : undefined;
            const area = req.query.area ? String(req.query.area) : undefined;
            const mesero_id = req.query.mesero_id ? Number(req.query.mesero_id) : undefined;

            const result = await this.pedidosService.getAll(mesa_id, estado, area, mesero_id);
            if (result.isErr()) return next(result.error);
            res.json(result.value);
        } catch (err) {
            next(err);
        }
    };

    getById = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const result = await this.pedidosService.getById(Number(req.params.id));
            if (result.isErr()) return next(result.error);
            res.json(result.value);
        } catch (err) {
            next(err);
        }
    };

    create = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const { mesa_id, items } = req.body;
            const mesero_id = req.user!.id;

            const result = await this.pedidosService.create(mesa_id, mesero_id, items);
            if (result.isErr()) return next(result.error);
            res.status(HTTP_STATUS.CREATED).json({ message: PEDIDO_MESSAGES.CREATED, pedido: result.value });
        } catch (err) {
            next(err);
        }
    };

    updateItemEstado = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const pedidoId = Number(req.params.pedidoId);
            const itemId = Number(req.params.itemId);
            const { estado } = req.body;

            const result = await this.pedidosService.updateItemEstado(pedidoId, itemId, estado);
            if (result.isErr()) return next(result.error);
            res.json({ message: PEDIDO_MESSAGES.ITEM_STATE_UPDATED, ...result.value });
        } catch (err) {
            next(err);
        }
    };

    marcarEntregado = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const pedidoId = Number(req.params.pedidoId);
            const itemId = Number(req.params.itemId);

            const result = await this.pedidosService.marcarEntregado(pedidoId, itemId);
            if (result.isErr()) return next(result.error);
            res.json({ message: PEDIDO_MESSAGES.ITEM_DELIVERED, ...result.value });
        } catch (err) {
            next(err);
        }
    };

    eliminarItem = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const pedidoId = Number(req.params.pedidoId);
            const itemId = Number(req.params.itemId);

            const result = await this.pedidosService.eliminarItem(pedidoId, itemId);
            if (result.isErr()) return next(result.error);
            res.json(result.value);
        } catch (err) {
            next(err);
        }
    };

    cambiarItem = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const pedidoId = Number(req.params.pedidoId);
            const itemId = Number(req.params.itemId);
            const { nuevo_producto_id, cantidad, observaciones } = req.body;

            const result = await this.pedidosService.cambiarItem(pedidoId, itemId, {
                nuevo_producto_id: Number(nuevo_producto_id),
                cantidad: cantidad !== undefined ? Number(cantidad) : undefined,
                observaciones: observaciones !== undefined ? String(observaciones) : undefined,
            });
            if (result.isErr()) return next(result.error);
            res.json(result.value);
        } catch (err) {
            next(err);
        }
    };

    cancelar = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const result = await this.pedidosService.cancelar(Number(req.params.id));
            if (result.isErr()) return next(result.error);
            res.json(result.value);
        } catch (err) {
            next(err);
        }
    };
}
