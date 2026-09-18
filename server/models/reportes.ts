import db from '../config/db.js';
import { RowDataPacket } from 'mysql2';

export const reportesModel = {
    async ventasDelDia() {
        const [ventas] = await db.query<RowDataPacket[]>(`
            SELECT
                COUNT(DISTINCT c.id) AS total_cuentas,
                COALESCE(SUM(p.monto), 0) AS total_ventas,
                COALESCE(SUM(CASE WHEN p.metodo_pago = 'efectivo' THEN p.monto ELSE 0 END), 0) AS ventas_efectivo,
                COALESCE(SUM(CASE WHEN p.metodo_pago = 'tarjeta' THEN p.monto ELSE 0 END), 0) AS ventas_tarjeta,
                COALESCE(SUM(CASE WHEN p.metodo_pago = 'transferencia' THEN p.monto ELSE 0 END), 0) AS ventas_transferencia
            FROM pagos p
            JOIN cuentas c ON p.cuenta_id = c.id
            WHERE DATE(p.fecha_pago) = CURDATE()
        `);

        const [platillosServidos] = await db.query<RowDataPacket[]>(`
            SELECT COALESCE(SUM(dp.cantidad), 0) AS total_platillos
            FROM detalle_pedido dp
            JOIN pedidos ped ON dp.pedido_id = ped.id
            WHERE DATE(ped.fecha_creacion) = CURDATE()
              AND ped.estado != 'cancelado'
        `);

        const [comandas] = await db.query<RowDataPacket[]>(`
            SELECT COUNT(*) AS total_comandas
            FROM pedidos
            WHERE DATE(fecha_creacion) = CURDATE()
              AND estado != 'cancelado'
        `);

        return {
            fecha: new Date().toISOString().split('T')[0],
            ...ventas[0],
            total_platillos: platillosServidos[0].total_platillos,
            total_comandas: comandas[0].total_comandas
        };
    },

    async ventasPorMetodo() {
        const [rows] = await db.query<RowDataPacket[]>(`
            SELECT
                metodo_pago,
                COUNT(*) AS cantidad_transacciones,
                SUM(monto) AS total
            FROM pagos
            WHERE DATE(fecha_pago) = CURDATE()
            GROUP BY metodo_pago
            ORDER BY total DESC
        `);
        return rows;
    },

    async topProductos(limit: number) {
        const [rows] = await db.query<RowDataPacket[]>(`
            SELECT
                pr.id,
                pr.codigo,
                pr.nombre,
                pr.area,
                c.nombre AS categoria,
                SUM(dp.cantidad) AS total_vendidos,
                SUM(dp.cantidad * dp.precio_unitario) AS ingresos_generados
            FROM detalle_pedido dp
            JOIN productos pr ON dp.producto_id = pr.id
            JOIN categorias c ON pr.categoria_id = c.id
            JOIN pedidos ped ON dp.pedido_id = ped.id
            WHERE ped.estado != 'cancelado'
            GROUP BY pr.id, pr.codigo, pr.nombre, pr.area, c.nombre
            ORDER BY total_vendidos DESC
            LIMIT ?
        `, [limit]);
        return rows;
    },

    async cancelaciones() {
        const [rows] = await db.query<RowDataPacket[]>(`
            SELECT
                p.id AS pedido_id,
                m.numero AS mesa_numero,
                u.nombre AS mesero_nombre,
                p.fecha_creacion,
                (SELECT SUM(dp.cantidad * dp.precio_unitario) FROM detalle_pedido dp WHERE dp.pedido_id = p.id) AS total_cancelado
            FROM pedidos p
            JOIN mesas m ON p.mesa_id = m.id
            JOIN usuarios u ON p.mesero_id = u.id
            WHERE p.estado = 'cancelado'
            ORDER BY p.fecha_creacion DESC
        `);
        return rows;
    }
};
