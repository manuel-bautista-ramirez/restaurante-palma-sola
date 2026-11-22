import db from '@/config/db';
import {
    IPagosRepository,
    CuentaEntity,
    PagoEntity,
    PagoListItemEntity
} from './interfaces/IPagosRepository';
import { ItemPagoDTO } from '@/schemas/pagos.schema';
import { CUENTA_STATES, MESA_STATES, PEDIDO_STATES, PAYMENT_METHODS, INVENTARIO_TIPOS, PAGO_MESSAGES } from '@/constants/index';
import { NotFoundError, ConflictError } from '@/core/errors/AppError';

export class PagosRepository implements IPagosRepository {
    async findAll(): Promise<PagoListItemEntity[]> {
        const rows = await db.query(`
            SELECT p.*, c.total AS cuenta_total, m.numero AS mesa_numero, m.zona AS mesa_zona, u.nombre AS cajero_nombre
            FROM pagos p
            JOIN cuentas c ON p.cuenta_id = c.id
            JOIN mesas m ON c.mesa_id = m.id
            JOIN usuarios u ON p.cajero_id = u.id
            ORDER BY p.fecha_pago DESC
        `);
        return rows;
    }

    async findCuentaById(id: number): Promise<CuentaEntity | null> {
        const rows = await db.query('SELECT * FROM cuentas WHERE id = ?', [id]);
        return rows.length > 0 ? (rows[0] as CuentaEntity) : null;
    }

    async findCuentasByMesaId(mesa_id: number): Promise<CuentaEntity[]> {
        const rows = await db.query(`SELECT * FROM cuentas WHERE mesa_id = ? AND estado != '${CUENTA_STATES.PAID}'`, [mesa_id]);
        return rows as CuentaEntity[];
    }

    async findPagosByMesaId(mesa_id: number): Promise<PagoEntity[]> {
        const rows = await db.query(`
            SELECT p.*
            FROM pagos p
            JOIN cuentas c ON p.cuenta_id = c.id
            WHERE c.mesa_id = ?
            ORDER BY p.fecha_pago DESC
        `, [mesa_id]);
        return rows as PagoEntity[];
    }

