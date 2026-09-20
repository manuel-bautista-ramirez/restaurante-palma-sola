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

        const [rows] = await db.query<RowDataPacket[]>(`
            SELECT 
                c.*, 
                m.numero AS mesa_numero,
                p.mesero_id,
                p.fecha_creacion AS pedido_fecha,
                u.nombre AS mesero_nombre,
                u.usuario AS mesero_usuario
            FROM cuentas c
            JOIN mesas m ON c.mesa_id = m.id
            LEFT JOIN pedidos p ON c.pedido_id = p.id
            LEFT JOIN usuarios u ON p.mesero_id = u.id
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

        try {
            const cuentaIds = rows.map((r: any) => r.id);
            const [pagosRows] = await db.query<RowDataPacket[]>(`
                SELECT pg.*, uc.nombre AS cajero_nombre, uc.usuario AS cajero_usuario
                FROM pagos pg
                LEFT JOIN usuarios uc ON pg.cajero_id = uc.id
                WHERE pg.cuenta_id IN (?)
                ORDER BY pg.fecha_pago ASC
            `, [cuentaIds]);

            const pagosByCuenta = new Map<number, any[]>();
            for (const pago of (pagosRows || [])) {
                if (!pagosByCuenta.has(pago.cuenta_id)) {
                    pagosByCuenta.set(pago.cuenta_id, []);
                }
                pagosByCuenta.get(pago.cuenta_id)!.push(pago);
            }

            for (const cuenta of rows) {
                cuenta.pagos = pagosByCuenta.get(cuenta.id) || [];
            }
        } catch (pagosErr: any) {
            console.error('Error cargando pagos de cuentas:', pagosErr.message);
        }

        return rows;
    },

    async getById(id: number) {
        const [rows] = await db.query<RowDataPacket[]>(`
            SELECT 
                c.*, 
                m.numero AS mesa_numero,
                p.mesero_id,
                p.fecha_creacion AS pedido_fecha,
                u.nombre AS mesero_nombre,
                u.usuario AS mesero_usuario
            FROM cuentas c
            JOIN mesas m ON c.mesa_id = m.id
            LEFT JOIN pedidos p ON c.pedido_id = p.id
            LEFT JOIN usuarios u ON p.mesero_id = u.id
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

        cuenta.items = items || [];

        const [pagos] = await db.query<RowDataPacket[]>(`
            SELECT pg.*, uc.nombre AS cajero_nombre, uc.usuario AS cajero_usuario
            FROM pagos pg
            LEFT JOIN usuarios uc ON pg.cajero_id = uc.id
            WHERE pg.cuenta_id = ?
            ORDER BY pg.fecha_pago ASC
        `, [cuenta.id]);

        cuenta.pagos = pagos || [];

        return cuenta;
    },

    async getByMesaId(mesaId: number) {
        const [rows] = await db.query<RowDataPacket[]>(`
            SELECT 
                c.*, 
                m.numero AS mesa_numero,
                p.mesero_id,
                p.fecha_creacion AS pedido_fecha,
                u.nombre AS mesero_nombre,
                u.usuario AS mesero_usuario
            FROM cuentas c
            JOIN mesas m ON c.mesa_id = m.id
            LEFT JOIN pedidos p ON c.pedido_id = p.id
            LEFT JOIN usuarios u ON p.mesero_id = u.id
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

        cuenta.items = items || [];

        const [pagos] = await db.query<RowDataPacket[]>(`
            SELECT pg.*, uc.nombre AS cajero_nombre, uc.usuario AS cajero_usuario
            FROM pagos pg
            LEFT JOIN usuarios uc ON pg.cajero_id = uc.id
            WHERE pg.cuenta_id = ?
            ORDER BY pg.fecha_pago ASC
        `, [cuenta.id]);

        cuenta.pagos = pagos || [];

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
