import db from '../config/db.js';
import { RowDataPacket, ResultSetHeader } from 'mysql2';

export const cuentasModel = {
    async getAll() {
        try {
            // Sincronizar automáticamente cualquier pedido activo para que siempre tenga cuenta disponible
            const [pedidosActivos] = await db.query<RowDataPacket[]>(`
                SELECT p.id AS pedido_id, p.mesa_id
                FROM pedidos p
                JOIN mesas m ON p.mesa_id = m.id
                WHERE p.estado != 'cancelado' AND m.estado != 'disponible'
            `);

            for (const ped of (pedidosActivos || [])) {
                const [itemSumRows] = await db.query<RowDataPacket[]>(
                    'SELECT SUM(cantidad * precio_unitario) AS subtotal FROM detalle_pedido WHERE pedido_id = ?',
                    [ped.pedido_id]
                );
                const subtotal = Number(itemSumRows[0]?.subtotal || 0);

                const [existente] = await db.query<RowDataPacket[]>(
                    'SELECT id, estado, descuento FROM cuentas WHERE pedido_id = ?',
                    [ped.pedido_id]
                );

                if (existente.length === 0) {
                    await db.query(
                        "INSERT INTO cuentas (mesa_id, pedido_id, subtotal, descuento, total, estado) VALUES (?, ?, ?, 0, ?, 'abierta')",
                        [ped.mesa_id, ped.pedido_id, subtotal, subtotal]
                    );
                } else if (existente[0].estado !== 'pagada') {
                    const desc = Number(existente[0].descuento || 0);
                    const total = Math.max(0, subtotal - desc);
                    await db.query(
                        'UPDATE cuentas SET subtotal = ?, total = ? WHERE id = ?',
                        [subtotal, total, existente[0].id]
                    );
                }
            }
        } catch (syncErr: any) {
            console.error('Error sincronizando cuentas activas:', syncErr.message);
        }

        // Solo devolver cuentas cuyo pedido tenga al menos un ítem 'entregado'
        // (el mesero ya lo entregó a la mesa → listo para cobrar)
        const [rows] = await db.query<RowDataPacket[]>(`
            SELECT c.*, m.numero AS mesa_numero
            FROM cuentas c
            JOIN mesas m ON c.mesa_id = m.id
            WHERE c.estado != 'pagada'
              AND EXISTS (
                  SELECT 1
                  FROM detalle_pedido dp
                  WHERE dp.pedido_id = c.pedido_id
                    AND dp.estado_item = 'entregado'
              )
            ORDER BY c.id DESC
        `);

        if (rows.length === 0) return [];

        try {
            const pedidoIds = rows.map((r: any) => r.pedido_id);
            const [allItems] = await db.query<RowDataPacket[]>(`
                SELECT dp.*, pr.nombre AS producto_nombre, pr.codigo
                FROM detalle_pedido dp
                JOIN productos pr ON dp.producto_id = pr.id
                WHERE dp.pedido_id IN (?)
                ORDER BY dp.id ASC
            `, [pedidoIds]);

            const itemsByPedido = new Map<number, any[]>();
            for (const item of (allItems || [])) {
                if (!itemsByPedido.has(item.pedido_id)) {
                    itemsByPedido.set(item.pedido_id, []);
                }
                itemsByPedido.get(item.pedido_id)!.push(item);
            }

            for (const cuenta of rows) {
                cuenta.items = itemsByPedido.get(cuenta.pedido_id) || [];
            }
        } catch (itemErr: any) {
            console.error('Error cargando items de cuentas:', itemErr.message);
        }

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

    async getByMesaId(mesaId: number) {
        const [rows] = await db.query<RowDataPacket[]>(`
            SELECT c.*, m.numero AS mesa_numero
            FROM cuentas c
            JOIN mesas m ON c.mesa_id = m.id
            WHERE c.mesa_id = ? AND c.estado != 'pagada'
            ORDER BY c.id DESC
            LIMIT 1
        `, [mesaId]);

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
