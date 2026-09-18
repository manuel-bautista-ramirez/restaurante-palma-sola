import { Request, Response } from 'express';
import { productosModel } from '../models/productos.js';

export const getAll = async (req: Request, res: Response) => {
    try {
        const categoria_id = req.query.categoria_id ? Number(req.query.categoria_id) : undefined;
        const area = req.query.area ? String(req.query.area) : undefined;
        
        const productos = await productosModel.getAll(categoria_id, area);
        res.json(productos);
    } catch (err) {
        console.error('Error al obtener productos:', err);
        res.status(500).json({ error: 'Error al obtener productos.' });
    }
};

export const getById = async (req: Request, res: Response) => {
    try {
        const producto = await productosModel.getById(Number(req.params.id));
        if (!producto) {
            return res.status(404).json({ error: 'Producto no encontrado.' });
        }
        res.json(producto);
    } catch (err) {
        console.error('Error al obtener producto:', err);
        res.status(500).json({ error: 'Error al obtener producto.' });
    }
};

export const create = async (req: Request, res: Response) => {
    try {
        const { categoria_id, codigo, nombre, descripcion, precio, area, existencia_inicial, existencia_minima } = req.body;

        if (!categoria_id || !codigo || !nombre || !precio || !area) {
            return res.status(400).json({ error: 'Campos requeridos: categoria_id, codigo, nombre, precio, area.' });
        }

        const insertId = await productosModel.create(req.body);

        res.status(201).json({
            message: 'Producto creado exitosamente',
            producto: { id: insertId, codigo, nombre, precio, area }
        });
    } catch (err: any) {
        if (err.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({ error: 'Ya existe un producto con ese código.' });
        }
        console.error('Error al crear producto:', err);
        res.status(500).json({ error: 'Error al crear producto.' });
    }
};

export const update = async (req: Request, res: Response) => {
    try {
        const updated = await productosModel.update(Number(req.params.id), req.body);
        if (!updated) {
            return res.status(404).json({ error: 'Producto no encontrado.' });
        }
        res.json({ message: 'Producto actualizado exitosamente.' });
    } catch (err) {
        console.error('Error al actualizar producto:', err);
        res.status(500).json({ error: 'Error al actualizar producto.' });
    }
};

export const getCategorias = async (req: Request, res: Response) => {
    try {
        const categorias = await productosModel.getCategorias();
        res.json(categorias);
    } catch (err) {
        console.error('Error al obtener categorías:', err);
        res.status(500).json({ error: 'Error al obtener categorías.' });
    }
};
