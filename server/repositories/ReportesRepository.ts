import db from '@/config/db';
import type { IReportesRepository } from './interfaces/IReportesRepository';
import { PEDIDO_STATES, ITEM_STATES, PAYMENT_METHODS } from '@/constants/index';
import type { SqlDialect } from '@/config/sqlDialect';

type PeriodoReporte = 'dia' | 'semana' | 'quincena' | 'mes';

const DIAS_POR_PERIODO: Record<Exclude<PeriodoReporte, 'dia'>, number> = {
    semana: 7,
    quincena: 15,
    mes: 30,
};

/**
 * Repositorio portable de reportes.
 * La única variación entre motores son las expresiones de fecha,
 * resueltas por el SqlDialect inyectado (patrón Strategy).
 */
export class ReportesRepository implements IReportesRepository {
    constructor(private readonly dialect: SqlDialect) {}

    private getFechaCondicionForPedidos(periodo: PeriodoReporte, columna: string): string {
        return this.condicionPeriodo(periodo, columna);
    }

    private condicionPeriodo(periodo: PeriodoReporte, columna: string): string {
        if (periodo === 'dia') {
            return `DATE(${columna}) = ${this.dialect.today()}`;
        }
        return `${columna} >= ${this.dialect.daysAgo(DIAS_POR_PERIODO[periodo])}`;
    }

    private get ventasPorMetodoSql(): string {
        return `
            COALESCE(SUM(CASE WHEN p.metodo_pago = '${PAYMENT_METHODS.CASH}' THEN p.monto ELSE 0 END), 0) AS ventas_efectivo,
            COALESCE(SUM(CASE WHEN p.metodo_pago = '${PAYMENT_METHODS.CARD}' OR p.metodo_pago = 'tarjeta_credito' OR p.metodo_pago = 'tarjeta_debito' THEN p.monto ELSE 0 END), 0) AS ventas_tarjeta,
            COALESCE(SUM(CASE WHEN p.metodo_pago = '${PAYMENT_METHODS.TRANSFER}' THEN p.monto ELSE 0 END), 0) AS ventas_transferencia
        `;
    }

    async ventasDelDia() {
        const ventas: any = await db.query(`
            SELECT
                COUNT(DISTINCT c.id) AS total_cuentas,
                COALESCE(SUM(p.monto), 0) AS total_ventas,
                ${this.ventasPorMetodoSql}
            FROM pagos p
            JOIN cuentas c ON p.cuenta_id = c.id
            WHERE DATE(p.fecha_pago) = ${this.dialect.today()}
        `);

        const platillosServidos: any = await db.query(`
            SELECT COALESCE(SUM(dp.cantidad), 0) AS total_platillos
            FROM detalle_pedido dp
            JOIN pedidos ped ON dp.pedido_id = ped.id
            WHERE DATE(ped.fecha_creacion) = ${this.dialect.today()}
              AND ped.estado != '${PEDIDO_STATES.CANCELLED}'
        `);

        const comandas: any = await db.query(`
            SELECT COUNT(*) AS total_comandas
            FROM pedidos
            WHERE DATE(fecha_creacion) = ${this.dialect.today()}
              AND estado != '${PEDIDO_STATES.CANCELLED}'
        `);

        return {
            fecha: new Date().toISOString().split('T')[0],
            ...ventas[0],
            total_platillos: platillosServidos[0]?.total_platillos || 0,
            total_comandas: comandas[0]?.total_comandas || 0
        };
    }

