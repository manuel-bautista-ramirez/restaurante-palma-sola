import db from '../config/db.js';
import { RowDataPacket, ResultSetHeader } from 'mysql2';

export const pagosModel = {
    async getAll() {
        const [rows] = await db.query<RowDataPacket[]>(`
            SELECT p.*, c.total AS cuenta_total, m.numero AS mesa_numero, u.nombre AS cajero_nombre
            FROM pagos p
            JOIN cuentas c ON p.cuenta_id = c.id
            JOIN mesas m ON c.mesa_id = m.id
            JOIN usuarios u ON p.cajero_id = u.id
            ORDER BY p.fecha_pago DESC
        `);
        return rows;
    },

    async procesarPago(cuenta_id: number, cajero_id: number, pagos: any[]) {
        const conn = await db.getConnection();
        try {
            await conn.beginTransaction();

            const [cuentaRows] = await conn.query<RowDataPacket[]>(
                'SELECT * FROM cuentas WHERE id = ?',
                [cuenta_id]
            );

            if (cuentaRows.length === 0) {
                throw new Error('Cuenta no encontrada.');
            }

            const cuenta = cuentaRows[0];
            if (cuenta.estado === 'pagada') {
                throw new Error('Esta cuenta ya fue pagada.');
            }

            const sumaPagos = pagos.reduce((sum, p) => sum + parseFloat(p.monto), 0);
            if (sumaPagos < cuenta.total) {
                throw new Error(`La suma de pagos ($${sumaPagos.toFixed(2)}) no cubre el total ($${cuenta.total}).`);
            }

            const pagosRegistrados = [];
            for (const pago of pagos) {
                const efectivoRecibido = pago.metodo_pago === 'efectivo'
                    ? (parseFloat(pago.efectivo_recibido) || parseFloat(pago.monto))
                    : 0;
                const cambio = pago.metodo_pago === 'efectivo'
                    ? Math.max(0, efectivoRecibido - parseFloat(pago.monto))
                    : 0;

                const [result] = await conn.query<ResultSetHeader>(
                    `INSERT INTO pagos (cuenta_id, cajero_id, metodo_pago, monto, efectivo_recibido, cambio, referencia)
                     VALUES (?, ?, ?, ?, ?, ?, ?)`,
                    [cuenta_id, cajero_id, pago.metodo_pago, pago.monto, efectivoRecibido, cambio, pago.referencia || null]
                );
                pagosRegistrados.push({ id: result.insertId, ...pago, cambio });
            }

            await conn.query("UPDATE cuentas SET estado = 'pagada', fecha_cierre = NOW() WHERE id = ?", [cuenta_id]);
            await conn.query("UPDATE pedidos SET estado = 'servido' WHERE id = ?", [cuenta.pedido_id]);
            await conn.query("UPDATE mesas SET estado = 'disponible' WHERE id = ?", [cuenta.mesa_id]);

            const [items] = await conn.query<RowDataPacket[]>(
                'SELECT producto_id, cantidad FROM detalle_pedido WHERE pedido_id = ?',
                [cuenta.pedido_id]
            );

            for (const item of items) {
                await conn.query(
                    'UPDATE inventario SET existencia_actual = GREATEST(0, existencia_actual - ?) WHERE producto_id = ?',
                    [item.cantidad, item.producto_id]
                );

                const [inv] = await conn.query<RowDataPacket[]>(
                    'SELECT id FROM inventario WHERE producto_id = ?',
                    [item.producto_id]
                );

                if (inv.length > 0) {
                    await conn.query(
                        `INSERT INTO movimientos_inventario (inventario_id, tipo_movimiento, cantidad, motivo)
                         VALUES (?, 'salida_venta', ?, ?)`,
                        [inv[0].id, item.cantidad, `Venta - Cuenta #${cuenta_id}`]
                    );
                }
            }

            await conn.commit();
            return { cuenta, pagosRegistrados };
        } catch (err) {
            await conn.rollback();
            throw err;
        } finally {
            conn.release();
        }
    }
};
