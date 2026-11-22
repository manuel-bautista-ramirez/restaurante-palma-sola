import { Request, Response, NextFunction } from 'express';
import { ProductosService } from '../services/productos.service';
import { eventBus } from '../core/events/eventBus.js';
import { HTTP_STATUS, ERROR_CODES, PRODUCTO_MESSAGES } from '../constants/index.js';

// Respuesta de dominio: duplicado de código único.
// El resto de errores inesperados los maneja la cadena centralizada (next(err)).
const esDuplicado = (err: unknown): boolean => {
    if (!err || typeof err !== 'object') return false;
    const e = err as { code?: unknown; message?: unknown };
    return e.code === ERROR_CODES.ER_DUP_ENTRY ||
        (typeof e.message === 'string' && e.message.includes('UNIQUE constraint failed'));
};

export class ProductosController {
    constructor(private readonly productosService: ProductosService) {}

    /** Respuesta 404 estandarizada cuando el producto no existe. */
    private notFound(res: Response) {
        return res.status(HTTP_STATUS.NOT_FOUND).json({ error: PRODUCTO_MESSAGES.NOT_FOUND });
    }

    /** Traduce violaciones de unicidad a 409; el resto va a la cadena centralizada. */
    private handleDuplicado(err: unknown, res: Response, next: NextFunction, mensaje: string) {
        if (esDuplicado(err)) {
            return res.status(HTTP_STATUS.CONFLICT).json({ error: mensaje });
        }
        return next(err);
    }

    getAll = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const categoria_id = req.query.categoria_id ? Number(req.query.categoria_id) : undefined;
            const area = req.query.area ? String(req.query.area) : undefined;

            const result = await this.productosService.getAll(categoria_id, area);
            if (result.isErr()) return next(result.error);
            res.json(result.value);
        } catch (err) {
            next(err);
        }
    };

    getById = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const producto = await this.productosService.getById(Number(req.params.id));
            if (producto.isErr()) return next(producto.error);
            if (!producto.value) return this.notFound(res);
            res.json(producto.value);
        } catch (err) {
            next(err);
        }
    };

    create = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const { categoria_id, codigo, nombre, precio, area } = req.body;

            if (!categoria_id || !codigo || !nombre || precio === undefined || !area) {
                return res.status(HTTP_STATUS.BAD_REQUEST).json({ error: PRODUCTO_MESSAGES.REQUIRED_FIELDS });
            }

            const insertId = await this.productosService.create(req.body);
            if (insertId.isErr()) return next(insertId.error);
            const nuevoProducto = await this.productosService.getById(insertId.value);
            if (nuevoProducto.isErr()) return next(nuevoProducto.error);

            // Emitir evento WebSocket para notificar cambios en tiempo real
            eventBus.emitEvent('producto:actualizado', { producto: nuevoProducto.value });

            res.status(HTTP_STATUS.CREATED).json({
                message: PRODUCTO_MESSAGES.CREATED,
                producto: nuevoProducto.value
            });
        } catch (err) {
            return this.handleDuplicado(err, res, next, PRODUCTO_MESSAGES.DUPLICATE_CODE);
        }
    };

    update = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const id = Number(req.params.id);
            const updated = await this.productosService.update(id, req.body);
            if (updated.isErr()) return next(updated.error);
            if (!updated.value) return this.notFound(res);

            const producto = await this.productosService.getById(id);
            if (producto.isErr()) return next(producto.error);

            // Emitir evento WebSocket para notificar cambios en tiempo real
            eventBus.emitEvent('producto:actualizado', { producto: producto.value });

            res.json({ message: PRODUCTO_MESSAGES.UPDATED, producto: producto.value });
        } catch (err) {
            return this.handleDuplicado(err, res, next, PRODUCTO_MESSAGES.DUPLICATE_CODE_OTHER);
        }
    };

    remove = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const id = Number(req.params.id);
            const result = await this.productosService.delete(id);
            if (result.isErr()) return next(result.error);

            // Emitir evento WebSocket para notificar cambios en tiempo real
            eventBus.emitEvent('producto:actualizado', { productoId: id });

            res.json(result.value);
        } catch (err) {
            next(err);
        }
    };

    getCategorias = async (_req: Request, res: Response, next: NextFunction) => {
        try {
            const result = await this.productosService.getCategorias();
            if (result.isErr()) return next(result.error);
            res.json(result.value);
        } catch (err) {
            next(err);
        }
    };

    createCategoria = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const { nombre, descripcion } = req.body;
            if (!nombre || !nombre.trim()) {
                return res.status(HTTP_STATUS.BAD_REQUEST).json({ error: PRODUCTO_MESSAGES.CATEGORIA_NAME_REQUIRED });
            }
            const result = await this.productosService.createCategoria(nombre, descripcion);
            if (result.isErr()) return next(result.error);
            res.status(HTTP_STATUS.CREATED).json({ message: PRODUCTO_MESSAGES.CATEGORY_CREATED, categoria: result.value });
        } catch (err) {
            return this.handleDuplicado(err, res, next, PRODUCTO_MESSAGES.DUPLICATE_CATEGORY);
        }
    };
}
