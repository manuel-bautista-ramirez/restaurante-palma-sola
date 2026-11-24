import db, { type QueryWriteResult } from '@/config/db';
import {
    IPedidosRepository,
    PedidoEntity,
    ItemComandaInput,
    DetallePedidoEntity
} from './interfaces/IPedidosRepository';
import { NotFoundError, BadRequestError } from '@/core/errors/AppError';
import { CUENTA_STATES, MESA_STATES, PEDIDO_STATES, ITEM_STATES, PEDIDO_MESSAGES, PRODUCTO_MESSAGES } from '@/constants/index';

/** Filas crudas de agregados y lookups auxiliares. */
interface SubtotalRow {
    subtotal: number | null;
}
interface CountRow {
    total: number;
}
interface IdRow {
    id: number;
}
interface MesaIdRow {
    mesa_id: number;
}
interface PedidoSimpleRow {
    id: number;
    mesa_id: number;
    estado: string;
}
interface ProductoSearchRow {
    id: number;
    nombre: string;
    precio: number;
    disponible: number;
}
interface ProductoCambioRow {
    id: number;
    nombre: string;
    codigo?: string;
    area?: string;
    precio: number;
    disponible: number;
}
interface CuentaSyncRow {
    id: number;
    subtotal?: number;
    descuento?: number;
    pedido_ids?: string | null;
}
interface CuentaAbiertaRow {
    id: number;
    pedido_id?: number | null;
    pedido_ids?: string | null;
    descuento?: number;
}
/** Item de detalle_pedido con JOIN a productos (producto_nombre siempre presente). */
interface PedidoItemRow extends DetallePedidoEntity {
    producto_nombre: string;
}

export class PedidosRepository implements IPedidosRepository {
    async findAll(mesa_id?: number, estado?: string, area?: string, mesero_id?: number): Promise<PedidoEntity[]> {
        let query = `
            SELECT p.*, m.numero AS mesa_numero, m.zona AS mesa_zona, u.nombre AS mesero_nombre,
                c.mesero_id AS mesa_mesero_id, responsable.nombre AS mesa_mesero_nombre, c.estado AS cuenta_estado
            FROM pedidos p
            JOIN mesas m ON p.mesa_id = m.id
            JOIN usuarios u ON p.mesero_id = u.id
            LEFT JOIN cuentas c ON (c.pedido_id = p.id OR CONCAT(',', COALESCE(c.pedido_ids, ''), ',') LIKE CONCAT('%,', p.id, ',%'))
            LEFT JOIN usuarios responsable ON c.mesero_id = responsable.id
        `;
        const params: unknown[] = [];
        const conditions: string[] = [];

        // Por defecto, sólo listar pedidos activos no liquidados previamente
        conditions.push(`(c.estado IS NULL OR c.estado != '${CUENTA_STATES.PAID}')`);

        if (mesa_id) {
            conditions.push('p.mesa_id = ?');
            params.push(mesa_id);
        }
        if (estado) {
            conditions.push('p.estado = ?');
            params.push(estado);
        }
        if (mesero_id) {
            conditions.push('p.mesero_id = ?');
            params.push(mesero_id);
        }
        if (conditions.length > 0) {
            query += ' WHERE ' + conditions.join(' AND ');
        }
        query += ' ORDER BY p.fecha_creacion DESC';

        const pedidos = await db.query<PedidoEntity[]>(query, params);

        if (pedidos.length === 0) {
            return [];
        }

        const pedidoIds = pedidos.map(p => p.id);

        let itemsQuery = `
            SELECT dp.*, pr.nombre AS producto_nombre, pr.codigo, pr.area
            FROM detalle_pedido dp
            JOIN productos pr ON dp.producto_id = pr.id
            WHERE dp.pedido_id IN (?)
        `;
        const itemParams: unknown[] = [pedidoIds];

        if (area) {
            itemsQuery += ' AND pr.area = ?';
            itemParams.push(area);
        }

        const items = await db.query<DetallePedidoEntity[]>(itemsQuery, itemParams);

        const itemsByPedidoId = new Map<number, DetallePedidoEntity[]>();
        for (const item of items) {
            if (!itemsByPedidoId.has(item.pedido_id)) {
                itemsByPedidoId.set(item.pedido_id, []);
            }
            itemsByPedidoId.get(item.pedido_id)!.push(item);
        }

        for (const pedido of pedidos) {
            pedido.items = itemsByPedidoId.get(pedido.id) || [];
        }

        return area ? pedidos.filter(p => p.items!.length > 0) : pedidos;
    }