    async ventasPorPeriodo(periodo: PeriodoReporte) {
        const fechaCondicion = this.condicionPeriodo(periodo, 'p.fecha_pago');
        const agrupamiento = 'DATE(p.fecha_pago)';

        try {
            const resumen: any = await db.query(`
                SELECT
                    COUNT(DISTINCT p.cuenta_id) AS total_cuentas,
                    COALESCE(SUM(p.monto), 0) AS total_ventas,
                    ${this.ventasPorMetodoSql}
                FROM pagos p
                WHERE ${fechaCondicion}
            `);

            const platillos: any = await db.query(`
                SELECT COALESCE(SUM(dp.cantidad), 0) AS total_platillos
                FROM detalle_pedido dp
                JOIN pedidos ped ON dp.pedido_id = ped.id
                WHERE ped.estado != '${PEDIDO_STATES.CANCELLED}'
                  AND dp.estado_item = '${ITEM_STATES.DELIVERED}'
            `).catch((err: any) => {
                console.error('Error en consulta de platillos:', err);
                return [{ total_platillos: 0 }];
            });

            const comandas: any = await db.query(`
                SELECT COUNT(*) AS total_comandas
                FROM pedidos
                WHERE estado != '${PEDIDO_STATES.CANCELLED}'
            `).catch((err: any) => {
                console.error('Error en consulta de comandas:', err);
                return [{ total_comandas: 0 }];
            });

            if (!resumen || resumen.length === 0) {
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

            let datos: any[] = [];
            if (periodo !== 'dia') {
                const ventasPorDia: any = await db.query(`
                    SELECT
                        ${agrupamiento} AS fecha,
                        COUNT(DISTINCT p.cuenta_id) AS total_cuentas,
                        COALESCE(SUM(p.monto), 0) AS total_ventas,
                        ${this.ventasPorMetodoSql}
                    FROM pagos p
                    WHERE ${fechaCondicion}
                    GROUP BY ${agrupamiento}
                    ORDER BY fecha DESC
                `);

                const fechaCondicionPedidos = this.getFechaCondicionForPedidos(periodo, 'ped.fecha_creacion');
                const platillosPorDia: any = await db.query(`
                    SELECT
                        ${agrupamiento} AS fecha,
                        COALESCE(SUM(dp.cantidad), 0) AS total_platillos
                    FROM detalle_pedido dp
                    JOIN pedidos ped ON dp.pedido_id = ped.id
                    WHERE ${fechaCondicionPedidos}
                      AND ped.estado != '${PEDIDO_STATES.CANCELLED}'
                    GROUP BY ${agrupamiento}
                    ORDER BY fecha DESC
                `);

                const comandasPorDia: any = await db.query(`
                    SELECT
                        ${agrupamiento} AS fecha,
                        COUNT(*) AS total_comandas
                    FROM pedidos ped
                    WHERE ${fechaCondicionPedidos}
                      AND ped.estado != '${PEDIDO_STATES.CANCELLED}'
                    GROUP BY ${agrupamiento}
                    ORDER BY fecha DESC
                `);

                datos = ventasPorDia.map((venta: any) => {
                    const platilloData = platillosPorDia.find((p: any) => p.fecha === venta.fecha) || { total_platillos: 0 };
                    const comandaData = comandasPorDia.find((c: any) => c.fecha === venta.fecha) || { total_comandas: 0 };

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
            }

            return {
                periodo,
                datos,
                resumen: {
                    total_ventas: resumen[0]?.total_ventas || 0,
                    total_cuentas: resumen[0]?.total_cuentas || 0,
                    total_platillos: platillos[0]?.total_platillos || 0,
                    total_comandas: comandas[0]?.total_comandas || 0
                }
            };
        } catch (err) {
            console.error('Error en ventasPorPeriodo:', err);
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

    async ventasPorMetodo(periodo: PeriodoReporte = 'dia') {
        const fechaCondicion = this.condicionPeriodo(periodo, 'fecha_pago');

        const rows: any = await db.query(`
            SELECT
                metodo_pago,
                COUNT(*) AS cantidad_transacciones,
                SUM(monto) AS total
            FROM pagos
            WHERE ${fechaCondicion}
            GROUP BY metodo_pago
            ORDER BY total DESC
        `);
        return rows;
    }

    async topProductos(limit: number) {
        const rows: any = await db.query(`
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
            WHERE ped.estado != '${PEDIDO_STATES.CANCELLED}'
            GROUP BY pr.id, pr.codigo, pr.nombre, pr.area, c.nombre
            ORDER BY total_vendidos DESC
            LIMIT ?
        `, [limit]);
        return rows;
    }

    async cancelaciones() {
        const rows: any = await db.query(`
            SELECT
                p.id AS pedido_id,
                m.numero AS mesa_numero,
                u.nombre AS mesero_nombre,
                p.fecha_creacion,
                (SELECT SUM(dp.cantidad * dp.precio_unitario) FROM detalle_pedido dp WHERE dp.pedido_id = p.id) AS total_cancelado
            FROM pedidos p
            JOIN mesas m ON p.mesa_id = m.id
            JOIN usuarios u ON p.mesero_id = u.id
            WHERE p.estado = '${PEDIDO_STATES.CANCELLED}'
            ORDER BY p.fecha_creacion DESC
        `);
        return rows;
    }
}
