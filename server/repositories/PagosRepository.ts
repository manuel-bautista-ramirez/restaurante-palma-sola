import db, { type DbConnection, type QueryWriteResult } from '@/config/db';
import {
    IPagosRepository,
    CuentaEntity,
    PagoEntity,
    PagoListItemEntity
} from './interfaces/IPagosRepository';
import { ItemPagoDTO } from '@/schemas/pagos.schema';
import { CUENTA_STATES, MESA_STATES, PEDIDO_STATES, PAYMENT_METHODS, INVENTARIO_TIPOS, INVENTARIO_MOTIVOS, PAGO_MESSAGES } from '@/constants/index';
import { NotFoundError, ConflictError } from '@/core/errors/AppError';

interface ItemVentaRow {
    producto_id: number;
    cantidad: number;
}

interface InventarioIdRow {
    id: number;
}

export class PagosRepository implements IPagosRepository {
    async findAll(): Promise<PagoListItemEntity[]> {
        return db.query<PagoListItemEntity[]>(`
            SELECT p.*, c.total AS cuenta_total, m.numero AS mesa_numero, m.zona AS mesa_zona, u.nombre AS cajero_nombre
            FROM pagos p
            JOIN cuentas c ON p.cuenta_id = c.id
            JOIN mesas m ON c.mesa_id = m.id
            JOIN usuarios u ON p.cajero_id = u.id
            ORDER BY p.fecha_pago DESC
        `);
    }

    async findCuentaById(id: number): Promise<CuentaEntity | null> {
        const rows = await db.query<CuentaEntity[]>('SELECT * FROM cuentas WHERE id = ?', [id]);
        return rows.length > 0 ? rows[0] : null;
    }

    async findCuentasByMesaId(mesa_id: number): Promise<CuentaEntity[]> {
        return db.query<CuentaEntity[]>(`SELECT * FROM cuentas WHERE mesa_id = ? AND estado != '${CUENTA_STATES.PAID}'`, [mesa_id]);
    }

    async findPagosByMesaId(mesa_id: number): Promise<PagoEntity[]> {
        return db.query<PagoEntity[]>(`
            SELECT p.*
            FROM pagos p
            JOIN cuentas c ON p.cuenta_id = c.id
            WHERE c.mesa_id = ?
            ORDER BY p.fecha_pago DESC
        `, [mesa_id]);
    }

    async procesarPagoPendiente(
        cuenta: CuentaEntity,
        mesero_id: number,
        pagos: ItemPagoDTO[]
    ): Promise<PagoEntity[]> {
        const conn = await db.getConnection();

        try {
            await conn.beginTransaction();

            const pagosRegistrados = await this.registrarPagos(conn, cuenta.id, mesero_id, pagos);

            // Actualizar cuenta a pendiente de confirmación
            await conn.query<QueryWriteResult>(
                `UPDATE cuentas SET estado = '${CUENTA_STATES.PENDING_CONFIRMATION}' WHERE id = ?`,
                [cuenta.id]
            );

            // Actualizar mesa a esperando pago
            await conn.query<QueryWriteResult>(`UPDATE mesas SET estado = '${MESA_STATES.WAITING_PAYMENT}' WHERE id = ?`, [cuenta.mesa_id]);

            await conn.commit();
            return pagosRegistrados;
        } catch (err) {
            await conn.rollback();
            throw err;
        } finally {
            conn.release();
        }
    }

    async confirmarPago(cuenta_id: number, cajero_id: number): Promise<CuentaEntity> {
        const conn = await db.getConnection();

        try {
            await conn.beginTransaction();

            // Obtener la cuenta (sin FOR UPDATE para compatibilidad con SQLite)
            const cuentaRows = await conn.query<CuentaEntity[]>(
                'SELECT * FROM cuentas WHERE id = ?',
                [cuenta_id]
            );

            if (cuentaRows.length === 0) {
                throw new NotFoundError(PAGO_MESSAGES.CUENTA_NOT_FOUND_SIMPLE);
            }

            const cuenta = cuentaRows[0];

            if (cuenta.estado !== CUENTA_STATES.PENDING_CONFIRMATION) {
                throw new ConflictError(PAGO_MESSAGES.NOT_PENDING_CONFIRMATION_SIMPLE);
            }

            // Actualizar cuenta a pagada
            await conn.query<QueryWriteResult>(
                `UPDATE cuentas SET estado = '${CUENTA_STATES.PAID}', fecha_cierre = CURRENT_TIMESTAMP, cajero_id = ? WHERE id = ?`,
                [cajero_id, cuenta_id]
            );

            // Actualizar todos los pedidos de la mesa a servido y liberar la mesa
            await this.liquidarMesa(conn, cuenta.mesa_id);

            // Descontar inventario de todos los pedidos de la mesa
            await this.descontarInventarioMesa(conn, cuenta);

            await conn.commit();

            // Retornar la cuenta actualizada
            const updatedRows = await conn.query<CuentaEntity[]>(
                'SELECT * FROM cuentas WHERE id = ?',
                [cuenta_id]
            );
            return updatedRows[0];
        } catch (err) {
            await conn.rollback();
            throw err;
        } finally {
            conn.release();
        }
    }