    async findById(id: number): Promise<PedidoEntity | null> {
        const rows = await db.query<PedidoEntity[]>(`
            SELECT p.*, m.numero AS mesa_numero, m.zona AS mesa_zona, u.nombre AS mesero_nombre,
                c.mesero_id AS mesa_mesero_id, responsable.nombre AS mesa_mesero_nombre, c.estado AS cuenta_estado
            FROM pedidos p
            JOIN mesas m ON p.mesa_id = m.id
            JOIN usuarios u ON p.mesero_id = u.id
            LEFT JOIN cuentas c ON (c.pedido_id = p.id OR CONCAT(',', COALESCE(c.pedido_ids, ''), ',') LIKE CONCAT('%,', p.id, ',%'))
            LEFT JOIN usuarios responsable ON c.mesero_id = responsable.id
            WHERE p.id = ?
        `, [id]);

        if (rows.length === 0) return null;

        const pedido = rows[0];

        const items = await db.query<DetallePedidoEntity[]>(`
            SELECT dp.*, pr.nombre AS producto_nombre, pr.codigo, pr.area
            FROM detalle_pedido dp
            JOIN productos pr ON dp.producto_id = pr.id
            WHERE dp.pedido_id = ?
        `, [pedido.id]);

        pedido.items = items;
        return pedido;
    }

    async createTransactional(
        mesa_id: number,
        mesero_id: number,
        items: ItemComandaInput[]
    ): Promise<number> {
        const conn = await db.getConnection();
        let pedidoId: number;

        try {
            await conn.beginTransaction();

            const pedidoResult = await conn.query<QueryWriteResult>(
                'INSERT INTO pedidos (mesa_id, mesero_id, estado) VALUES (?, ?, ?)',
                [mesa_id, mesero_id, PEDIDO_STATES.PENDING]
            );
            pedidoId = pedidoResult.insertId;

            for (const item of items) {
                const prodRows = await conn.query<ProductoSearchRow[]>(
                    'SELECT id, nombre, precio, disponible FROM productos WHERE id = ?',
                    [item.producto_id]
                );

                if (prodRows.length === 0) {
                    throw new NotFoundError(PRODUCTO_MESSAGES.PRODUCT_NOT_FOUND_BY_ID(item.producto_id));
                }

                const producto = prodRows[0];
                if (!producto.disponible) {
                    throw new BadRequestError(PRODUCTO_MESSAGES.PRODUCT_NOT_AVAILABLE(producto.nombre));
                }

                await conn.query<QueryWriteResult>(
                    `INSERT INTO detalle_pedido (pedido_id, producto_id, cantidad, precio_unitario, observaciones, estado_item)
                     VALUES (?, ?, ?, ?, ?, '${ITEM_STATES.PENDING}')`,
                    [pedidoId, item.producto_id, item.cantidad, producto.precio, item.observaciones || null]
                );
            }

            // Al tomar el pedido la reserva se cumple: limpiar el nombre del cliente
            await conn.query<QueryWriteResult>(
                `UPDATE mesas SET estado = '${MESA_STATES.OCCUPIED}', cliente_reserva = NULL WHERE id = ?`,
                [mesa_id]
            );

            // Sincronizar o crear cuenta abierta automáticamente para este pedido
            const itemSumRows = await conn.query<SubtotalRow[]>(
                'SELECT SUM(cantidad * precio_unitario) AS subtotal FROM detalle_pedido WHERE pedido_id = ?',
                [pedidoId]
            );
            const subtotal = Number(itemSumRows[0]?.subtotal || 0);

            // Verificar si la mesa ya tiene una cuenta abierta
            const existingCuentas = await conn.query<CuentaSyncRow[]>(
                `SELECT id, subtotal, descuento, pedido_ids FROM cuentas WHERE mesa_id = ? AND estado != '${CUENTA_STATES.PAID}' ORDER BY id ASC`,
                [mesa_id]
            );
            const existingList = existingCuentas;

            if (existingList.length > 0) {
                const mainCuenta = existingList[0];
                const pedidoIds = mainCuenta.pedido_ids ? mainCuenta.pedido_ids.split(',').map(Number) : [];
                if (!pedidoIds.includes(pedidoId)) {
                    pedidoIds.push(pedidoId);
                }

                const allItems = await conn.query<SubtotalRow[]>(
                    'SELECT SUM(cantidad * precio_unitario) AS subtotal FROM detalle_pedido WHERE pedido_id IN (?)',
                    [pedidoIds]
                );
                const newSubtotal = Number(allItems[0]?.subtotal || 0);
                const desc = Number(mainCuenta.descuento || 0);
                const total = Math.max(0, newSubtotal - desc);

                await conn.query<QueryWriteResult>(
                    'UPDATE cuentas SET subtotal = ?, total = ?, pedido_ids = ?, mesero_id = COALESCE(mesero_id, ?) WHERE id = ?',
                    [newSubtotal, total, pedidoIds.join(','), mesero_id, mainCuenta.id]
                );

                if (existingList.length > 1) {
                    const extraIds = existingList.slice(1).map(c => c.id);
                    await conn.query<QueryWriteResult>('DELETE FROM cuentas WHERE id IN (?)', [extraIds]);
                }
            } else {
                await conn.query<QueryWriteResult>(
                    `INSERT INTO cuentas (mesa_id, pedido_id, subtotal, descuento, total, estado, pedido_ids, mesero_id) VALUES (?, ?, ?, 0, ?, '${CUENTA_STATES.OPEN}', ?, ?)`,
                    [mesa_id, pedidoId, subtotal, subtotal, pedidoId.toString(), mesero_id]
                );
            }

            await conn.commit();
            return pedidoId;
        } catch (err) {
            await conn.rollback();
            throw err;
        } finally {
            conn.release();
        }
    }

