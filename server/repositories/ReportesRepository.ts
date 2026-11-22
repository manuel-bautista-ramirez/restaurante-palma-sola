import db from '@/config/db';
import type {
    IReportesRepository,
    PeriodoReporte,
    VentasMetodoTotales,
    VentasDiaResult,
    VentasPeriodoResult,
    VentasMetodoRow,
    TopProductoRow,
    CancelacionRow,
} from './interfaces/IReportesRepository';
import { PEDIDO_STATES, ITEM_STATES, PAYMENT_METHODS } from '@/constants/index';
import type { SqlDialect } from '@/config/sqlDialect';

const DIAS_POR_PERIODO: Record<Exclude<PeriodoReporte, 'dia'>, number> = {
    semana: 7,
    quincena: 15,
    mes: 30,
};

const RESUMEN_VACIO: VentasPeriodoResult['resumen'] = {
    total_ventas: 0,
    total_cuentas: 0,
    total_platillos: 0,
    total_comandas: 0,
};

// Filas crudas de los agregados SQL
interface TotalesRow extends VentasMetodoTotales {
    total_cuentas: number;
    total_ventas: number;
}
interface ConteoRow {
    total_platillos?: number;
    total_comandas?: number;
}
interface VentaDiaRow extends VentasMetodoTotales {
    fecha: string;
    total_cuentas: number;
    total_ventas: number;
}
interface ConteoDiaRow {
    fecha: string;
    total_platillos?: number;
    total_comandas?: number;
}

/**
 * Repositorio portable de reportes.
 * La única variación entre motores son las expresiones de fecha,
 * resueltas por el SqlDialect inyectado (patrón Strategy).
 */
export class ReportesRepository implements IReportesRepository {
    constructor(private readonly dialect: SqlDialect) {}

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

    async ventasDelDia(): Promise<VentasDiaResult> {
        const ventas = await db.query<TotalesRow[]>(`
            SELECT
                COUNT(DISTINCT c.id) AS total_cuentas,
                COALESCE(SUM(p.monto), 0) AS total_ventas,
                ${this.ventasPorMetodoSql}
            FROM pagos p
            JOIN cuentas c ON p.cuenta_id = c.id
            WHERE DATE(p.fecha_pago) = ${this.dialect.today()}
        `);

        const platillosServidos = await db.query<ConteoRow[]>(`
            SELECT COALESCE(SUM(dp.cantidad), 0) AS total_platillos
            FROM detalle_pedido dp
            JOIN pedidos ped ON dp.pedido_id = ped.id
            WHERE DATE(ped.fecha_creacion) = ${this.dialect.today()}
              AND ped.estado != '${PEDIDO_STATES.CANCELLED}'
        `);

        const comandas = await db.query<ConteoRow[]>(`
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

    async ventasPorPeriodo(periodo: PeriodoReporte): Promise<VentasPeriodoResult> {
        const fechaCondicion = this.condicionPeriodo(periodo, 'p.fecha_pago');
        const agrupamiento = 'DATE(p.fecha_pago)';

        try {
            const resumen = await db.query<TotalesRow[]>(`
                SELECT
                    COUNT(DISTINCT p.cuenta_id) AS total_cuentas,
                    COALESCE(SUM(p.monto), 0) AS total_ventas,
                    ${this.ventasPorMetodoSql}
                FROM pagos p
                WHERE ${fechaCondicion}
            `);

            const platillos = await db.query<ConteoRow[]>(`
                SELECT COALESCE(SUM(dp.cantidad), 0) AS total_platillos
                FROM detalle_pedido dp
                JOIN pedidos ped ON dp.pedido_id = ped.id
                WHERE ped.estado != '${PEDIDO_STATES.CANCELLED}'
                  AND dp.estado_item = '${ITEM_STATES.DELIVERED}'
            `).catch((err: unknown) => {
                console.error('Error en consulta de platillos:', err);
                return [{ total_platillos: 0 }];
            });

            const comandas = await db.query<ConteoRow[]>(`
                SELECT COUNT(*) AS total_comandas
                FROM pedidos
                WHERE estado != '${PEDIDO_STATES.CANCELLED}'
            `).catch((err: unknown) => {
                console.error('Error en consulta de comandas:', err);
                return [{ total_comandas: 0 }];
            });

            if (!resumen || resumen.length === 0) {
                return { periodo, datos: [], resumen: { ...RESUMEN_VACIO } };
            }

            let datos: VentasPeriodoResult['datos'] = [];
            if (periodo !== 'dia') {
                datos = await this.ventasAgrupadasPorDia(periodo, fechaCondicion, agrupamiento);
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
            return { periodo, datos: [], resumen: { ...RESUMEN_VACIO } };
        }
    }

    /** Ventas diarias del periodo con platillos y comandas consolidados por fecha. */
    private async ventasAgrupadasPorDia(
        periodo: PeriodoReporte,
        fechaCondicion: string,
        agrupamiento: string
    ): Promise<VentasPeriodoResult['datos']> {
        const ventasPorDia = await db.query<VentaDiaRow[]>(`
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

        const fechaCondicionPedidos = this.condicionPeriodo(periodo, 'ped.fecha_creacion');
        const [platillosPorDia, comandasPorDia] = await Promise.all([
            db.query<ConteoDiaRow[]>(`
                SELECT
                    ${agrupamiento} AS fecha,
                    COALESCE(SUM(dp.cantidad), 0) AS total_platillos
                FROM detalle_pedido dp
                JOIN pedidos ped ON dp.pedido_id = ped.id
                WHERE ${fechaCondicionPedidos}
                  AND ped.estado != '${PEDIDO_STATES.CANCELLED}'
                GROUP BY ${agrupamiento}
                ORDER BY fecha DESC
            `),
            db.query<ConteoDiaRow[]>(`
                SELECT
                    ${agrupamiento} AS fecha,
                    COUNT(*) AS total_comandas
                FROM pedidos ped
                WHERE ${fechaCondicionPedidos}
                  AND ped.estado != '${PEDIDO_STATES.CANCELLED}'
                GROUP BY ${agrupamiento}
                ORDER BY fecha DESC
            `)
        ]);

        return ventasPorDia.map(venta => {
            const platilloData = platillosPorDia.find(p => p.fecha === venta.fecha) || { total_platillos: 0 };
            const comandaData = comandasPorDia.find(c => c.fecha === venta.fecha) || { total_comandas: 0 };

            return {
                fecha: venta.fecha,
                total_cuentas: venta.total_cuentas,
                total_ventas: venta.total_ventas,
                ventas_efectivo: venta.ventas_efectivo,
                ventas_tarjeta: venta.ventas_tarjeta,
                ventas_transferencia: venta.ventas_transferencia,
                total_platillos: platilloData.total_platillos ?? 0,
                total_comandas: comandaData.total_comandas ?? 0
            };
        });
    }

    async ventasPorMetodo(periodo: PeriodoReporte = 'dia'): Promise<VentasMetodoRow[]> {
        const fechaCondicion = this.condicionPeriodo(periodo, 'fecha_pago');

        return db.query<VentasMetodoRow[]>(`
            SELECT
                metodo_pago,
                COUNT(*) AS cantidad_transacciones,
                SUM(monto) AS total
            FROM pagos
            WHERE ${fechaCondicion}
            GROUP BY metodo_pago
            ORDER BY total DESC
        `);
    }

    async topProductos(limit: number): Promise<TopProductoRow[]> {
        return db.query<TopProductoRow[]>(`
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
    }

    async cancelaciones(): Promise<CancelacionRow[]> {
        return db.query<CancelacionRow[]>(`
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
    }
}