    async procesarPagoTransaccional(
        cuenta: CuentaEntity,
        cajero_id: number,
        pagos: ItemPagoDTO[]
    ): Promise<PagoEntity[]> {
        const conn = await db.getConnection();

        try {
            await conn.beginTransaction();

            const pagosRegistrados = await this.registrarPagos(conn, cuenta.id, cajero_id, pagos);

            // Actualizar todas las cuentas de la mesa a pagada y liberar la mesa
            await conn.query<QueryWriteResult>(`UPDATE cuentas SET estado = '${CUENTA_STATES.PAID}', fecha_cierre = CURRENT_TIMESTAMP WHERE mesa_id = ?`, [cuenta.mesa_id]);
            await this.liquidarMesa(conn, cuenta.mesa_id);

            // Descontar inventario de todos los pedidos de la mesa
            await this.descontarInventarioMesa(conn, cuenta);

            await conn.commit();
            return pagosRegistrados;
        } catch (err) {
            await conn.rollback();
            throw err;
        } finally {
            conn.release();
        }
    }

    // ---------------------------------------------------------------
    // Helpers privados (responsabilidades extraídas)
    // ---------------------------------------------------------------

    /** Inserta cada pago y devuelve las entidades registradas. */
    private async registrarPagos(
        conn: DbConnection,
        cuentaId: number,
        usuarioId: number,
        pagos: ItemPagoDTO[]
    ): Promise<PagoEntity[]> {
        const registradas: PagoEntity[] = [];

        for (const pago of pagos) {
            const monto = Number(pago.monto);
            const esEfectivo = pago.metodo_pago === PAYMENT_METHODS.CASH;
            const efectivoRecibido = esEfectivo
                ? (pago.efectivo_recibido !== undefined ? Number(pago.efectivo_recibido) : monto)
                : 0;
            const cambio = esEfectivo ? Math.max(0, efectivoRecibido - monto) : 0;

            const result = await conn.query<QueryWriteResult>(
                `INSERT INTO pagos (cuenta_id, cajero_id, metodo_pago, monto, efectivo_recibido, cambio, referencia)
                 VALUES (?, ?, ?, ?, ?, ?, ?)`,
                [cuentaId, usuarioId, pago.metodo_pago, monto, efectivoRecibido, cambio, pago.referencia || null]
            );

            registradas.push({
                id: result.insertId,
                cuenta_id: cuentaId,
                cajero_id: usuarioId,
                metodo_pago: pago.metodo_pago,
                monto,
                efectivo_recibido: efectivoRecibido,
                cambio,
                referencia: pago.referencia || null,
                fecha_pago: new Date()
            });
        }

        return registradas;
    }

    /** Marca los pedidos de la mesa como servidos y libera la mesa. */
    private async liquidarMesa(conn: DbConnection, mesaId: number): Promise<void> {
        await conn.query<QueryWriteResult>(`UPDATE pedidos SET estado = '${PEDIDO_STATES.SERVED}' WHERE mesa_id = ?`, [mesaId]);
        await conn.query<QueryWriteResult>(`UPDATE mesas SET estado = '${MESA_STATES.AVAILABLE}' WHERE id = ?`, [mesaId]);
    }

    /** Descuenta del inventario cada producto vendido en la mesa y registra el movimiento. */
    private async descontarInventarioMesa(conn: DbConnection, cuenta: CuentaEntity): Promise<void> {
        const items = await conn.query<ItemVentaRow[]>(
            'SELECT dp.producto_id, dp.cantidad FROM detalle_pedido dp JOIN pedidos p ON dp.pedido_id = p.id WHERE p.mesa_id = ?',
            [cuenta.mesa_id]
        );

        for (const item of items) {
            await conn.query<QueryWriteResult>(
                'UPDATE inventario SET existencia_actual = GREATEST(0, existencia_actual - ?) WHERE producto_id = ?',
                [item.cantidad, item.producto_id]
            );

            const invRows = await conn.query<InventarioIdRow[]>(
                'SELECT id FROM inventario WHERE producto_id = ?',
                [item.producto_id]
            );

            if (invRows.length > 0) {
                await conn.query<QueryWriteResult>(
                    `INSERT INTO movimientos_inventario (inventario_id, tipo_movimiento, cantidad, motivo)
                     VALUES (?, '${INVENTARIO_TIPOS.SALE_EXIT}', ?, ?)`,
                    [invRows[0].id, item.cantidad, INVENTARIO_MOTIVOS.VENTA_LIQUIDADA(cuenta.id)]
                );
            }
        }
    }
}