    async updateItemEstado(pedidoId: number, itemId: number, estado: string): Promise<boolean> {
        // 'entregado' tiene su propio método dedicado: marcarEntregado()
        if (estado === ITEM_STATES.DELIVERED) {
            throw new BadRequestError(PEDIDO_MESSAGES.MUST_USE_MARK_DELIVERED());
        }

        // Determinar qué campo de timestamp actualizar según el nuevo estado
        let timestampField = '';
        if (estado === ITEM_STATES.IN_PREPARATION) timestampField = ', fecha_inicio_preparacion = NOW()';
        else if (estado === ITEM_STATES.SERVED) timestampField = ', fecha_servido = NOW()';
        else if (estado === ITEM_STATES.READY) timestampField = ', fecha_listo = NOW()';

        const result = await db.query<QueryWriteResult>(
            `UPDATE detalle_pedido SET estado_item = ?${timestampField} WHERE id = ? AND pedido_id = ?`,
            [estado, itemId, pedidoId]
        );

        if (result.affectedRows === 0) return false;

        // Si se empieza a preparar un ítem, pasar pedido a 'en_preparacion' y mesa a 'en_proceso' (Preparando)
        if (estado === ITEM_STATES.IN_PREPARATION) {
            await db.query<QueryWriteResult>(`UPDATE pedidos SET estado = '${PEDIDO_STATES.IN_PREPARATION}' WHERE id = ? AND estado = '${PEDIDO_STATES.PENDING}'`, [pedidoId]);
            const pedRows = await db.query<MesaIdRow[]>('SELECT mesa_id FROM pedidos WHERE id = ?', [pedidoId]);
            if (pedRows.length > 0) {
                await db.query<QueryWriteResult>(`UPDATE mesas SET estado = '${MESA_STATES.IN_PROGRESS}' WHERE id = ? AND estado IN ('${MESA_STATES.OCCUPIED}', '${MESA_STATES.WAITING_PAYMENT}', '${MESA_STATES.SERVED}')`, [pedRows[0].mesa_id]);
            }
        }

        // Items que aún no están listos para el mesero (pendiente o en preparación)
        const pendientesPreparacion = await db.query<CountRow[]>(
            `SELECT COUNT(*) AS total FROM detalle_pedido WHERE pedido_id = ? AND estado_item IN ('${ITEM_STATES.PENDING}', '${ITEM_STATES.IN_PREPARATION}', '${ITEM_STATES.SERVED}')`,
            [pedidoId]
        );

        // Items que ya fueron entregados a la mesa
        const noEntregados = await db.query<CountRow[]>(
            `SELECT COUNT(*) AS total FROM detalle_pedido WHERE pedido_id = ? AND estado_item NOT IN ('${ITEM_STATES.DELIVERED}')`,
            [pedidoId]
        );

        if (noEntregados[0].total === 0) {
            // Todos los platillos fueron entregados a la mesa -> esperando pago
            await db.query<QueryWriteResult>(`UPDATE pedidos SET estado = '${PEDIDO_STATES.SERVED}' WHERE id = ?`, [pedidoId]);
            const pedRows = await db.query<MesaIdRow[]>('SELECT mesa_id FROM pedidos WHERE id = ?', [pedidoId]);
            if (pedRows.length > 0) {
                await db.query<QueryWriteResult>(`UPDATE mesas SET estado = '${MESA_STATES.WAITING_PAYMENT}' WHERE id = ?`, [pedRows[0].mesa_id]);
            }
        } else if (pendientesPreparacion[0].total === 0) {
            // Todos los platillos están listos en barra esperando al mesero
            await db.query<QueryWriteResult>(`UPDATE pedidos SET estado = '${PEDIDO_STATES.READY}' WHERE id = ? AND estado != '${PEDIDO_STATES.SERVED}'`, [pedidoId]);
        }

        return true;
    }

