import { Request, Response } from 'express';
import { almacenModel } from '../models/almacen.js';

export const getInsumosAlmacen = async (req: Request, res: Response) => {
    try {
        const categoria = req.query.categoria as string | undefined;
        const insumos = await almacenModel.getAll(categoria);
        res.json(insumos);
    } catch (err: any) {
        console.error('Error al obtener insumos de almacén:', err);
        res.status(500).json({ error: 'Error al consultar el almacén.' });
    }
};

export const createInsumoAlmacen = async (req: Request, res: Response) => {
    try {
        const { nombre, categoria, unidad_medida, stock_actual, stock_minimo, costo_unitario, ubicacion, notas } = req.body;

        if (!nombre || typeof nombre !== 'string' || nombre.trim().length === 0) {
            return res.status(400).json({ error: 'El nombre del producto/insumo es obligatorio.' });
        }

        if (categoria !== 'frio' && categoria !== 'tiempo') {
            return res.status(400).json({ error: 'La categoría debe ser "frio" o "tiempo".' });
        }

        const id = await almacenModel.create({
            nombre: nombre.trim(),
            categoria,
            unidad_medida: unidad_medida || 'unidades',
            stock_actual: Number(stock_actual) || 0,
            stock_minimo: Number(stock_minimo) || 1,
            costo_unitario: Number(costo_unitario) || 0,
            ubicacion,
            notas
        });

        const nuevoInsumo = await almacenModel.getById(id);
        res.status(201).json(nuevoInsumo);
    } catch (err: any) {
        console.error('Error al registrar insumo en almacén:', err);
        res.status(500).json({ error: 'Error al crear insumo en almacén.' });
    }
};

export const updateInsumoAlmacen = async (req: Request, res: Response) => {
    try {
        const id = Number(req.params.id);
        if (!Number.isInteger(id)) {
            return res.status(400).json({ error: 'ID de insumo inválido.' });
        }

        const { nombre, categoria, unidad_medida, stock_actual, stock_minimo, costo_unitario, ubicacion, notas } = req.body;

        if (!nombre || typeof nombre !== 'string' || nombre.trim().length === 0) {
            return res.status(400).json({ error: 'El nombre del insumo es obligatorio.' });
        }

        if (categoria !== 'frio' && categoria !== 'tiempo') {
            return res.status(400).json({ error: 'La categoría debe ser "frio" o "tiempo".' });
        }

        const updated = await almacenModel.update(id, {
            nombre: nombre.trim(),
            categoria,
            unidad_medida: unidad_medida || 'unidades',
            stock_actual: Number(stock_actual) || 0,
            stock_minimo: Number(stock_minimo) || 1,
            costo_unitario: Number(costo_unitario) || 0,
            ubicacion,
            notas
        });

        if (!updated) {
            return res.status(404).json({ error: 'Insumo no encontrado.' });
        }

        const insumoActualizado = await almacenModel.getById(id);
        res.json(insumoActualizado);
    } catch (err: any) {
        console.error('Error al actualizar insumo de almacén:', err);
        res.status(500).json({ error: 'Error al actualizar insumo.' });
    }
};

export const deleteInsumoAlmacen = async (req: Request, res: Response) => {
    try {
        const id = Number(req.params.id);
        if (!Number.isInteger(id)) {
            return res.status(400).json({ error: 'ID de insumo inválido.' });
        }

        const deleted = await almacenModel.delete(id);
        if (!deleted) {
            return res.status(404).json({ error: 'Insumo no encontrado.' });
        }

        res.json({ message: 'Insumo eliminado del almacén correctamente.' });
    } catch (err: any) {
        console.error('Error al eliminar insumo de almacén:', err);
        res.status(500).json({ error: 'Error al eliminar insumo.' });
    }
};

export const registrarMovimientoInsumo = async (req: Request, res: Response) => {
    try {
        const id = Number(req.params.id);
        const { tipo, cantidad, motivo } = req.body;

        if (!Number.isInteger(id)) {
            return res.status(400).json({ error: 'ID de insumo inválido.' });
        }

        const tiposValidos = ['entrada', 'salida', 'merma', 'ajuste'];
        if (!tiposValidos.includes(tipo)) {
            return res.status(400).json({ error: 'Tipo de movimiento inválido.' });
        }

        const cantNum = Number(cantidad);
        if (isNaN(cantNum) || cantNum < 0) {
            return res.status(400).json({ error: 'La cantidad debe ser un número positivo.' });
        }

        const updated = await almacenModel.registrarMovimiento(id, tipo, cantNum, motivo);
        if (!updated) {
            return res.status(404).json({ error: 'Insumo no encontrado.' });
        }

        const insumoActualizado = await almacenModel.getById(id);
        res.json(insumoActualizado);
    } catch (err: any) {
        console.error('Error al registrar movimiento en insumo:', err);
        res.status(500).json({ error: 'Error al registrar movimiento.' });
    }
};
