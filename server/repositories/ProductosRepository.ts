import db, { type QueryWriteResult } from '../config/db.js';
import type {
    IProductosRepository,
    ProductoEntity,
    ProductoInput,
    ProductoModificadores,
    CategoriaEntity
} from './interfaces/IProductosRepository.js';
import { PRODUCT_AREAS, PRODUCTO_MESSAGES } from '../constants/index.js';

/** Fila cruda de la tabla productos (SELECT p.* + JOINs). */
type ProductoRow = Record<string, unknown>;

const MODIFICADORES_DEFAULT: ProductoModificadores = {
    permite_doble_guarnicion: false,
    precio_doble_guarnicion: 0,
    permite_quitar_ingredientes: true,
    permite_cambios: true,
};

function parseJsonField<T>(val: unknown, fallback: T): T {
    if (val === null || val === undefined) return fallback;
    if (typeof val === 'object') return val as T;
    try {
        return JSON.parse(String(val)) as T;
    } catch {
        return fallback;
    }
}

function normalizeProducto(row: ProductoRow | undefined): ProductoEntity | null {
    if (!row) return null;
    return {
        ...row,
        disponible: Boolean(row.disponible),
        controla_inventario: Boolean(row.controla_inventario),
        ingredientes: parseJsonField<string[]>(row.ingredientes, []),
        guarniciones: parseJsonField<string[]>(row.guarniciones, []),
        modificadores: parseJsonField<ProductoModificadores>(row.modificadores, MODIFICADORES_DEFAULT),
    } as ProductoEntity;
}

const SELECT_PRODUCTO = `
    SELECT p.*, c.nombre AS categoria_nombre,
           COALESCE(i.existencia_actual, 0) AS stock,
           COALESCE(i.existencia_minima, 5) AS stock_minimo
    FROM productos p
    JOIN categorias c ON p.categoria_id = c.id
    LEFT JOIN inventario i ON i.producto_id = p.id
`;

/**
 * Repositorio portable de productos y categorías.
 * SQL compatible con ambos motores (`?`, COALESCE, JOINs estándar).
 */
export class ProductosRepository implements IProductosRepository {
    async findAll(categoria_id?: number, area?: string): Promise<ProductoEntity[]> {
        const conditions: string[] = ['p.eliminado = 0'];
        const params: unknown[] = [];

        if (categoria_id) {
            conditions.push('p.categoria_id = ?');
            params.push(categoria_id);
        }
        if (area) {
            conditions.push('p.area = ?');
            params.push(area);
        }

        const rows = await db.query<ProductoRow[]>(
            `${SELECT_PRODUCTO} WHERE ${conditions.join(' AND ')} ORDER BY c.id ASC, p.nombre ASC`,
            params
        );
        return (rows || []).map(r => normalizeProducto(r)!);
    }

    async findById(id: number): Promise<ProductoEntity | null> {
        const rows = await db.query<ProductoRow[]>(
            `${SELECT_PRODUCTO} WHERE p.id = ? AND p.eliminado = 0`,
            [id]
        );
        return rows.length > 0 ? normalizeProducto(rows[0]) : null;
    }

