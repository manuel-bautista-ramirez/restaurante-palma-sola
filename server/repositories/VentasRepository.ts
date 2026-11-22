import db from '@/config/db';
import {
    IVentasRepository,
    VentaEntity,
    VentaItemEntity,
    VentaPagoEntity,
    FiltrosVentas,
    ResumenVentas
} from './interfaces/IVentasRepository';
import { CUENTA_STATES } from '@/constants/index';
import type { SqlDialect } from '@/config/sqlDialect';
import {
    CuentaVentaRow,
    PagoRow,
    ItemRow,
    TotalesVenta,
    parsePedidoIds,
    toItemEntity,
    toPagoEntity,
    itemsDeCuenta,
    consolidarItems,
    buildVenta,
    acumularTotales,
    buildResumen,
} from './ventasMappers';

const RESUMEN_VACIO: ResumenVentas = {
    totalVentas: 0,
    totalMonto: 0,
    ticketPromedio: 0,
    totalEfectivo: 0,
    totalTarjeta: 0,
    totalTransferencia: 0
};

const CUENTA_SELECT = `
    SELECT
        c.id,
        c.mesa_id,
        m.numero AS mesa_numero,
        m.zona AS mesa_zona,
        c.pedido_id,
        c.pedido_ids,
        c.subtotal,
        c.descuento,
        c.total,
        c.estado,
        c.fecha_apertura,
        COALESCE(c.fecha_cierre, c.fecha_apertura) AS fecha_cierre,
        c.mesero_id,
        um.nombre AS mesero_nombre,
        c.cajero_id,
        uc.nombre AS cajero_nombre
    FROM cuentas c
    JOIN mesas m ON c.mesa_id = m.id
    LEFT JOIN usuarios um ON c.mesero_id = um.id
    LEFT JOIN usuarios uc ON c.cajero_id = uc.id
`;

const ITEMS_SQL = `
    SELECT
        dp.id,
        dp.pedido_id,
        dp.producto_id,
        pr.nombre AS producto_nombre,
        pr.codigo,
        pr.area,
        dp.cantidad,
        dp.precio_unitario,
        (dp.cantidad * dp.precio_unitario) AS subtotal,
        dp.observaciones
    FROM detalle_pedido dp
    JOIN productos pr ON dp.producto_id = pr.id
    WHERE dp.pedido_id IN (?)
    ORDER BY dp.id ASC
`;

const PAGOS_SQL = `
    SELECT
        p.id,
        p.cuenta_id,
        p.cajero_id,
        u.nombre AS cajero_nombre,
        p.metodo_pago,
        p.monto,
        p.efectivo_recibido,
        p.cambio,
        p.referencia,
        p.fecha_pago
    FROM pagos p
    LEFT JOIN usuarios u ON p.cajero_id = u.id
`;

/**
 * Repositorio de ventas (tickets).
 * Responsabilidad: consultas SQL y orquestación de la carga.
 * La transformación fila→entidad vive en ventasMappers.ts (funciones puras).
 */
export class VentasRepository implements IVentasRepository {
    constructor(private readonly dialect: SqlDialect) {}

    async findVentas(filtros: FiltrosVentas): Promise<{ ventas: VentaEntity[]; resumen: ResumenVentas }> {
        const { whereSql, params } = this.buildWhere(filtros);

        const rows = await db.query<CuentaVentaRow[]>(`
            ${CUENTA_SELECT}
            ${whereSql}
            ORDER BY c.id DESC
        `, params);

        if (!rows || rows.length === 0) {
            return { ventas: [], resumen: { ...RESUMEN_VACIO } };
        }

        const pagosPorCuenta = await this.fetchPagosPorCuentas(rows.map(r => r.id));
        const itemsPorPedido = await this.fetchItemsPorPedido(this.collectPedidoIds(rows));

        const ventas: VentaEntity[] = [];
        const totales: TotalesVenta = { monto: 0, efectivo: 0, tarjeta: 0, transferencia: 0 };

        for (const r of rows) {
            const cuentaPagos = pagosPorCuenta.get(r.id) || [];
            if (!this.pasaFiltroMetodo(filtros, cuentaPagos)) continue;

            const venta = buildVenta(r, cuentaPagos, itemsDeCuenta(r, itemsPorPedido));
            ventas.push(venta);
            acumularTotales(totales, venta);
        }

        return { ventas, resumen: buildResumen(ventas.length, totales) };
    }

    async findVentaById(id: number): Promise<VentaEntity | null> {
        const rows = await db.query<CuentaVentaRow[]>(`
            ${CUENTA_SELECT}
            WHERE c.id = ?
        `, [id]);

        if (!rows || rows.length === 0) return null;
        const r = rows[0];

        const pagos = (await db.query<PagoRow[]>(`${PAGOS_SQL} WHERE p.cuenta_id = ? ORDER BY p.id ASC`, [id]) || [])
            .map(p => toPagoEntity(p));

        const pIds = parsePedidoIds(r);
        const items = pIds.length > 0
            ? consolidarItems((await this.fetchDetalleItems(pIds)).map(i => toItemEntity(i)))
            : [];

        return buildVenta(r, pagos, items);
    }

