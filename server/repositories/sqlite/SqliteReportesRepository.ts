import db from '@/config/db';

export class SqliteReportesRepository {
    private getFechaCondicionForPedidos(periodo: 'dia' | 'semana' | 'quincena' | 'mes'): string {
        switch (periodo) {
            case 'dia':
                return "DATE(ped.fecha_creacion) = DATE('now')";
            case 'semana':
                return "ped.fecha_creacion >= DATE('now', '-7 days')";
            case 'quincena':
                return "ped.fecha_creacion >= DATE('now', '-15 days')";
            case 'mes':
                return "ped.fecha_creacion >= DATE('now', '-30 days')";
            default:
                return "DATE(ped.fecha_creacion) = DATE('now')";
        }
    }
    async ventasDelDia() {
        const ventas = await db.query(`
            SELECT
                COUNT(DISTINCT c.id) AS total_cuentas,
                COALESCE(SUM(p.monto), 0) AS total_ventas,
                COALESCE(SUM(CASE WHEN p.metodo_pago = 'efectivo' THEN p.monto ELSE 0 END), 0) AS ventas_efectivo,
                COALESCE(SUM(CASE WHEN p.metodo_pago = 'tarjeta' THEN p.monto ELSE 0 END), 0) AS ventas_tarjeta,
                COALESCE(SUM(CASE WHEN p.metodo_pago = 'transferencia' THEN p.monto ELSE 0 END), 0) AS ventas_transferencia
            FROM pagos p
            JOIN cuentas c ON p.cuenta_id = c.id
            WHERE DATE(p.fecha_pago) = DATE('now')
        `);

        const platillosServidos = await db.query(`
            SELECT COALESCE(SUM(dp.cantidad), 0) AS total_platillos
            FROM detalle_pedido dp
            JOIN pedidos ped ON dp.pedido_id = ped.id
            WHERE DATE(ped.fecha_creacion) = DATE('now')
              AND ped.estado != 'cancelado'
        `);

        const comandas = await db.query(`
            SELECT COUNT(*) AS total_comandas
            FROM pedidos
            WHERE DATE(fecha_creacion) = DATE('now')
              AND estado != 'cancelado'
        `);

        return {
            fecha: new Date().toISOString().split('T')[0],
            ...ventas[0],
            total_platillos: platillosServidos[0]?.total_platillos || 0,
            total_comandas: comandas[0]?.total_comandas || 0
        };
    }

    async ventasPorPeriodo(periodo: 'dia' | 'semana' | 'quincena' | 'mes') {
        let fechaCondicion = '';
        let agrupamiento = '';

        switch (periodo) {
            case 'dia':
                fechaCondicion = "DATE(p.fecha_pago) = DATE('now')";
                agrupamiento = "DATE(p.fecha_pago)";
                break;
            case 'semana':
                fechaCondicion = "p.fecha_pago >= DATE('now', '-7 days')";
                agrupamiento = "DATE(p.fecha_pago)";
                break;
            case 'quincena':
                fechaCondicion = "p.fecha_pago >= DATE('now', '-15 days')";
                agrupamiento = "DATE(p.fecha_pago)";
                break;
            case 'mes':
                fechaCondicion = "p.fecha_pago >= DATE('now', '-30 days')";
                agrupamiento = "DATE(p.fecha_pago)";
                break;
        }

        try {
            const ventas = await db.query(`
                SELECT
                    ${agrupamiento} AS fecha,
                    COUNT(DISTINCT c.id) AS total_cuentas,
                    COALESCE(SUM(p.monto), 0) AS total_ventas,
                    COALESCE(SUM(CASE WHEN p.metodo_pago = 'efectivo' THEN p.monto ELSE 0 END), 0) AS ventas_efectivo,
                    COALESCE(SUM(CASE WHEN p.metodo_pago = 'tarjeta' THEN p.monto ELSE 0 END), 0) AS ventas_tarjeta,
                    COALESCE(SUM(CASE WHEN p.metodo_pago = 'transferencia' THEN p.monto ELSE 0 END), 0) AS ventas_transferencia
                FROM pagos p
                JOIN cuentas c ON p.cuenta_id = c.id
                WHERE ${fechaCondicion}
                GROUP BY ${agrupamiento}
                ORDER BY fecha DESC
            `);

            const platillos = await db.query(`
                SELECT
                    ${agrupamiento} AS fecha,
                    COALESCE(SUM(dp.cantidad), 0) AS total_platillos
                FROM detalle_pedido dp
                JOIN pedidos ped ON dp.pedido_id = ped.id
                WHERE ${this.getFechaCondicionForPedidos(periodo)}
                  AND ped.estado != 'cancelado'
                GROUP BY ${agrupamiento}
                ORDER BY fecha DESC
            `);

            const comandas = await db.query(`
                SELECT
                    ${agrupamiento} AS fecha,
                    COUNT(*) AS total_comandas
                FROM pedidos
                WHERE ${this.getFechaCondicionForPedidos(periodo)}
                  AND estado != 'cancelado'
                GROUP BY ${agrupamiento}
                ORDER BY fecha DESC
            `);

            // Si no hay ventas, retornar estructura vacía con resumen en ceros
            if (!ventas || ventas.length === 0) {
                return {
                    periodo,
                    datos: [],
                    resumen: {
                        total_ventas: 0,
                        total_cuentas: 0,
                        total_platillos: 0,
                        total_comandas: 0
                    }
                };
            }

            // Combinar resultados por fecha
            const resultado = ventas.map((venta: any) => {
                const platilloData = platillos.find((p: any) => p.fecha === venta.fecha) || { total_platillos: 0 };
                const comandaData = comandas.find((c: any) => c.fecha === venta.fecha) || { total_comandas: 0 };

                return {
                    fecha: venta.fecha,
                    total_cuentas: venta.total_cuentas,
                    total_ventas: venta.total_ventas,
                    ventas_efectivo: venta.ventas_efectivo,
                    ventas_tarjeta: venta.ventas_tarjeta,
                    ventas_transferencia: venta.ventas_transferencia,
                    total_platillos: platilloData.total_platillos,
                    total_comandas: comandaData.total_comandas
                };
            });

            return {
                periodo,
                datos: resultado,
                resumen: {
                    total_ventas: resultado.reduce((sum: number, r: any) => sum + r.total_ventas, 0),
                    total_cuentas: resultado.reduce((sum: number, r: any) => sum + r.total_cuentas, 0),
                    total_platillos: resultado.reduce((sum: number, r: any) => sum + r.total_platillos, 0),
                    total_comandas: resultado.reduce((sum: number, r: any) => sum + r.total_comandas, 0)
                }
            };
        } catch (err) {
            console.error('Error en ventasPorPeriodo:', err);
            // Si no hay datos, retornar estructura vacía
            return {
                periodo,
                datos: [],
                resumen: {
                    total_ventas: 0,
                    total_cuentas: 0,
                    total_platillos: 0,
                    total_comandas: 0
                }
            };
        }
    }

    async ventasPorMetodo() {
        const rows = await db.query(`
            SELECT
                metodo_pago,
                COUNT(*) AS cantidad_transacciones,
                SUM(monto) AS total
            FROM pagos
            WHERE DATE(fecha_pago) = DATE('now')
            GROUP BY metodo_pago
            ORDER BY total DESC
        `);
        return rows;
    }

    async topProductos(limit: number) {
        const rows = await db.query(`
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
    }

    async cancelaciones() {
        const rows = await db.query(`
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
}