    async marcarEntregado(pedidoId: number, itemId: number): Promise<boolean> {
        // Permite la transición listo / en_entrega → entregado
        const result = await db.query<QueryWriteResult>(
            `UPDATE detalle_pedido SET estado_item = '${ITEM_STATES.DELIVERED}' WHERE id = ? AND pedido_id = ? AND estado_item IN ('${ITEM_STATES.READY}', '${ITEM_STATES.IN_DELIVERY}')`,
            [itemId, pedidoId]
        );

        if (result.affectedRows === 0) return false;

        // Si todos los ítems están entregados, marcar pedido/mesa como esperando_pago
        const noEntregados = await db.query<CountRow[]>(
            `SELECT COUNT(*) AS total FROM detalle_pedido WHERE pedido_id = ? AND estado_item NOT IN ('${ITEM_STATES.DELIVERED}')`,
            [pedidoId]
        );

        if (noEntregados[0].total === 0) {
            await db.query<QueryWriteResult>(`UPDATE pedidos SET estado = '${PEDIDO_STATES.SERVED}' WHERE id = ?`, [pedidoId]);
            const pedRows = await db.query<MesaIdRow[]>('SELECT mesa_id FROM pedidos WHERE id = ?', [pedidoId]);
            if (pedRows.length > 0) {
                await db.query<QueryWriteResult>(`UPDATE mesas SET estado = '${MESA_STATES.WAITING_PAYMENT}' WHERE id = ?`, [pedRows[0].mesa_id]);
            }
        }

        return true;
    }

