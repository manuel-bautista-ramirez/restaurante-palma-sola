import db, { type DbConnection, type QueryWriteResult } from '@/config/db';
import {
    IInventarioRepository,
    InventarioEntity,
    MovimientoInventarioEntity
} from './interfaces/IInventarioRepository';
import { NotFoundError } from '@/core/errors/AppError';
import {
    STOCK_STATES, INVENTARIO_TIPOS, ALMACEN_CATEGORIAS, INVENTARIO_ORIGEN,
    INVENTARIO_MESSAGES, ALMACEN_DEFAULT_UNIDAD, ALMACEN_CATEGORIA_ETIQUETAS,
    INVENTARIO_MOTIVOS
} from '@/constants/index';

const SELECT_INVENTARIO = `
    SELECT i.*, p.nombre AS producto_nombre, p.codigo, p.precio, p.area,
           c.nombre AS categoria_nombre,
           CASE
               WHEN i.existencia_actual <= 0 THEN '${STOCK_STATES.OUT}'
               WHEN i.existencia_actual <= i.existencia_minima THEN '${STOCK_STATES.LOW}'
               ELSE '${STOCK_STATES.AVAILABLE}'
           END AS estado_stock
    FROM inventario i
    JOIN productos p ON i.producto_id = p.id
    JOIN categorias c ON p.categoria_id = c.id
`;

interface InventarioIdRow {
    id: number;
}

interface ProductoFlagRow {
    controla_inventario: number;
}

interface InventarioSalidaRow {
    id: number;
    existencia_actual: number;
}

export class InventarioRepository implements IInventarioRepository {
    async findAll(): Promise<InventarioEntity[]> {
        return db.query<InventarioEntity[]>(`
            ${SELECT_INVENTARIO}
            ORDER BY i.existencia_actual ASC
        `);
    }

    async findByProductoId(productoId: number): Promise<InventarioEntity | null> {
        const rows = await db.query<InventarioEntity[]>(`
            ${SELECT_INVENTARIO}
            WHERE i.producto_id = ?
        `, [productoId]);

        return rows.length > 0 ? rows[0] : null;
    }

