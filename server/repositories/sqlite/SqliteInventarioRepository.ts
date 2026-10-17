import db from '@/config/db';
import {
    IInventarioRepository,
    InventarioEntity,
    MovimientoInventarioEntity
} from '../interfaces/IInventarioRepository';
import { NotFoundError, BadRequestError } from '@/core/errors/AppError';

export class SqliteInventarioRepository implements IInventarioRepository {
    async findAll(): Promise<InventarioEntity[]> {
        const rows = await db.query(`
            SELECT i.*, p.nombre AS producto_nombre, p.codigo, p.precio, p.area,
                   c.nombre AS categoria_nombre,
                   CASE
                       WHEN i.existencia_actual <= 0 THEN 'agotado'
                       WHEN i.existencia_actual <= i.existencia_minima THEN 'bajo'
                       ELSE 'disponible'
                   END AS estado_stock
            FROM inventario i
            JOIN productos p ON i.producto_id = p.id
            JOIN categorias c ON p.categoria_id = c.id
            ORDER BY i.existencia_actual ASC
        `);
        return rows as InventarioEntity[];
    }

    async findByProductoId(productoId: number): Promise<InventarioEntity | null> {
        const rows = await db.query(`
            SELECT i.*, p.nombre AS producto_nombre, p.codigo, p.precio, p.area,
                   c.nombre AS categoria_nombre,
                   CASE
                       WHEN i.existencia_actual <= 0 THEN 'agotado'
                       WHEN i.existencia_actual <= i.existencia_minima THEN 'bajo'
                       ELSE 'disponible'
                   END AS estado_stock
            FROM inventario i
            JOIN productos p ON i.producto_id = p.id
            JOIN categorias c ON p.categoria_id = c.id
            WHERE i.producto_id = ?
        `, [productoId]);

        if (rows.length === 0) return null;
        return rows[0] as InventarioEntity;
    }

    async restock(productoId: number, cantidad: number, motivo?: string): Promise<void> {
        const conn = await db.getConnection();
        try {
            await conn.beginTransaction();

            const result = await conn.query(
                'UPDATE inventario SET existencia_actual = existencia_actual + ?, ultima_actualizacion = CURRENT_TIMESTAMP WHERE producto_id = ?',
                [cantidad, productoId]
            );

            if ((result.affectedRows ?? result.changes ?? 0) === 0) {
                throw new NotFoundError('Producto no encontrado en inventario.');
            }

            const inv = await conn.query(
                'SELECT id FROM inventario WHERE producto_id = ?',
                [productoId]
            );

            if (inv.length > 0) {
                await conn.query(
                    `INSERT INTO movimientos_inventario (inventario_id, tipo_movimiento, cantidad, motivo)
                     VALUES (?, 'entrada', ?, ?)`,
                    [inv[0].id, cantidad, motivo || 'Restock manual']
                );
            }

            await conn.query('UPDATE productos SET disponible = 1 WHERE id = ?', [productoId]);
            await conn.commit();
        } catch (err) {
            await conn.rollback();
            throw err;
        } finally {
            conn.release();
        }
    }

    async ajuste(productoId: number, tipo: string, cantidad: number, motivo: string): Promise<void> {
        const conn = await db.getConnection();
        try {
            await conn.beginTransaction();

            if (tipo === 'salida_merma') {
                await conn.query(
                    'UPDATE inventario SET existencia_actual = MAX(0, existencia_actual - ?), ultima_actualizacion = CURRENT_TIMESTAMP WHERE producto_id = ?',
                    [cantidad, productoId]
                );
            } else {
                await conn.query(
                    'UPDATE inventario SET existencia_actual = ?, ultima_actualizacion = CURRENT_TIMESTAMP WHERE producto_id = ?',
                    [cantidad, productoId]
                );
            }

            const inv = await conn.query(
                'SELECT id FROM inventario WHERE producto_id = ?',
                [productoId]
            );

            if (inv.length > 0) {
                await conn.query(
                    'INSERT INTO movimientos_inventario (inventario_id, tipo_movimiento, cantidad, motivo) VALUES (?, ?, ?, ?)',
                    [inv[0].id, tipo, cantidad, motivo]
                );
            }

            await conn.commit();
        } catch (err) {
            await conn.rollback();
            throw err;
        } finally {
            conn.release();
        }
    }

    async getMovimientos(): Promise<MovimientoInventarioEntity[]> {
        await db.query(`
            CREATE TABLE IF NOT EXISTS movimientos_almacen (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                insumo_id INTEGER NOT NULL,
                tipo_movimiento TEXT NOT NULL,
                cantidad REAL NOT NULL,
                motivo TEXT,
                fecha DATETIME DEFAULT CURRENT_TIMESTAMP
            )
        `).catch(() => {});

        const rows = await db.query(`
            SELECT mi.id, mi.inventario_id, NULL AS insumo_id, 'menu' AS origen,
                   mi.tipo_movimiento, mi.cantidad, 'unidades' AS unidad_medida, mi.motivo, mi.fecha,
                   i.producto_id, p.nombre AS producto_nombre, p.codigo
            FROM movimientos_inventario mi
            JOIN inventario i ON mi.inventario_id = i.id
            JOIN productos p ON i.producto_id = p.id

            UNION ALL

            SELECT ma.id, NULL AS inventario_id, ma.insumo_id, 'almacen' AS origen,
                   ma.tipo_movimiento, ma.cantidad, ia.unidad_medida, ma.motivo, ma.fecha,
                   NULL AS producto_id, ia.nombre AS producto_nombre,
                   CASE WHEN ia.categoria = 'frio' THEN 'FRÍO' ELSE 'AL TIEMPO' END AS codigo
            FROM movimientos_almacen ma
            JOIN insumos_almacen ia ON ma.insumo_id = ia.id

            ORDER BY fecha DESC
            LIMIT 200
        `);
        return rows as MovimientoInventarioEntity[];
    }

    async actualizarExistenciaPorVenta(productoId: number, cantidad: number): Promise<void> {
        const conn = await db.getConnection();
        try {
            await conn.beginTransaction();

            // Verificar si el producto controla inventario
            const prod = await conn.query(
                'SELECT controla_inventario FROM productos WHERE id = ?',
                [productoId]
            );

            if (prod.length === 0) {
                throw new NotFoundError('Producto no encontrado.');
            }

            // Solo reducir inventario si controla_inventario = 1
            if (prod[0].controla_inventario === 1) {
                const result = await conn.query(
                    'UPDATE inventario SET existencia_actual = MAX(0, existencia_actual - ?), ultima_actualizacion = CURRENT_TIMESTAMP WHERE producto_id = ?',
                    [cantidad, productoId]
                );

                if ((result.affectedRows ?? result.changes ?? 0) === 0) {
                    throw new NotFoundError('Producto no encontrado en inventario.');
                }

                const inv = await conn.query(
                    'SELECT id, existencia_actual FROM inventario WHERE producto_id = ?',
                    [productoId]
                );

                if (inv.length > 0) {
                    await conn.query(
                        `INSERT INTO movimientos_inventario (inventario_id, tipo_movimiento, cantidad, motivo)
                         VALUES (?, 'salida_venta', ?, 'Venta automática')`,
                        [inv[0].id, cantidad]
                    );

                    // Si el stock llega a 0, marcar producto como no disponible
                    if (inv[0].existencia_actual <= 0) {
                        await conn.query('UPDATE productos SET disponible = 0 WHERE id = ?', [productoId]);
                    }
                }
            }

            await conn.commit();
        } catch (err) {
            await conn.rollback();
            throw err;
        } finally {
            conn.release();
        }
    }
}