    async eliminarItem(pedidoId: number, itemId: number): Promise<{ success: boolean; pedidoCancelado: boolean; mesa_id: number; liberarMesa: boolean }> {
        const itemRows = await db.query<DetallePedidoEntity[]>('SELECT * FROM detalle_pedido WHERE id = ? AND pedido_id = ?', [itemId, pedidoId]);
        if (itemRows.length === 0) {
            throw new NotFoundError(PEDIDO_MESSAGES.ITEM_NOT_EXISTS_IN_PEDIDO(itemId, pedidoId));
        }

        const item = itemRows[0];
        if (item.estado_item !== ITEM_STATES.PENDING) {
            throw new BadRequestError(PEDIDO_MESSAGES.CANNOT_DELETE_ITEM_NO_NAME(item.estado_item));
        }

        const pedRows = await db.query<PedidoSimpleRow[]>('SELECT * FROM pedidos WHERE id = ?', [pedidoId]);
        if (pedRows.length === 0) {
            throw new NotFoundError(PEDIDO_MESSAGES.NOT_FOUND_SIMPLE(pedidoId));
        }
        const pedido = pedRows[0];

        // Eliminar el ítem de detalle_pedido
        await db.query<QueryWriteResult>('DELETE FROM detalle_pedido WHERE id = ?', [itemId]);

        // Verificar cuántos ítems quedan en este pedido
        const restantes = await db.query<CountRow[]>(
            'SELECT COUNT(*) AS total FROM detalle_pedido WHERE pedido_id = ?',
            [pedidoId]
        );
        const quedanItems = Number(restantes[0]?.total || 0) > 0;
        let pedidoCancelado = false;

        if (!quedanItems) {
            await db.query<QueryWriteResult>(`UPDATE pedidos SET estado = '${PEDIDO_STATES.CANCELLED}' WHERE id = ?`, [pedidoId]);
            pedidoCancelado = true;
        }

        // Recalcular cuentas abiertas de la mesa
        await this.sincronizarCuentasAbiertas(pedido.mesa_id, { eliminarVacias: true, actualizarIds: true });

        // Verificar si quedan otros pedidos activos en la mesa
        const otrosPedidos = await db.query<IdRow[]>(
            `SELECT id FROM pedidos WHERE mesa_id = ? AND estado != '${PEDIDO_STATES.CANCELLED}'`,
            [pedido.mesa_id]
        );

        const liberarMesa = otrosPedidos.length === 0;
        if (liberarMesa) {
            await db.query<QueryWriteResult>(`UPDATE mesas SET estado = '${MESA_STATES.AVAILABLE}' WHERE id = ?`, [pedido.mesa_id]);
        }

        return { success: true, pedidoCancelado, mesa_id: pedido.mesa_id, liberarMesa };
    }

    async cambiarItem(
        pedidoId: number,
        itemId: number,
        nuevoProductoId: number,
        cantidad?: number,
        observaciones?: string | null
    ): Promise<{ success: boolean; mesa_id: number; item: DetallePedidoEntity; itemAnteriorNombre: string }> {
        const itemRows = await db.query<PedidoItemRow[]>(
            `SELECT dp.*, pr.nombre AS producto_nombre
             FROM detalle_pedido dp
             JOIN productos pr ON dp.producto_id = pr.id
             WHERE dp.id = ? AND dp.pedido_id = ?`,
            [itemId, pedidoId]
        );
        if (itemRows.length === 0) {
            throw new NotFoundError(PEDIDO_MESSAGES.ITEM_NOT_IN_PEDIDO(itemId, pedidoId));
        }

        const item = itemRows[0];
        if (item.estado_item !== ITEM_STATES.PENDING) {
            throw new BadRequestError(PEDIDO_MESSAGES.CANNOT_CHANGE_ITEM_NO_NAME(item.estado_item));
        }

        const prodRows = await db.query<ProductoCambioRow[]>('SELECT * FROM productos WHERE id = ?', [nuevoProductoId]);
        if (prodRows.length === 0) {
            throw new NotFoundError(PRODUCTO_MESSAGES.PRODUCT_NOT_FOUND_BY_ID(nuevoProductoId));
        }
        const nuevoProd = prodRows[0];
        if (!nuevoProd.disponible) {
            throw new BadRequestError(PRODUCTO_MESSAGES.PLATILLO_NOT_AVAILABLE(nuevoProd.nombre));
        }

        const pedRows = await db.query<PedidoSimpleRow[]>('SELECT * FROM pedidos WHERE id = ?', [pedidoId]);
        if (pedRows.length === 0) {
            throw new NotFoundError(PEDIDO_MESSAGES.NOT_FOUND_SIMPLE(pedidoId));
        }
        const pedido = pedRows[0];

        const nuevaCantidad = (cantidad && cantidad > 0) ? cantidad : item.cantidad;
        const nuevoPrecio = Number(nuevoProd.precio);
        const nuevasObservaciones = observaciones !== undefined ? observaciones : item.observaciones;

        await db.query<QueryWriteResult>(
            `UPDATE detalle_pedido
             SET producto_id = ?, precio_unitario = ?, cantidad = ?, observaciones = ?
             WHERE id = ? AND pedido_id = ?`,
            [nuevoProductoId, nuevoPrecio, nuevaCantidad, nuevasObservaciones, itemId, pedidoId]
        );

        // Recalcular cuentas abiertas de la mesa
        await this.sincronizarCuentasAbiertas(pedido.mesa_id, { eliminarVacias: false, actualizarIds: false });

        return {
            success: true,
            mesa_id: pedido.mesa_id,
            itemAnteriorNombre: item.producto_nombre,
            item: {
                id: itemId,
                pedido_id: pedidoId,
                producto_id: nuevoProductoId,
                producto_nombre: nuevoProd.nombre,
                codigo: nuevoProd.codigo,
                area: nuevoProd.area,
                cantidad: nuevaCantidad,
                precio_unitario: nuevoPrecio,
                observaciones: nuevasObservaciones,
                estado_item: item.estado_item,
            }
        };
    }

