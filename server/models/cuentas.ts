import db from '../config/db.js';
import { RowDataPacket, ResultSetHeader } from 'mysql2';

// Función auxiliar para detectar si estamos usando SQLite
const isSqlite = (db as any).db !== undefined;

export const cuentasModel = {
    async getAll() {
        try {
            // Sincronizar automáticamente cualquier pedido activo para que siempre tenga cuenta disponible
            const pedidosActivos = await db.query<RowDataPacket[]>(`
                SELECT p.id AS pedido_id, p.mesa_id, p.mesero_id
                FROM pedidos p
                JOIN mesas m ON p.mesa_id = m.id
                WHERE p.estado != 'cancelado' AND m.estado != 'disponible'
                ORDER BY p.fecha_creacion ASC, p.id ASC
            `);

            for (const ped of (pedidosActivos || [])) {
                const itemSumRows = await db.query<RowDataPacket[]>(
                    'SELECT SUM(cantidad * precio_unitario) AS subtotal FROM detalle_pedido WHERE pedido_id = ?',
                    [ped.pedido_id]
                );
                const subtotal = Number(itemSumRows[0]?.subtotal || 0);

                // Primero verificar si el pedido ya está en alguna cuenta
                const pedidoEnCuenta = await db.query<RowDataPacket[]>(
                    "SELECT id, estado, pedido_ids FROM cuentas WHERE pedido_ids LIKE ?",
                    [`%${ped.pedido_id}%`]
                );

                // Si el pedido ya está en una cuenta pagada, no hacer nada
                if (pedidoEnCuenta.length > 0 && pedidoEnCuenta[0].estado === 'pagada') {
                    continue;
                }

                // Buscar si ya existe una cuenta abierta para la mesa
                const existente = await db.query<RowDataPacket[]>(
                    "SELECT id, estado, descuento, pedido_ids, mesero_id FROM cuentas WHERE mesa_id = ? AND estado != 'pagada'",
                    [ped.mesa_id]
                );

                if (existente.length === 0) {
                    // Crear nueva cuenta para la mesa con el pedido_id en el campo pedido_ids y mesero_id
                    await db.query(
                        "INSERT INTO cuentas (mesa_id, pedido_id, subtotal, descuento, total, estado, pedido_ids, mesero_id) VALUES (?, ?, ?, 0, ?, 'abierta', ?, ?)",
                        [ped.mesa_id, ped.pedido_id, subtotal, subtotal, ped.pedido_id.toString(), ped.mesero_id]
                    );
                } else {
                    // Actualizar cuenta existente agregando el nuevo pedido_id y mesero_id
                    const cuenta = existente[0];
                    let pedidoIds = cuenta.pedido_ids ? cuenta.pedido_ids.split(',').map(Number) : [];
                    if (!pedidoIds.includes(ped.pedido_id)) {
                        pedidoIds.push(ped.pedido_id);
                    }

                    // Si habían cuentas secundarias abiertas para la misma mesa, fusionar sus pedido_ids
                    if (existente.length > 1) {
                        for (const extra of existente.slice(1)) {
                            const extraPeds = extra.pedido_ids ? extra.pedido_ids.split(',').map(Number) : (extra.pedido_id ? [extra.pedido_id] : []);
                            for (const p of extraPeds) {
                                if (!pedidoIds.includes(p)) pedidoIds.push(p);
                            }
                        }
                        const extraIds = existente.slice(1).map((e: any) => e.id);
                        if (isSqlite) {
                            await db.query(`DELETE FROM cuentas WHERE id IN (${extraIds.map(() => '?').join(',')})`, extraIds);
                        } else {
                            await db.query('DELETE FROM cuentas WHERE id IN (?)', [extraIds]);
                        }
                    }

                    // Recalcular total sumando todos los pedidos de la mesa
                    let allPedidos;
                    if (isSqlite) {
                        allPedidos = await db.query<RowDataPacket[]>(
                            `SELECT SUM(cantidad * precio_unitario) AS subtotal FROM detalle_pedido WHERE pedido_id IN (${pedidoIds.map(() => '?').join(',')})`,
                            pedidoIds
                        );
                    } else {
                        allPedidos = await db.query<RowDataPacket[]>(
                            'SELECT SUM(cantidad * precio_unitario) AS subtotal FROM detalle_pedido WHERE pedido_id IN (?)',
                            [pedidoIds]
                        );
                    }
                    const newSubtotal = Number(allPedidos[0]?.subtotal || 0);
                    const desc = Number(cuenta.descuento || 0);
                    const total = Math.max(0, newSubtotal - desc);
                    const meseroIdFinal = cuenta.mesero_id || ped.mesero_id;

                    await db.query(
                        'UPDATE cuentas SET subtotal = ?, total = ?, pedido_ids = ?, mesero_id = ? WHERE id = ?',
                        [newSubtotal, total, pedidoIds.join(','), meseroIdFinal, cuenta.id]
                    );
                }
            }

            // Asegurar que cualquier cuenta abierta sin mesero_id lo recupere del pedido
            try {
                if (isSqlite) {
                    await db.query(`
                        UPDATE cuentas
                        SET mesero_id = (
                            SELECT p.mesero_id
                            FROM pedidos p
                            WHERE p.id = cuentas.pedido_id OR (',' || COALESCE(cuentas.pedido_ids, '') || ',' LIKE '%,' || p.id || ',%')
                            LIMIT 1
                        )
                        WHERE mesero_id IS NULL AND estado != 'pagada'
                    `);
                }
            } catch (fillErr: any) {
                console.error('Error al actualizar mesero_id en cuentas:', fillErr.message);
            }
        } catch (syncErr: any) {
            console.error('Error sincronizando cuentas activas:', syncErr.message);
        }

        // Obtener cuentas activas (una por mesa)
        const rows = await db.query<RowDataPacket[]>(`
            SELECT
                c.mesa_id,
                m.numero AS mesa_numero,
                m.zona AS mesa_zona,
                c.id AS cuenta_id,
                c.subtotal AS subtotal,
                c.descuento AS descuento,
                c.total AS total,
                c.estado AS estado,
                c.pedido_ids AS pedido_ids,
                COALESCE(c.mesero_id, p.mesero_id) AS mesero_id,
                COALESCE(u.nombre, up.nombre) AS mesero_nombre,
                u2.nombre AS cajero_nombre
            FROM cuentas c
            JOIN mesas m ON c.mesa_id = m.id
            LEFT JOIN pedidos p ON c.pedido_id = p.id
            LEFT JOIN usuarios u ON c.mesero_id = u.id
            LEFT JOIN usuarios up ON p.mesero_id = up.id
            LEFT JOIN usuarios u2 ON c.cajero_id = u2.id
            WHERE c.estado != 'pagada'
              AND (
                  c.estado = 'pendiente_confirmacion'
                  OR EXISTS (
                      SELECT 1
                      FROM detalle_pedido dp
                      WHERE (',' || c.pedido_ids || ',' LIKE '%,' || dp.pedido_id || ',%' OR c.pedido_id = dp.pedido_id)
                        AND dp.estado_item = 'entregado'
                  )
              )
            ORDER BY c.mesa_id ASC
        `);

        if (rows.length === 0) return [];

        try {
            // Obtener todos los IDs de pedidos de las cuentas consolidadas
            const pedidoIdsArray = rows.flatMap((r: any) => r.pedido_ids.split(',').map(Number));

            if (pedidoIdsArray.length === 0) return [];

            const allItems = await db.query<RowDataPacket[]>(`
                SELECT dp.*, pr.nombre AS producto_nombre, pr.codigo
                FROM detalle_pedido dp
                JOIN productos pr ON dp.producto_id = pr.id
                WHERE dp.pedido_id IN (?)
                ORDER BY dp.id ASC
            `, [pedidoIdsArray]);

            const itemsByPedido = new Map<number, any[]>();
            for (const item of (allItems || [])) {
                if (!itemsByPedido.has(item.pedido_id)) {
                    itemsByPedido.set(item.pedido_id, []);
                }
                itemsByPedido.get(item.pedido_id)!.push(item);
            }

            // Agregar todos los items a cada cuenta consolidada
            for (const cuenta of rows) {
                const pedidosIds = cuenta.pedido_ids.split(',').map(Number);
                cuenta.items = [];
                for (const pedidoId of pedidosIds) {
                    const items = itemsByPedido.get(pedidoId) || [];
                    cuenta.items.push(...items);
                }
            }
        } catch (itemErr: any) {
            console.error('Error cargando items de cuentas:', itemErr.message);
        }

        return rows;
    },

    async getById(id: number) {
        const rows = await db.query<RowDataPacket[]>(`
            SELECT c.*, m.numero AS mesa_numero, m.zona AS mesa_zona,
                   COALESCE(c.mesero_id, p.mesero_id) AS mesero_id,
                   COALESCE(u.nombre, up.nombre) AS mesero_nombre
            FROM cuentas c
            JOIN mesas m ON c.mesa_id = m.id
            LEFT JOIN pedidos p ON c.pedido_id = p.id
            LEFT JOIN usuarios u ON c.mesero_id = u.id
            LEFT JOIN usuarios up ON p.mesero_id = up.id
            WHERE c.id = ?
        `, [id]);

        if (rows.length === 0) return null;
        const cuenta = rows[0];

        const items = await db.query<RowDataPacket[]>(`
            SELECT dp.*, pr.nombre AS producto_nombre, pr.codigo
            FROM detalle_pedido dp
            JOIN productos pr ON dp.producto_id = pr.id
            WHERE dp.pedido_id = ?
        `, [cuenta.pedido_id]);

        cuenta.items = items;
        return cuenta;
    },

    async getByMesaId(mesaId: number) {
        const rows = await db.query<RowDataPacket[]>(`
            SELECT c.*, m.numero AS mesa_numero, m.zona AS mesa_zona,
                   COALESCE(c.mesero_id, p.mesero_id) AS mesero_id,
                   COALESCE(u.nombre, up.nombre) AS mesero_nombre
            FROM cuentas c
            JOIN mesas m ON c.mesa_id = m.id
            LEFT JOIN pedidos p ON c.pedido_id = p.id
            LEFT JOIN usuarios u ON c.mesero_id = u.id
            LEFT JOIN usuarios up ON p.mesero_id = up.id
            WHERE c.mesa_id = ? AND c.estado != 'pagada'
            ORDER BY c.id DESC
            LIMIT 1
        `, [mesaId]);

        if (rows.length === 0) return null;
        const cuenta = rows[0];

        const items = await db.query<RowDataPacket[]>(`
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

            const items = await conn.query<RowDataPacket[]>(
                'SELECT cantidad, precio_unitario FROM detalle_pedido WHERE pedido_id = ?',
                [pedido_id]
            );

            const subtotal = items.reduce((sum, i) => sum + (i.cantidad * i.precio_unitario), 0);
            const total = Math.max(0, subtotal - descuento);

            const existing = await conn.query<RowDataPacket[]>(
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
                const result = await conn.query<ResultSetHeader>(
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
