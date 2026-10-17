import db from '../config/db.js';
import { RowDataPacket, ResultSetHeader } from 'mysql2';

export const pedidosModel = {
    async getAll(mesa_id?: number, estado?: string, area?: string) {
        let query = `
            SELECT p.*, m.numero AS mesa_numero, m.zona AS mesa_zona, u.nombre AS mesero_nombre
            FROM pedidos p
            JOIN mesas m ON p.mesa_id = m.id
            JOIN usuarios u ON p.mesero_id = u.id
        `;
        const params: any[] = [];
        const conditions: string[] = [];

        if (mesa_id) {
            conditions.push('p.mesa_id = ?');
            params.push(mesa_id);
        }
        if (estado) {
            conditions.push('p.estado = ?');
            params.push(estado);
        }
        if (conditions.length > 0) {
            query += ' WHERE ' + conditions.join(' AND ');
        }
        query += ' ORDER BY p.fecha_creacion DESC';

        const pedidos = await db.query<RowDataPacket[]>(query, params);

        for (const pedido of pedidos) {
            let itemsQuery = `
                SELECT dp.*, pr.nombre AS producto_nombre, pr.codigo, pr.area
                FROM detalle_pedido dp
                JOIN productos pr ON dp.producto_id = pr.id
                WHERE dp.pedido_id = ?
            `;
            const itemParams: any[] = [pedido.id];

            if (area) {
                itemsQuery += ' AND pr.area = ?';
                itemParams.push(area);
            }
            const items = await db.query<RowDataPacket[]>(itemsQuery, itemParams);
            pedido.items = items;
        }

        return area ? pedidos.filter((p: { items: string | any[]; }) => p.items.length > 0) : pedidos;
    },

    async getById(id: number) {
        const rows = await db.query<RowDataPacket[]>(`
            SELECT p.*, m.numero AS mesa_numero, m.zona AS mesa_zona, u.nombre AS mesero_nombre
            FROM pedidos p
            JOIN mesas m ON p.mesa_id = m.id
            JOIN usuarios u ON p.mesero_id = u.id
            WHERE p.id = ?
        `, [id]);

        if (rows.length === 0) return null;
        const pedido = rows[0];

        const items = await db.query<RowDataPacket[]>(`
            SELECT dp.*, pr.nombre AS producto_nombre, pr.codigo, pr.area
            FROM detalle_pedido dp
            JOIN productos pr ON dp.producto_id = pr.id
            WHERE dp.pedido_id = ?
        `, [pedido.id]);
        pedido.items = items;
        return pedido;
    },

    async create(mesa_id: number, mesero_id: number, items: any[]) {
        const conn = await db.getConnection();
        try {
            await conn.beginTransaction();

            const pedidoResult = await conn.query<ResultSetHeader>(
                'INSERT INTO pedidos (mesa_id, mesero_id, estado) VALUES (?, ?, ?)',
                [mesa_id, mesero_id, 'pendiente']
            );
            const pedidoId = pedidoResult.insertId;

            for (const item of items) {
                const prod = await conn.query<RowDataPacket[]>(
                    'SELECT precio FROM productos WHERE id = ? AND disponible = TRUE',
                    [item.producto_id]
                );
                if (prod.length === 0) {
                    throw new Error(`Producto ${item.producto_id} no disponible.`);
                }
                await conn.query(
                    `INSERT INTO detalle_pedido (pedido_id, producto_id, cantidad, precio_unitario, observaciones, estado_item)
                     VALUES (?, ?, ?, ?, ?, 'pendiente')`,
                    [pedidoId, item.producto_id, item.cantidad, prod[0].precio, item.observaciones || null]
                );
            }

            await conn.query("UPDATE mesas SET estado = 'ocupada' WHERE id = ?", [mesa_id]);
            await conn.commit();
            return pedidoId;
        } catch (err) {
            await conn.rollback();
            throw err;
        } finally {
            conn.release();
        }
    },

    async updateItemEstado(pedidoId: number, itemId: number, estado: string) {
        const result = await db.query<ResultSetHeader>(
            'UPDATE detalle_pedido SET estado_item = ? WHERE id = ? AND pedido_id = ?',
            [estado, itemId, pedidoId]
        );
        return result.affectedRows > 0;
    },

    async cancelar(id: number) {
        const pedido = await db.query<RowDataPacket[]>('SELECT * FROM pedidos WHERE id = ?', [id]);
        if (pedido.length === 0) return { error: 'Pedido no encontrado' };
        if (pedido[0].estado === 'cancelado' || pedido[0].estado === 'servido') {
            return { error: 'Este pedido no puede ser cancelado' };
        }

        await db.query("UPDATE pedidos SET estado = 'cancelado' WHERE id = ?", [id]);

        const otrosPedidos = await db.query<RowDataPacket[]>(
            "SELECT id FROM pedidos WHERE mesa_id = ? AND estado NOT IN ('cancelado', 'servido') AND id != ?",
            [pedido[0].mesa_id, id]
        );

        if (otrosPedidos.length === 0) {
            await db.query("UPDATE mesas SET estado = 'disponible' WHERE id = ?", [pedido[0].mesa_id]);
        }
        return { success: true };
    }
};
