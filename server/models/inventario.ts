import db from '../config/db.js';
import { RowDataPacket, ResultSetHeader } from 'mysql2';

export const inventarioModel = {
    async getAll() {
        const rows = await db.query<RowDataPacket[]>(`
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
        return rows;
    },

    async restock(productoId: number, cantidad: number, motivo?: string) {
        const conn = await db.getConnection();
        try {
            await conn.beginTransaction();

            const result = await conn.query<ResultSetHeader>(
                'UPDATE inventario SET existencia_actual = existencia_actual + ? WHERE producto_id = ?',
                [cantidad, productoId]
            );

            if (result.affectedRows === 0) {
                throw new Error('Producto no encontrado en inventario.');
            }

            const inv = await conn.query<RowDataPacket[]>(
                'SELECT id FROM inventario WHERE producto_id = ?',
                [productoId]
            );

            await conn.query(
                `INSERT INTO movimientos_inventario (inventario_id, tipo_movimiento, cantidad, motivo)
                 VALUES (?, 'entrada', ?, ?)`,
                [inv[0].id, cantidad, motivo || 'Restock manual']
            );

            await conn.query('UPDATE productos SET disponible = TRUE WHERE id = ?', [productoId]);
            await conn.commit();
        } catch (err) {
            await conn.rollback();
            throw err;
        } finally {
            conn.release();
        }
    },

    async ajuste(productoId: number, tipo: string, cantidad: number, motivo: string) {
        const conn = await db.getConnection();
        try {
            await conn.beginTransaction();

            if (tipo === 'salida_merma') {
                await conn.query(
                    'UPDATE inventario SET existencia_actual = GREATEST(0, existencia_actual - ?) WHERE producto_id = ?',
                    [cantidad, productoId]
                );
            } else {
                await conn.query(
                    'UPDATE inventario SET existencia_actual = ? WHERE producto_id = ?',
                    [cantidad, productoId]
                );
            }

            const inv = await conn.query<RowDataPacket[]>(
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
    },

    async getMovimientos() {
        const rows = await db.query<RowDataPacket[]>(`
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
        return rows;
    }
};
