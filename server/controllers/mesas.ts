import { Request, Response } from 'express';
import { mesasModel } from '../models/mesas.js';

export const getAll = async (req: Request, res: Response) => {
    try {
        const mesas = await mesasModel.getAll();
        res.json(mesas);
    } catch (err) {
        console.error('Error al obtener mesas:', err);
        res.status(500).json({ error: 'Error al obtener mesas.' });
    }
};

export const getById = async (req: Request, res: Response) => {
    try {
        const mesa = await mesasModel.getById(Number(req.params.id));
        if (!mesa) {
            return res.status(404).json({ error: 'Mesa no encontrada.' });
        }
        res.json(mesa);
    } catch (err) {
        console.error('Error al obtener mesa:', err);
        res.status(500).json({ error: 'Error al obtener mesa.' });
    }
};

export const create = async (req: Request, res: Response) => {
    try {
        const { numero, capacidad } = req.body;

        if (!numero) {
            return res.status(400).json({ error: 'El número de mesa es requerido.' });
        }

        const insertId = await mesasModel.create(numero, capacidad || 4);

        res.status(201).json({
            message: 'Mesa creada exitosamente',
            mesa: { id: insertId, numero, capacidad: capacidad || 4, estado: 'disponible' }
        });
    } catch (err: any) {
        if (err.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({ error: 'Ya existe una mesa con ese número.' });
        }
        console.error('Error al crear mesa:', err);
        res.status(500).json({ error: 'Error al crear mesa.' });
    }
};

export const updateEstado = async (req: Request, res: Response) => {
    try {
        const { estado } = req.body;
        const estadosValidos = ['disponible', 'ocupada', 'en_proceso', 'servido', 'esperando_pago', 'pagada'];

        if (!estadosValidos.includes(estado)) {
            return res.status(400).json({ error: `Estado inválido. Estados válidos: ${estadosValidos.join(', ')}` });
        }

        const updated = await mesasModel.updateEstado(Number(req.params.id), estado);

        if (!updated) {
            return res.status(404).json({ error: 'Mesa no encontrada.' });
        }

        res.json({ message: 'Estado de mesa actualizado', mesa_id: req.params.id, estado });
    } catch (err) {
        console.error('Error al actualizar estado de mesa:', err);
        res.status(500).json({ error: 'Error al actualizar estado de mesa.' });
    }
};

export const remove = async (req: Request, res: Response) => {
    try {
        const id = Number(req.params.id);
        const mesa = await mesasModel.getById(id);
        
        if (!mesa) {
            return res.status(404).json({ error: 'Mesa no encontrada.' });
        }
        if (mesa.estado !== 'disponible') {
            return res.status(400).json({ error: 'Solo se pueden eliminar mesas disponibles.' });
        }

        await mesasModel.remove(id);
        res.json({ message: 'Mesa eliminada exitosamente.' });
    } catch (err) {
        console.error('Error al eliminar mesa:', err);
        res.status(500).json({ error: 'Error al eliminar mesa.' });
    }
};
