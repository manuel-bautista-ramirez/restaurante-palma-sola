import db, { type QueryWriteResult } from '../config/db.js';
import type {
    ICuentaRepository,
    CuentaEntity,
    PrecuentaInput,
    PrecuentaResult
} from './interfaces/ICuentaRepository.js';
import type { DetallePedidoEntity } from './interfaces/IPedidosRepository.js';
import { CUENTA_STATES, MESA_STATES, PEDIDO_STATES, ITEM_STATES } from '../constants/index.js';

interface PedidoActivoRow {
    pedido_id: number;
    mesa_id: number;
    mesero_id: number;
}

interface CuentaExistenteRow {
    id: number;
    estado?: string;
    descuento?: number;
    pedido_ids?: string | null;
    pedido_id?: number | null;
    mesero_id?: number | null;
}

/** Fila del listado de cuentas activas (JOIN cuentas + mesas + pedidos + usuarios). */
interface CuentaListRow {
    mesa_id: number;
    mesa_numero?: number;
    mesa_zona?: string | null;
    cuenta_id: number;
    subtotal?: number;
    descuento?: number;
    total?: number;
    estado?: string;
    pedido_ids: string;
    mesero_id?: number | null;
    mesero_nombre?: string | null;
    cajero_nombre?: string | null;
}

interface SubtotalRow {
    subtotal: number | null;
}

/**
 * Repositorio portable de cuentas.
 * SQL compatible con ambos motores: `?`, IN (?) con arrays (expandido
 * por los adapters) y CONCAT (nativa en MySQL, registrada en SqliteAdapter).
 */
export class CuentasRepository implements ICuentaRepository {
    async findAll(): Promise<CuentaEntity[]> {
        await this.sincronizarCuentasActivas();

        // Obtener cuentas activas (una por mesa)
        const rows = await db.query<CuentaListRow[]>(`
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
            WHERE c.estado != '${CUENTA_STATES.PAID}'
              AND (
                  c.estado = '${CUENTA_STATES.PENDING_CONFIRMATION}'
                  OR EXISTS (
                      SELECT 1
                      FROM detalle_pedido dp
                      WHERE (CONCAT(',', c.pedido_ids, ',') LIKE CONCAT('%,', dp.pedido_id, ',%') OR c.pedido_id = dp.pedido_id)
                        AND dp.estado_item = '${ITEM_STATES.DELIVERED}'
                  )
              )
            ORDER BY c.mesa_id ASC
        `);

        if (rows.length === 0) return [];

        await this.adjuntarItems(rows);
        return rows as unknown as CuentaEntity[];
    }

    /**
     * Sincroniza las cuentas abiertas con los pedidos activos:
     * crea la cuenta si la mesa no tiene una, o consolida pedidos
     * nuevos en la cuenta existente de la mesa.
     */
    private async sincronizarCuentasActivas(): Promise<void> {
        try {
            const pedidosActivos = await db.query<PedidoActivoRow[]>(`
                SELECT p.id AS pedido_id, p.mesa_id, p.mesero_id
                FROM pedidos p
                JOIN mesas m ON p.mesa_id = m.id
                WHERE p.estado != '${PEDIDO_STATES.CANCELLED}' AND m.estado != '${MESA_STATES.AVAILABLE}'
                ORDER BY p.fecha_creacion ASC, p.id ASC
            `);

            for (const ped of (pedidosActivos || [])) {
                await this.sincronizarPedidoActivo(ped);
            }

            await this.repararMeserosNulos();
        } catch (syncErr: unknown) {
            console.error('Error sincronizando cuentas activas:', syncErr instanceof Error ? syncErr.message : syncErr);
        }
    }

    /** Sincroniza un pedido activo individual contra las cuentas de su mesa. */
    private async sincronizarPedidoActivo(ped: PedidoActivoRow): Promise<void> {
        // Si el pedido ya está en una cuenta pagada, no hacer nada
        const pedidoEnCuenta = await db.query<CuentaExistenteRow[]>(
            "SELECT id, estado, pedido_ids FROM cuentas WHERE pedido_ids LIKE ?",
            [`%${ped.pedido_id}%`]
        );
        if (pedidoEnCuenta.length > 0 && pedidoEnCuenta[0].estado === CUENTA_STATES.PAID) {
            return;
        }

        const existente = await db.query<CuentaExistenteRow[]>(
            `SELECT id, estado, descuento, pedido_ids, mesero_id FROM cuentas WHERE mesa_id = ? AND estado != '${CUENTA_STATES.PAID}'`,
            [ped.mesa_id]
        );

        if (existente.length === 0) {
            // Crear nueva cuenta para la mesa con el pedido_id en pedido_ids y mesero_id
            const subtotal = await this.subtotalPedido(ped.pedido_id);
            await db.query<QueryWriteResult>(
                `INSERT INTO cuentas (mesa_id, pedido_id, subtotal, descuento, total, estado, pedido_ids, mesero_id) VALUES (?, ?, ?, 0, ?, '${CUENTA_STATES.OPEN}', ?, ?)`,
                [ped.mesa_id, ped.pedido_id, subtotal, subtotal, ped.pedido_id.toString(), ped.mesero_id]
            );
            return;
        }

        await this.actualizarCuentaExistente(existente, ped);
    }

