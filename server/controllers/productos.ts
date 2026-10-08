import { Request, Response } from 'express';
import { productosModel } from '../models/productos.js';
import { eventBus } from '../core/events/eventBus.js';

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
        const { categoria_id, codigo, nombre, precio, area } = req.body;

        if (!categoria_id || !codigo || !nombre || precio === undefined || !area) {
            return res.status(400).json({ error: 'Campos requeridos: categoria_id, codigo, nombre, precio, area.' });
        }

        const insertId = await productosModel.create(req.body);
        const nuevoProducto = await productosModel.getById(insertId);

        // Emitir evento WebSocket para notificar cambios en tiempo real
        eventBus.emitEvent('producto:actualizado', { producto: nuevoProducto });

        res.status(201).json({
            message: 'Producto creado exitosamente',
            producto: nuevoProducto
        });
    } catch (err: any) {
        if (err.code === 'ER_DUP_ENTRY' || err.message?.includes('UNIQUE constraint failed')) {
            return res.status(409).json({ error: 'Ya existe un producto con ese código.' });
        }
        console.error('Error al crear producto:', err);
        res.status(500).json({ error: 'Error al crear producto.' });
    }
};

export const update = async (req: Request, res: Response) => {
    try {
        const id = Number(req.params.id);
        const updated = await productosModel.update(id, req.body);
        if (!updated) {
            return res.status(404).json({ error: 'Producto no encontrado.' });
        }
        const producto = await productosModel.getById(id);

        // Emitir evento WebSocket para notificar cambios en tiempo real
        eventBus.emitEvent('producto:actualizado', { producto });

        res.json({ message: 'Producto actualizado exitosamente.', producto });
    } catch (err: any) {
        if (err.code === 'ER_DUP_ENTRY' || err.message?.includes('UNIQUE constraint failed')) {
            return res.status(409).json({ error: 'Ya existe otro producto con ese código.' });
        }
        console.error('Error al actualizar producto:', err);
        res.status(500).json({ error: 'Error al actualizar producto.' });
    }
};

export const remove = async (req: Request, res: Response) => {
    try {
        const id = Number(req.params.id);
        const result = await productosModel.delete(id);

        // Emitir evento WebSocket para notificar cambios en tiempo real
        eventBus.emitEvent('producto:actualizado', { productoId: id });

        res.json(result);
    } catch (err) {
        console.error('Error al eliminar producto:', err);
        res.status(500).json({ error: 'Error al eliminar producto.' });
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

export const createCategoria = async (req: Request, res: Response) => {
    try {
        const { nombre, descripcion } = req.body;
        if (!nombre || !nombre.trim()) {
            return res.status(400).json({ error: 'El nombre de la categoría es obligatorio.' });
        }
        const categoria = await productosModel.createCategoria(nombre, descripcion);
        res.status(201).json({ message: 'Categoría creada exitosamente.', categoria });
    } catch (err: any) {
        if (err.code === 'ER_DUP_ENTRY' || err.message?.includes('UNIQUE constraint failed')) {
            return res.status(409).json({ error: 'Ya existe una categoría con ese nombre.' });
        }
        console.error('Error al crear categoría:', err);
        res.status(500).json({ error: 'Error al crear categoría.' });
    }
};