    async procesarPagoPendiente(
        cuenta: CuentaEntity,
        mesero_id: number,
        pagos: ItemPagoDTO[]
    ): Promise<PagoEntity[]> {
        const conn = await db.getConnection();
        const pagosRegistrados: PagoEntity[] = [];

        try {
            await conn.beginTransaction();

            // Registrar los pagos
            for (const pago of pagos) {
                const monto = Number(pago.monto);
                const efectivoRecibido = pago.metodo_pago === PAYMENT_METHODS.CASH
                    ? (pago.efectivo_recibido !== undefined ? Number(pago.efectivo_recibido) : monto)
                    : 0;

                const cambio = pago.metodo_pago === PAYMENT_METHODS.CASH
                    ? Math.max(0, efectivoRecibido - monto)
                    : 0;

                const result = await conn.query(
                    `INSERT INTO pagos (cuenta_id, cajero_id, metodo_pago, monto, efectivo_recibido, cambio, referencia)
                     VALUES (?, ?, ?, ?, ?, ?, ?)`,
                    [cuenta.id, mesero_id, pago.metodo_pago, monto, efectivoRecibido, cambio, pago.referencia || null]
                );

                pagosRegistrados.push({
                    id: result.insertId,
                    cuenta_id: cuenta.id,
                    cajero_id: mesero_id,
                    metodo_pago: pago.metodo_pago,
                    monto,
                    efectivo_recibido: efectivoRecibido,
                    cambio,
                    referencia: pago.referencia || null,
                    fecha_pago: new Date()
                });
            }

            // Actualizar cuenta a pendiente de confirmación
            await conn.query(
                `UPDATE cuentas SET estado = '${CUENTA_STATES.PENDING_CONFIRMATION}' WHERE id = ?`,
                [cuenta.id]
            );

            // Actualizar mesa a esperando pago
            await conn.query(`UPDATE mesas SET estado = '${MESA_STATES.WAITING_PAYMENT}' WHERE id = ?`, [cuenta.mesa_id]);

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
            const cuentaRows = await conn.query(
                'SELECT * FROM cuentas WHERE id = ?',
                [cuenta_id]
            );

            if (cuentaRows.length === 0) {
                throw new NotFoundError(PAGO_MESSAGES.CUENTA_NOT_FOUND_SIMPLE);
            }

            const cuenta = cuentaRows[0] as CuentaEntity;

            if (cuenta.estado !== CUENTA_STATES.PENDING_CONFIRMATION) {
                throw new ConflictError(PAGO_MESSAGES.NOT_PENDING_CONFIRMATION_SIMPLE);
            }

            // Actualizar cuenta a pagada
            await conn.query(
                `UPDATE cuentas SET estado = '${CUENTA_STATES.PAID}', fecha_cierre = CURRENT_TIMESTAMP, cajero_id = ? WHERE id = ?`,
                [cajero_id, cuenta_id]
            );

            // Actualizar todos los pedidos de la mesa a servido
            await conn.query(`UPDATE pedidos SET estado = '${PEDIDO_STATES.SERVED}' WHERE mesa_id = ?`, [cuenta.mesa_id]);

            // Actualizar mesa a disponible
            await conn.query(`UPDATE mesas SET estado = '${MESA_STATES.AVAILABLE}' WHERE id = ?`, [cuenta.mesa_id]);

            // Descontar inventario de todos los pedidos de la mesa
            const items = await conn.query(
                'SELECT dp.producto_id, dp.cantidad FROM detalle_pedido dp JOIN pedidos p ON dp.pedido_id = p.id WHERE p.mesa_id = ?',
                [cuenta.mesa_id]
            );

            for (const item of items) {
                await conn.query(
                    'UPDATE inventario SET existencia_actual = GREATEST(0, existencia_actual - ?) WHERE producto_id = ?',
                    [item.cantidad, item.producto_id]
                );

                const invRows = await conn.query(
                    'SELECT id FROM inventario WHERE producto_id = ?',
                    [item.producto_id]
                );

                if (invRows.length > 0) {
                    await conn.query(
                        `INSERT INTO movimientos_inventario (inventario_id, tipo_movimiento, cantidad, motivo)
                         VALUES (?, '${INVENTARIO_TIPOS.SALE_EXIT}', ?, ?)`,
                        [invRows[0].id, item.cantidad, `Venta liquidada - Cuenta #${cuenta.id}`]
                    );
                }
            }

            await conn.commit();

            // Retornar la cuenta actualizada
            const updatedRows = await conn.query(
                'SELECT * FROM cuentas WHERE id = ?',
                [cuenta_id]
            );
            return updatedRows[0] as CuentaEntity;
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
        const pagosRegistrados: PagoEntity[] = [];

        try {
            await conn.beginTransaction();

            // Registrar un solo pago para la cuenta principal
            for (const pago of pagos) {
                const monto = Number(pago.monto);
                const efectivoRecibido = pago.metodo_pago === PAYMENT_METHODS.CASH
                    ? (pago.efectivo_recibido !== undefined ? Number(pago.efectivo_recibido) : monto)
                    : 0;

                const cambio = pago.metodo_pago === PAYMENT_METHODS.CASH
                    ? Math.max(0, efectivoRecibido - monto)
                    : 0;

                const result = await conn.query(
                    `INSERT INTO pagos (cuenta_id, cajero_id, metodo_pago, monto, efectivo_recibido, cambio, referencia)
                     VALUES (?, ?, ?, ?, ?, ?, ?)`,
                    [cuenta.id, cajero_id, pago.metodo_pago, monto, efectivoRecibido, cambio, pago.referencia || null]
                );

                pagosRegistrados.push({
                    id: result.insertId,
                    cuenta_id: cuenta.id,
                    cajero_id,
                    metodo_pago: pago.metodo_pago,
                    monto,
                    efectivo_recibido: efectivoRecibido,
                    cambio,
                    referencia: pago.referencia || null,
                    fecha_pago: new Date()
                });
            }

            // Actualizar todas las cuentas de la mesa a pagada
            await conn.query(`UPDATE cuentas SET estado = '${CUENTA_STATES.PAID}', fecha_cierre = CURRENT_TIMESTAMP WHERE mesa_id = ?`, [cuenta.mesa_id]);
            await conn.query(`UPDATE pedidos SET estado = '${PEDIDO_STATES.SERVED}' WHERE mesa_id = ?`, [cuenta.mesa_id]);
            await conn.query(`UPDATE mesas SET estado = '${MESA_STATES.AVAILABLE}' WHERE id = ?`, [cuenta.mesa_id]);

            // Descontar inventario de todos los pedidos de la mesa
            const items = await conn.query(
                'SELECT dp.producto_id, dp.cantidad FROM detalle_pedido dp JOIN pedidos p ON dp.pedido_id = p.id WHERE p.mesa_id = ?',
                [cuenta.mesa_id]
            );

            for (const item of items) {
                await conn.query(
                    'UPDATE inventario SET existencia_actual = GREATEST(0, existencia_actual - ?) WHERE producto_id = ?',
                    [item.cantidad, item.producto_id]
                );

                const invRows = await conn.query(
                    'SELECT id FROM inventario WHERE producto_id = ?',
                    [item.producto_id]
                );

                if (invRows.length > 0) {
                    await conn.query(
                        `INSERT INTO movimientos_inventario (inventario_id, tipo_movimiento, cantidad, motivo)
                         VALUES (?, '${INVENTARIO_TIPOS.SALE_EXIT}', ?, ?)`,
                        [invRows[0].id, item.cantidad, `Venta liquidada - Cuenta #${cuenta.id}`]
                    );
                }
            }

            await conn.commit();
            return pagosRegistrados;
        } catch (err) {
            await conn.rollback();
            throw err;
        } finally {
            conn.release();
        }
    }
}
