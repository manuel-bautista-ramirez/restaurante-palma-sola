import db from '../config/db.js';
import { RowDataPacket, ResultSetHeader } from 'mysql2';

export const cuentasModel = {
    async getAll() {
        const [rows] = await db.query<RowDataPacket[]>(`
            SELECT c.*, m.numero AS mesa_numero
            FROM cuentas c
            JOIN mesas m ON c.mesa_id = m.id
            ORDER BY c.id DESC
        `);
        return rows;
    },

    async getById(id: number) {
        const [rows] = await db.query<RowDataPacket[]>(`
            SELECT c.*, m.numero AS mesa_numero
            FROM cuentas c
            JOIN mesas m ON c.mesa_id = m.id
            WHERE c.id = ?
        `, [id]);

        if (rows.length === 0) return null;
        const cuenta = rows[0];

        const [items] = await db.query<RowDataPacket[]>(`
            SELECT dp.*, pr.nombre AS producto_nombre, pr.codigo
            FROM detalle_pedido dp
            JOIN productos pr ON dp.producto_id = pr.id
            WHERE dp.pedido_id = ?
        `, [cuenta.pedido_id]);

        cuenta.items = items;
        return cuenta;
    },

    async generarPrecuenta(mesa_id: number, pedido_id: number, descuento: number = 0) {
        const conn = await db.getConnection();
        try {
            await conn.beginTransaction();

            const [items] = await conn.query<RowDataPacket[]>(
                'SELECT cantidad, precio_unitario FROM detalle_pedido WHERE pedido_id = ?',
                [pedido_id]
            );

            const subtotal = items.reduce((sum, i) => sum + (i.cantidad * i.precio_unitario), 0);
            const total = Math.max(0, subtotal - descuento);

            const [existing] = await conn.query<RowDataPacket[]>(
                'SELECT id FROM cuentas WHERE pedido_id = ?',
                [pedido_id]
            );

            let cuentaId;
            if (existing.length > 0) {
                cuentaId = existing[0].id;
                await conn.query(
                    "UPDATE cuentas SET subtotal = ?, descuento = ?, total = ?, estado = 'pre_cuenta' WHERE id = ?",
                    [subtotal, descuento, total, cuentaId]
                );
            } else {
                const [result] = await conn.query<ResultSetHeader>(
                    "INSERT INTO cuentas (mesa_id, pedido_id, subtotal, descuento, total, estado) VALUES (?, ?, ?, ?, ?, 'pre_cuenta')",
                    [mesa_id, pedido_id, subtotal, descuento, total]
                );
                cuentaId = result.insertId;
            }

            await conn.query("UPDATE mesas SET estado = 'esperando_pago' WHERE id = ?", [mesa_id]);
            await conn.commit();
            
            return { id: cuentaId, mesa_id, pedido_id, subtotal, descuento, total };
        } catch (err) {
            await conn.rollback();
            throw err;
        } finally {
            conn.release();
        }
    }
};