    // ---------------------------------------------------------------
    // Filtros / WHERE
    // ---------------------------------------------------------------

    private buildWhere(filtros: FiltrosVentas): { whereSql: string; params: unknown[] } {
        const whereClauses: string[] = [`c.estado = '${CUENTA_STATES.PAID}'`];
        const params: unknown[] = [];

        const fecha = this.buildFechaFilter(filtros);
        if (fecha.sql) whereClauses.push(fecha.sql);
        params.push(...fecha.params);

        for (const [filtro, columna] of [
            ['mesaId', 'c.mesa_id'],
            ['cajeroId', 'c.cajero_id'],
            ['meseroId', 'c.mesero_id'],
        ] as const) {
            const valor = filtros[filtro];
            if (valor) {
                whereClauses.push(`${columna} = ?`);
                params.push(valor);
            }
        }

        if (filtros.search?.trim()) {
            const searchTerm = `%${filtros.search.trim()}%`;
            whereClauses.push(`(
                c.id LIKE ? OR
                ${this.dialect.ticketNumber('c.id')} LIKE ? OR
                m.numero LIKE ? OR
                um.nombre LIKE ? OR
                uc.nombre LIKE ?
            )`);
            params.push(searchTerm, searchTerm, searchTerm, searchTerm, searchTerm);
        }

        return { whereSql: `WHERE ${whereClauses.join(' AND ')}`, params };
    }

    private buildFechaFilter(filtros: FiltrosVentas): { sql: string; params: unknown[] } {
        const fechaExpr = 'DATE(COALESCE(c.fecha_cierre, c.fecha_apertura))';

        if (filtros.fechaInicio && filtros.fechaFin) {
            return { sql: `${fechaExpr} BETWEEN DATE(?) AND DATE(?)`, params: [filtros.fechaInicio, filtros.fechaFin] };
        }
        if (filtros.fechaInicio) {
            return { sql: `${fechaExpr} >= DATE(?)`, params: [filtros.fechaInicio] };
        }

        // Sin período → hoy por defecto; 'todos' u otro valor → sin filtro de fecha
        if (!filtros.periodo) {
            return { sql: `${fechaExpr} = ${this.dialect.today()}`, params: [] };
        }
        const periodoSql = this.periodoSql(filtros.periodo);
        return periodoSql ? { sql: periodoSql, params: [] } : { sql: '', params: [] };
    }

    /** Condición SQL del período ('todos' y valores desconocidos no filtran). */
    private periodoSql(periodo: string): string {
        const fechaExpr = 'DATE(COALESCE(c.fecha_cierre, c.fecha_apertura))';
        const periodos: Record<string, string> = {
            hoy: `= ${this.dialect.today()}`,
            ayer: `= ${this.dialect.daysAgo(1)}`,
            semana: `>= ${this.dialect.daysAgo(7)}`,
            mes: `>= ${this.dialect.daysAgo(30)}`,
        };
        const cond = periodos[periodo];
        return cond ? `${fechaExpr} ${cond}` : '';
    }

    // ---------------------------------------------------------------
    // Carga de datos relacionados
    // ---------------------------------------------------------------

    private pasaFiltroMetodo(filtros: FiltrosVentas, cuentaPagos: VentaPagoEntity[]): boolean {
        if (!filtros.metodoPago || filtros.metodoPago === 'todos') return true;
        return cuentaPagos.some(p => p.metodo_pago === filtros.metodoPago);
    }

    private async fetchPagosPorCuentas(cuentaIds: number[]): Promise<Map<number, VentaPagoEntity[]>> {
        const allPagos = await db.query<PagoRow[]>(`${PAGOS_SQL} WHERE p.cuenta_id IN (?) ORDER BY p.id ASC`, [cuentaIds]);

        const pagosPorCuenta = new Map<number, VentaPagoEntity[]>();
        for (const pago of allPagos || []) {
            const lista = pagosPorCuenta.get(pago.cuenta_id) || [];
            lista.push(toPagoEntity(pago));
            pagosPorCuenta.set(pago.cuenta_id, lista);
        }
        return pagosPorCuenta;
    }

    private async fetchDetalleItems(pedidoIds: number[]): Promise<ItemRow[]> {
        if (pedidoIds.length === 0) return [];
        return await db.query<ItemRow[]>(ITEMS_SQL, [pedidoIds]) || [];
    }

    /** Items de una cuenta agrupados por pedido_id. */
    private async fetchItemsPorPedido(pedidoIds: number[]): Promise<Map<number, VentaItemEntity[]>> {
        const itemsPorPedido = new Map<number, VentaItemEntity[]>();
        for (const item of await this.fetchDetalleItems(pedidoIds)) {
            const lista = itemsPorPedido.get(item.pedido_id) || [];
            lista.push(toItemEntity(item));
            itemsPorPedido.set(item.pedido_id, lista);
        }
        return itemsPorPedido;
    }

    private collectPedidoIds(rows: CuentaVentaRow[]): number[] {
        const ids: number[] = [];
        for (const row of rows) {
            for (const pid of parsePedidoIds(row)) {
                if (!ids.includes(pid)) ids.push(pid);
            }
        }
        return ids;
    }

}
