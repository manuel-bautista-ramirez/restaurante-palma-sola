import { Request, Response } from 'express';
import { inventarioModel } from '../models/inventario.js';

export const getAll = async (req: Request, res: Response) => {
    try {
        const inventario = await inventarioModel.getAll();
        res.json(inventario);
    } catch (err) {
        console.error('Error al obtener inventario:', err);
        res.status(500).json({ error: 'Error al obtener inventario.' });
    }
};

export const restock = async (req: Request, res: Response) => {
    try {
        const { cantidad, motivo } = req.body;
        const productoId = Number(req.params.productoId);

        if (!cantidad || cantidad <= 0) {
            return res.status(400).json({ error: 'La cantidad debe ser mayor a 0.' });
        }

        await inventarioModel.restock(productoId, cantidad, motivo);

        res.json({ message: `Stock actualizado: +${cantidad} unidades`, producto_id: productoId });
    } catch (err: any) {
        console.error('Error en restock:', err);
        res.status(400).json({ error: err.message || 'Error al actualizar stock.' });
    }
};

export const ajuste = async (req: Request, res: Response) => {
    try {
        const { tipo, cantidad, motivo } = req.body;
        const productoId = Number(req.params.productoId);

        const tiposValidos = ['salida_merma', 'ajuste'];
        if (!tiposValidos.includes(tipo)) {
            return res.status(400).json({ error: `Tipo inválido. Válidos: ${tiposValidos.join(', ')}` });
        }

        if (!cantidad || !motivo) {
            return res.status(400).json({ error: 'Cantidad y motivo son requeridos.' });
        }

        await inventarioModel.ajuste(productoId, tipo, cantidad, motivo);

        res.json({ message: 'Ajuste de inventario registrado.', producto_id: productoId, tipo, cantidad });
    } catch (err) {
        console.error('Error en ajuste de inventario:', err);
        res.status(500).json({ error: 'Error al registrar ajuste.' });
    }
};

export const getMovimientos = async (req: Request, res: Response) => {
    try {
        const movimientos = await inventarioModel.getMovimientos();
        res.json(movimientos);
    } catch (err) {
        console.error('Error al obtener movimientos:', err);
        res.status(500).json({ error: 'Error al obtener movimientos.' });
    }
};