    async restock(productoId: number, cantidad: number, motivo?: string): Promise<void> {
        const conn = await db.getConnection();
        try {
            await conn.beginTransaction();

            const result = await conn.query<QueryWriteResult>(
                'UPDATE inventario SET existencia_actual = existencia_actual + ?, ultima_actualizacion = NOW() WHERE producto_id = ?',
                [cantidad, productoId]
            );

            if (result.affectedRows === 0) {
                throw new NotFoundError(INVENTARIO_MESSAGES.NOT_FOUND_INVENTORY);
            }

            const inv = await conn.query<InventarioIdRow[]>(
                'SELECT id FROM inventario WHERE producto_id = ?',
                [productoId]
            );

            if (inv.length > 0) {
                await conn.query<QueryWriteResult>(
                    `INSERT INTO movimientos_inventario (inventario_id, tipo_movimiento, cantidad, motivo)
                     VALUES (?, '${INVENTARIO_TIPOS.ENTRY}', ?, ?)`,
                    [inv[0].id, cantidad, motivo || INVENTARIO_MOTIVOS.RESTOCK_MANUAL]
                );
            }

            await conn.query<QueryWriteResult>('UPDATE productos SET disponible = TRUE WHERE id = ?', [productoId]);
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

            if (tipo === INVENTARIO_TIPOS.WASTE_EXIT) {
                await conn.query<QueryWriteResult>(
                    'UPDATE inventario SET existencia_actual = GREATEST(0, existencia_actual - ?), ultima_actualizacion = NOW() WHERE producto_id = ?',
                    [cantidad, productoId]
                );
            } else {
                await conn.query<QueryWriteResult>(
                    'UPDATE inventario SET existencia_actual = ?, ultima_actualizacion = NOW() WHERE producto_id = ?',
                    [cantidad, productoId]
                );
            }

            const inv = await conn.query<InventarioIdRow[]>(
                'SELECT id FROM inventario WHERE producto_id = ?',
                [productoId]
            );

            if (inv.length > 0) {
                await conn.query<QueryWriteResult>(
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
        return db.query<MovimientoInventarioEntity[]>(`
            SELECT mi.id, mi.inventario_id, NULL AS insumo_id, '${INVENTARIO_ORIGEN.MENU}' AS origen,
                   mi.tipo_movimiento, mi.cantidad, '${ALMACEN_DEFAULT_UNIDAD}' AS unidad_medida, mi.motivo, mi.fecha,
                   i.producto_id, p.nombre AS producto_nombre, p.codigo
            FROM movimientos_inventario mi
            JOIN inventario i ON mi.inventario_id = i.id
            JOIN productos p ON i.producto_id = p.id

            UNION ALL

            SELECT ma.id, NULL AS inventario_id, ma.insumo_id, '${INVENTARIO_ORIGEN.ALMACEN}' AS origen,
                   ma.tipo_movimiento, ma.cantidad, ia.unidad_medida, ma.motivo, ma.fecha,
                   NULL AS producto_id, ia.nombre AS producto_nombre,
                   CASE WHEN ia.categoria = '${ALMACEN_CATEGORIAS.COLD}' THEN '${ALMACEN_CATEGORIA_ETIQUETAS[ALMACEN_CATEGORIAS.COLD]}' ELSE '${ALMACEN_CATEGORIA_ETIQUETAS[ALMACEN_CATEGORIAS.ROOM_TEMP]}' END AS codigo
            FROM movimientos_almacen ma
            JOIN insumos_almacen ia ON ma.insumo_id = ia.id

            ORDER BY fecha DESC
            LIMIT 200
        `);
    }

    async actualizarExistenciaPorVenta(productoId: number, cantidad: number): Promise<void> {
        const conn = await db.getConnection();
        try {
            await conn.beginTransaction();

            // Verificar si el producto controla inventario
            const prod = await conn.query<ProductoFlagRow[]>(
                'SELECT controla_inventario FROM productos WHERE id = ?',
                [productoId]
            );

            if (prod.length === 0) {
                throw new NotFoundError(INVENTARIO_MESSAGES.PRODUCTO_NOT_FOUND);
            }

            // Solo reducir inventario si controla_inventario = 1
            if (prod[0].controla_inventario === 1) {
                await this.registrarSalidaInventario(conn, productoId, cantidad);
            }

            await conn.commit();
        } catch (err) {
            await conn.rollback();
            throw err;
        } finally {
            conn.release();
        }
    }

    /** Descuenta existencia por venta, registra el movimiento y desactiva el producto si llega a 0. */
    private async registrarSalidaInventario(conn: DbConnection, productoId: number, cantidad: number): Promise<void> {
        const result = await conn.query<QueryWriteResult>(
            'UPDATE inventario SET existencia_actual = GREATEST(0, existencia_actual - ?), ultima_actualizacion = NOW() WHERE producto_id = ?',
            [cantidad, productoId]
        );

        if (result.affectedRows === 0) {
            throw new NotFoundError(INVENTARIO_MESSAGES.NOT_FOUND_INVENTORY);
        }

        const inv = await conn.query<InventarioSalidaRow[]>(
            'SELECT id, existencia_actual FROM inventario WHERE producto_id = ?',
            [productoId]
        );

        if (inv.length === 0) return;

        await conn.query<QueryWriteResult>(
            `INSERT INTO movimientos_inventario (inventario_id, tipo_movimiento, cantidad, motivo)
             VALUES (?, '${INVENTARIO_TIPOS.SALE_EXIT}', ?, '${INVENTARIO_MOTIVOS.VENTA_AUTOMATICA}')`,
            [inv[0].id, cantidad]
        );

        // Si el stock llega a 0, marcar producto como no disponible
        if (inv[0].existencia_actual <= 0) {
            await conn.query<QueryWriteResult>('UPDATE productos SET disponible = FALSE WHERE id = ?', [productoId]);
        }
    }
}