    /** Agrega el pedido a la cuenta abierta de la mesa, fusiona duplicadas y recalcula totales. */
    private async actualizarCuentaExistente(existente: CuentaExistenteRow[], ped: PedidoActivoRow): Promise<void> {
        const cuenta = existente[0];
        const pedidoIds = this.parsePedidoIds(cuenta.pedido_ids);
        if (!pedidoIds.includes(ped.pedido_id)) {
            pedidoIds.push(ped.pedido_id);
        }

        if (existente.length > 1) {
            await this.fusionarCuentasSecundarias(existente, pedidoIds);
        }

        // Recalcular total sumando todos los pedidos de la mesa
        const newSubtotal = await this.subtotalPedidos(pedidoIds);
        const desc = Number(cuenta.descuento || 0);
        const total = Math.max(0, newSubtotal - desc);
        const meseroIdFinal = cuenta.mesero_id || ped.mesero_id;

        await db.query<QueryWriteResult>(
            'UPDATE cuentas SET subtotal = ?, total = ?, pedido_ids = ?, mesero_id = ? WHERE id = ?',
            [newSubtotal, total, pedidoIds.join(','), meseroIdFinal, cuenta.id]
        );
    }

    /** Fusiona los pedido_ids de cuentas secundarias abiertas y las elimina. */
    private async fusionarCuentasSecundarias(existente: CuentaExistenteRow[], pedidoIds: number[]): Promise<void> {
        for (const extra of existente.slice(1)) {
            for (const p of this.parsePedidoIds(extra.pedido_ids, extra.pedido_id)) {
                if (!pedidoIds.includes(p)) pedidoIds.push(p);
            }
        }
        const extraIds = existente.slice(1).map((e) => e.id);
        await db.query<QueryWriteResult>('DELETE FROM cuentas WHERE id IN (?)', [extraIds]);
    }

    /** Parsea el campo CSV pedido_ids; si viene vacío usa pedido_id como fallback. */
    private parsePedidoIds(raw?: string | null, fallbackId?: number | null): number[] {
        if (raw) return raw.split(',').map(Number);
        return fallbackId ? [fallbackId] : [];
    }

    private async subtotalPedido(pedidoId: number): Promise<number> {
        const rows = await db.query<SubtotalRow[]>(
            'SELECT SUM(cantidad * precio_unitario) AS subtotal FROM detalle_pedido WHERE pedido_id = ?',
            [pedidoId]
        );
        return Number(rows[0]?.subtotal || 0);
    }

    private async subtotalPedidos(pedidoIds: number[]): Promise<number> {
        const rows = await db.query<SubtotalRow[]>(
            'SELECT SUM(cantidad * precio_unitario) AS subtotal FROM detalle_pedido WHERE pedido_id IN (?)',
            [pedidoIds]
        );
        return Number(rows[0]?.subtotal || 0);
    }

    /** Recupera el mesero desde el pedido en cuentas abiertas que quedaron sin mesero_id. */
    private async repararMeserosNulos(): Promise<void> {
        try {
            await db.query(`
                UPDATE cuentas
                SET mesero_id = (
                    SELECT p.mesero_id
                    FROM pedidos p
                    WHERE p.id = cuentas.pedido_id OR CONCAT(',', COALESCE(cuentas.pedido_ids, ''), ',') LIKE CONCAT('%,', p.id, ',%')
                    LIMIT 1
                )
                WHERE mesero_id IS NULL AND estado != '${CUENTA_STATES.PAID}'
            `);
        } catch (fillErr: unknown) {
            console.error('Error al actualizar mesero_id en cuentas:', fillErr instanceof Error ? fillErr.message : fillErr);
        }
    }