    async cancelar(id: number): Promise<{ success: boolean; mesa_id: number; liberarMesa: boolean }> {
        const pedidoRows = await db.query<PedidoSimpleRow[]>('SELECT * FROM pedidos WHERE id = ?', [id]);
        if (pedidoRows.length === 0) {
            throw new NotFoundError(PEDIDO_MESSAGES.NOT_FOUND_SIMPLE(id));
        }

        const pedido = pedidoRows[0];
        if (pedido.estado === PEDIDO_STATES.CANCELLED) {
            throw new BadRequestError(PEDIDO_MESSAGES.ALREADY_CANCELLED);
        }

        // Verificar si la cuenta asociada ya fue pagada
        const cuentasPagadas = await db.query<IdRow[]>(
            `SELECT id FROM cuentas WHERE (pedido_id = ? OR CONCAT(',', COALESCE(pedido_ids, ''), ',') LIKE CONCAT('%,', ?, ',%')) AND estado = '${CUENTA_STATES.PAID}'`,
            [id, id.toString()]
        );
        if (cuentasPagadas.length > 0) {
            throw new BadRequestError(PEDIDO_MESSAGES.CANNOT_CANCEL_PAID);
        }

        await db.query<QueryWriteResult>(`UPDATE pedidos SET estado = '${PEDIDO_STATES.CANCELLED}' WHERE id = ?`, [id]);

        // Limpiar o actualizar cuentas abiertas de esta mesa
        const cuentasAbiertas = await db.query<CuentaAbiertaRow[]>(
            `SELECT * FROM cuentas WHERE mesa_id = ? AND estado != '${CUENTA_STATES.PAID}'`,
            [pedido.mesa_id]
        );

        for (const c of cuentasAbiertas) {
            await this.recalcularOCerrarCuenta(c, id);
        }

        const otrosPedidos = await db.query<IdRow[]>(
            `SELECT id FROM pedidos WHERE mesa_id = ? AND estado != '${PEDIDO_STATES.CANCELLED}' AND id != ?`,
            [pedido.mesa_id, id]
        );

        const liberarMesa = otrosPedidos.length === 0;
        if (liberarMesa) {
            await db.query<QueryWriteResult>(`UPDATE mesas SET estado = '${MESA_STATES.AVAILABLE}' WHERE id = ?`, [pedido.mesa_id]);
        }

        return { success: true, mesa_id: pedido.mesa_id, liberarMesa };
    }

    /**
     * Recalcula las cuentas abiertas de una mesa tras cambios en sus pedidos.
     * - `eliminarVacias`: borra la cuenta si queda sin pedidos activos.
     * - `actualizarIds`: además reescribe `pedido_ids` con los pedidos vigentes.
     */
    private async sincronizarCuentasAbiertas(
        mesaId: number,
        opciones: { eliminarVacias: boolean; actualizarIds: boolean }
    ): Promise<void> {
        const cuentasAbiertas = await db.query<CuentaAbiertaRow[]>(
            `SELECT * FROM cuentas WHERE mesa_id = ? AND estado != '${CUENTA_STATES.PAID}'`,
            [mesaId]
        );

        for (const c of cuentasAbiertas) {
            const rawIds = this.parsePedidoIds(c);

            if (rawIds.length === 0) {
                if (opciones.eliminarVacias) await this.eliminarCuenta(c.id);
                continue;
            }

            const validIds = await this.idsPedidosActivos(rawIds);

            if (validIds.length === 0) {
                if (opciones.eliminarVacias) await this.eliminarCuenta(c.id);
                continue;
            }

            await this.actualizarTotalesCuenta(c, validIds, opciones.actualizarIds);
        }
    }