    async create(data: ProductoInput): Promise<number> {
        const conn = await db.getConnection();
        try {
            await conn.beginTransaction();

            const stringify = (v: unknown, fallback: unknown): string =>
                typeof v === 'string' ? v : JSON.stringify(v ?? fallback);

            const result = await conn.query<QueryWriteResult>(
                `INSERT INTO productos (
                    categoria_id, codigo, nombre, descripcion, precio, area, disponible,
                    controla_inventario, ingredientes, guarniciones, modificadores
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                [
                    data.categoria_id,
                    data.codigo,
                    data.nombre,
                    data.descripcion || null,
                    Number(data.precio),
                    data.area || PRODUCT_AREAS.KITCHEN,
                    data.disponible !== undefined ? (data.disponible ? 1 : 0) : 1,
                    data.controla_inventario ? 1 : 0,
                    stringify(data.ingredientes, []),
                    stringify(data.guarniciones, []),
                    stringify(data.modificadores, MODIFICADORES_DEFAULT),
                ]
            );

            const productoId = result.insertId;

            if (data.controla_inventario) {
                await conn.query<QueryWriteResult>(
                    'INSERT INTO inventario (producto_id, existencia_actual, existencia_minima) VALUES (?, ?, ?)',
                    [productoId, Number(data.existencia_inicial || data.stock || 0), Number(data.existencia_minima || data.stock_minimo || 5)]
                );
            }

            await conn.commit();
            return productoId;
        } catch (err) {
            await conn.rollback();
            throw err;
        } finally {
            conn.release();
        }
    }

    async update(id: number, data: Partial<ProductoInput>): Promise<boolean> {
        const fields: string[] = [];
        const values: unknown[] = [];

        const stringFields = ['categoria_id', 'codigo', 'nombre', 'descripcion', 'precio', 'area'] as const;
        for (const f of stringFields) {
            if (data[f] !== undefined) {
                fields.push(`${f} = ?`);
                values.push(f === 'categoria_id' || f === 'precio' ? Number(data[f]) : data[f]);
            }
        }
        if (data.disponible !== undefined) {
            fields.push('disponible = ?');
            values.push(data.disponible ? 1 : 0);
        }
        if (data.controla_inventario !== undefined) {
            fields.push('controla_inventario = ?');
            values.push(data.controla_inventario ? 1 : 0);
        }
        for (const f of ['ingredientes', 'guarniciones', 'modificadores'] as const) {
            if (data[f] !== undefined) {
                fields.push(`${f} = ?`);
                values.push(typeof data[f] === 'string' ? data[f] : JSON.stringify(data[f]));
            }
        }

        const existe = fields.length > 0
            ? await this.aplicarUpdate(id, fields, values)
            : await this.existeProducto(id);

        if (!existe) return false;

        // Si actualizan stock o inventario
        await this.sincronizarInventario(id, data);

        return true;
    }

    /** Ejecuta el UPDATE dinámico y reporta si alguna fila fue afectada. */
    private async aplicarUpdate(id: number, fields: string[], values: unknown[]): Promise<boolean> {
        values.push(id);
        const result = await db.query<QueryWriteResult>(
            `UPDATE productos SET ${fields.join(', ')} WHERE id = ? AND eliminado = 0`,
            values
        );
        return Number(result?.affectedRows ?? 0) > 0;
    }

    /** Verifica existencia cuando el payload no trae campos de la tabla productos. */
    private async existeProducto(id: number): Promise<boolean> {
        const rows = await db.query<{ id: number }[]>('SELECT id FROM productos WHERE id = ? AND eliminado = 0', [id]);
        return Array.isArray(rows) && rows.length > 0;
    }

    /** Upsert del registro de inventario cuando el producto controla stock. */
    private async sincronizarInventario(id: number, data: Partial<ProductoInput>): Promise<void> {
        const tocaInventario = data.controla_inventario !== undefined
            && (data.stock !== undefined || data.existencia_actual !== undefined);
        if (!tocaInventario || !data.controla_inventario) return;

        const stockActual = Number(data.stock ?? data.existencia_actual ?? 0);
        const stockMinimo = Number(data.stock_minimo ?? data.existencia_minima ?? 5);

        const existing = await db.query<{ id: number }[]>('SELECT id FROM inventario WHERE producto_id = ?', [id]);
        if (existing && existing.length > 0) {
            await db.query<QueryWriteResult>('UPDATE inventario SET existencia_actual = ?, existencia_minima = ? WHERE producto_id = ?', [stockActual, stockMinimo, id]);
        } else {
            await db.query<QueryWriteResult>('INSERT INTO inventario (producto_id, existencia_actual, existencia_minima) VALUES (?, ?, ?)', [id, stockActual, stockMinimo]);
        }
    }

    async delete(id: number) {
        // Soft delete: marcar como eliminado para mantener historial en tablas con claves foráneas
        await db.query<QueryWriteResult>('UPDATE productos SET eliminado = 1 WHERE id = ?', [id]);
        return { deleted: true, deactivated: false, message: PRODUCTO_MESSAGES.DELETE_OK };
    }

    async findCategorias(): Promise<CategoriaEntity[]> {
        const rows = await db.query<CategoriaEntity[]>('SELECT * FROM categorias ORDER BY id ASC');
        return rows || [];
    }

    async createCategoria(nombre: string, descripcion?: string): Promise<CategoriaEntity> {
        const res = await db.query<QueryWriteResult>(
            'INSERT INTO categorias (nombre, descripcion, activa) VALUES (?, ?, 1)',
            [nombre.trim(), descripcion?.trim() || null]
        );
        return { id: res.insertId, nombre: nombre.trim(), descripcion: descripcion?.trim() || null, activa: 1 };
    }
}