    /** Adjunta los items de todos los pedidos de cada cuenta consolidada. */
    private async adjuntarItems(rows: Array<CuentaListRow & { items?: DetallePedidoEntity[] }>): Promise<void> {
        try {
            const pedidoIdsArray = rows.flatMap(r => r.pedido_ids.split(',').map(Number));
            if (pedidoIdsArray.length === 0) return;

            const allItems = await db.query<DetallePedidoEntity[]>(`
                SELECT dp.*, pr.nombre AS producto_nombre, pr.codigo
                FROM detalle_pedido dp
                JOIN productos pr ON dp.producto_id = pr.id
                WHERE dp.pedido_id IN (?)
                ORDER BY dp.id ASC
            `, [pedidoIdsArray]);

            const itemsByPedido = new Map<number, DetallePedidoEntity[]>();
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
        } catch (itemErr: unknown) {
            console.error('Error cargando items de cuentas:', itemErr instanceof Error ? itemErr.message : itemErr);
        }
    }

    async findById(id: number): Promise<CuentaEntity | null> {
        const rows = await db.query<CuentaEntity[]>(`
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

        const items = await db.query<DetallePedidoEntity[]>(`
            SELECT dp.*, pr.nombre AS producto_nombre, pr.codigo
            FROM detalle_pedido dp
            JOIN productos pr ON dp.producto_id = pr.id
            WHERE dp.pedido_id = ?
        `, [cuenta.pedido_id]);

        cuenta.items = items;
        return cuenta;
    }

    async findMesaIdsConCuentaAbierta(): Promise<number[]> {
        const rows = await db.query<{ mesa_id: number }[]>(`
            SELECT DISTINCT mesa_id
            FROM cuentas
            WHERE estado != '${CUENTA_STATES.PAID}'
        `);
        return rows.map((r) => r.mesa_id);
    }

    async findByMesaId(mesaId: number): Promise<CuentaEntity | null> {
        const rows = await db.query<CuentaEntity[]>(`
            SELECT c.*, m.numero AS mesa_numero, m.zona AS mesa_zona,
                   COALESCE(c.mesero_id, p.mesero_id) AS mesero_id,
                   COALESCE(u.nombre, up.nombre) AS mesero_nombre
            FROM cuentas c
            JOIN mesas m ON c.mesa_id = m.id
            LEFT JOIN pedidos p ON c.pedido_id = p.id
            LEFT JOIN usuarios u ON c.mesero_id = u.id
            LEFT JOIN usuarios up ON p.mesero_id = up.id
            WHERE c.mesa_id = ? AND c.estado != '${CUENTA_STATES.PAID}'
            ORDER BY c.id DESC
            LIMIT 1
        `, [mesaId]);

        if (rows.length === 0) return null;
        const cuenta = rows[0];

        const items = await db.query<DetallePedidoEntity[]>(`
            SELECT dp.*, pr.nombre AS producto_nombre, pr.codigo
            FROM detalle_pedido dp
            JOIN productos pr ON dp.producto_id = pr.id
            WHERE dp.pedido_id = ?
        `, [cuenta.pedido_id]);

        cuenta.items = items;
        return cuenta;
    }

    async generarPrecuenta(input: PrecuentaInput): Promise<PrecuentaResult> {
        const { mesa_id, pedido_id, descuento = 0 } = input;
        const conn = await db.getConnection();
        try {
            await conn.beginTransaction();

            const items = await conn.query<{ cantidad: number; precio_unitario: number }[]>(
                'SELECT cantidad, precio_unitario FROM detalle_pedido WHERE pedido_id = ?',
                [pedido_id]
            );

            const subtotal = items.reduce((sum, i) => sum + (i.cantidad * i.precio_unitario), 0);
            const total = Math.max(0, subtotal - descuento);

            const existing = await conn.query<{ id: number }[]>(
                'SELECT id FROM cuentas WHERE pedido_id = ?',
                [pedido_id]
            );

            let cuentaId;
            if (existing.length > 0) {
                cuentaId = existing[0].id;
                await conn.query<QueryWriteResult>(
                    `UPDATE cuentas SET subtotal = ?, descuento = ?, total = ?, estado = '${CUENTA_STATES.PRE_BILL}' WHERE id = ?`,
                    [subtotal, descuento, total, cuentaId]
                );
            } else {
                const result = await conn.query<QueryWriteResult>(
                    `INSERT INTO cuentas (mesa_id, pedido_id, subtotal, descuento, total, estado) VALUES (?, ?, ?, ?, ?, '${CUENTA_STATES.PRE_BILL}')`,
                    [mesa_id, pedido_id, subtotal, descuento, total]
                );
                cuentaId = result.insertId;
            }

            await conn.query<QueryWriteResult>(`UPDATE mesas SET estado = '${MESA_STATES.WAITING_PAYMENT}' WHERE id = ?`, [mesa_id]);
            await conn.commit();

            return { id: cuentaId, mesa_id, pedido_id, subtotal, descuento, total };
        } catch (err) {
            await conn.rollback();
            throw err;
        } finally {
            conn.release();
        }
    }
}