    /** Extrae los IDs de pedido referenciados por la cuenta (CSV o pedido_id único). */
    private parsePedidoIds(cuenta: CuentaAbiertaRow): string[] {
        if (cuenta.pedido_ids) {
            return cuenta.pedido_ids
                .split(',')
                .map((x: string) => x.trim())
                .filter(Boolean);
        }
        return cuenta.pedido_id ? [cuenta.pedido_id.toString()] : [];
    }

    /** Filtra los IDs de pedido que siguen activos (no cancelados). */
    private async idsPedidosActivos(rawIds: string[]): Promise<number[]> {
        const activePedidos = await db.query<IdRow[]>(
            `SELECT id FROM pedidos WHERE id IN (?) AND estado != '${PEDIDO_STATES.CANCELLED}'`,
            [rawIds.map(Number)]
        );
        return activePedidos.map(p => p.id);
    }

    /** Recalcula subtotal/total de la cuenta (y opcionalmente su lista de pedidos). */
    private async actualizarTotalesCuenta(cuenta: CuentaAbiertaRow, validIds: number[], actualizarIds: boolean): Promise<void> {
        const itemSums = await db.query<SubtotalRow[]>(
            'SELECT SUM(cantidad * precio_unitario) AS subtotal FROM detalle_pedido WHERE pedido_id IN (?)',
            [validIds]
        );
        const newSubtotal = Number(itemSums[0]?.subtotal || 0);
        const newTotal = Math.max(0, newSubtotal - Number(cuenta.descuento || 0));

        if (actualizarIds) {
            await db.query<QueryWriteResult>(
                "UPDATE cuentas SET pedido_ids = ?, subtotal = ?, total = ? WHERE id = ?",
                [validIds.join(','), newSubtotal, newTotal, cuenta.id]
            );
        } else {
            await db.query<QueryWriteResult>(
                "UPDATE cuentas SET subtotal = ?, total = ? WHERE id = ?",
                [newSubtotal, newTotal, cuenta.id]
            );
        }
    }

    private async eliminarCuenta(cuentaId: number): Promise<void> {
        await db.query<QueryWriteResult>("DELETE FROM cuentas WHERE id = ?", [cuentaId]);
    }

    /**
     * Tras cancelar un pedido: quita el pedido de la cuenta abierta.
     * Si la cuenta queda sin pedidos se elimina; si conserva otros, recalcula subtotal/total.
     */
    private async recalcularOCerrarCuenta(cuenta: CuentaAbiertaRow, pedidoCanceladoId: number): Promise<void> {
        if (cuenta.pedido_ids) {
            const ids = cuenta.pedido_ids
                .split(',')
                .map((x: string) => x.trim())
                .filter((x: string) => x !== pedidoCanceladoId.toString());

            if (ids.length === 0) {
                await db.query<QueryWriteResult>("DELETE FROM cuentas WHERE id = ?", [cuenta.id]);
                return;
            }

            const items = await db.query<SubtotalRow[]>(
                "SELECT SUM(cantidad * precio_unitario) AS subtotal FROM detalle_pedido WHERE pedido_id IN (?)",
                [ids.map(Number)]
            );
            const newSubtotal = Number(items[0]?.subtotal || 0);
            const newTotal = Math.max(0, newSubtotal - Number(cuenta.descuento || 0));
            await db.query<QueryWriteResult>(
                "UPDATE cuentas SET pedido_ids = ?, subtotal = ?, total = ? WHERE id = ?",
                [ids.join(','), newSubtotal, newTotal, cuenta.id]
            );
            return;
        }

        if (cuenta.pedido_id === pedidoCanceladoId) {
            await db.query<QueryWriteResult>("DELETE FROM cuentas WHERE id = ?", [cuenta.id]);
        }
    }
}
