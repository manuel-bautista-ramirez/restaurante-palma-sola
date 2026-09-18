import { Request, Response } from 'express';
import { pedidosModel } from '../models/pedidos.js';

export const getAll = async (req: Request, res: Response) => {
    try {
        const mesa_id = req.query.mesa_id ? Number(req.query.mesa_id) : undefined;
        const estado = req.query.estado ? String(req.query.estado) : undefined;
        const area = req.query.area ? String(req.query.area) : undefined;
        
        const pedidos = await pedidosModel.getAll(mesa_id, estado, area);
        res.json(pedidos);
    } catch (err) {
        console.error('Error al obtener pedidos:', err);
        res.status(500).json({ error: 'Error al obtener pedidos.' });
    }
};

export const getById = async (req: Request, res: Response) => {
    try {
        const pedido = await pedidosModel.getById(Number(req.params.id));
        if (!pedido) {
            return res.status(404).json({ error: 'Pedido no encontrado.' });
        }
        res.json(pedido);
    } catch (err) {
        console.error('Error al obtener pedido:', err);
        res.status(500).json({ error: 'Error al obtener pedido.' });
    }
};

export const create = async (req: Request, res: Response) => {
    try {
        const { mesa_id, items } = req.body;
        const mesero_id = req.user.id;

        if (!mesa_id || !items || items.length === 0) {
            return res.status(400).json({ error: 'mesa_id e items son requeridos.' });
        }

        const pedidoId = await pedidosModel.create(mesa_id, mesero_id, items);
        const pedido = await pedidosModel.getById(pedidoId);

        if (req.app.get('io')) {
            req.app.get('io').emit('nueva_comanda', pedido);
        }

        res.status(201).json({ message: 'Pedido creado exitosamente', pedido });
    } catch (err: any) {
        console.error('Error al crear pedido:', err);
        res.status(400).json({ error: err.message || 'Error al crear pedido.' });
    }
};

export const updateItemEstado = async (req: Request, res: Response) => {
    try {
        const pedidoId = Number(req.params.pedidoId);
        const itemId = Number(req.params.itemId);
        const { estado } = req.body;

        const estadosValidos = ['pendiente', 'en_preparacion', 'listo', 'servido'];
        if (!estadosValidos.includes(estado)) {
            return res.status(400).json({ error: `Estado inválido. Válidos: ${estadosValidos.join(', ')}` });
        }

        const updated = await pedidosModel.updateItemEstado(pedidoId, itemId, estado);
        if (!updated) {
            return res.status(404).json({ error: 'Item de pedido no encontrado.' });
        }

        if (req.app.get('io')) {
            req.app.get('io').emit('item_estado_cambio', { pedidoId, itemId, estado });
        }

        res.json({ message: 'Estado de item actualizado.', pedidoId, itemId, estado });
    } catch (err) {
        console.error('Error al actualizar estado de item:', err);
        res.status(500).json({ error: 'Error al actualizar estado de item.' });
    }
};

export const cancelar = async (req: Request, res: Response) => {
    try {
        const result = await pedidosModel.cancelar(Number(req.params.id));
        if (result.error) {
            return res.status(400).json({ error: result.error });
        }
        res.json({ message: 'Pedido cancelado exitosamente.' });
    } catch (err) {
        console.error('Error al cancelar pedido:', err);
        res.status(500).json({ error: 'Error al cancelar pedido.' });
    }
};
