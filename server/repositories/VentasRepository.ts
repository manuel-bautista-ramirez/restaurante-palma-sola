import db from '@/config/db';
import {
    IVentasRepository,
    VentaEntity,
    VentaItemEntity,
    VentaPagoEntity,
    FiltrosVentas,
    ResumenVentas
} from './interfaces/IVentasRepository';
import { CUENTA_STATES, PAYMENT_METHODS, FALLBACK_NAMES } from '@/constants/index';
import type { SqlDialect } from '@/config/sqlDialect';

const RESUMEN_VACIO: ResumenVentas = {
    totalVentas: 0,
    totalMonto: 0,
    ticketPromedio: 0,
    totalEfectivo: 0,
    totalTarjeta: 0,
    totalTransferencia: 0
};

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

export class VentasRepository implements IVentasRepository {
    constructor(private readonly dialect: SqlDialect) {}

    async findVentas(filtros: FiltrosVentas): Promise<{ ventas: VentaEntity[]; resumen: ResumenVentas }> {
        const { whereSql, params } = this.buildWhere(filtros);

        const rows = await db.query(`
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
            ${whereSql}
            ORDER BY c.id DESC
        `, params);

        if (!rows || rows.length === 0) {
            return { ventas: [], resumen: { ...RESUMEN_VACIO } };
        }

        const pagosPorCuenta = await this.fetchPagosPorCuentas(rows.map((r: any) => r.id));
        const itemsPorPedido = await this.fetchItemsPorPedido(this.collectPedidoIds(rows));

        const ventas: VentaEntity[] = [];
        const totales = { monto: 0, efectivo: 0, tarjeta: 0, transferencia: 0 };

        for (const r of rows) {
            const cuentaPagos = pagosPorCuenta.get(r.id) || [];
            if (!this.pasaFiltroMetodo(filtros, cuentaPagos)) continue;

            const venta = this.buildVenta(r, cuentaPagos, this.itemsDeCuenta(r, itemsPorPedido));
            ventas.push(venta);
            this.acumularTotales(totales, venta);
        }

        return { ventas, resumen: this.buildResumen(ventas.length, totales) };
    }

    async findVentaById(id: number): Promise<VentaEntity | null> {
        const rows = await db.query(`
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
            WHERE c.id = ?
        `, [id]);

        if (!rows || rows.length === 0) return null;
        const r = rows[0];

        const pagos = (await db.query(`${PAGOS_SQL} WHERE p.cuenta_id = ? ORDER BY p.id ASC`, [id]) || [])
            .map((p: any) => this.toPagoEntity(p));

        const pIds = this.parsePedidoIds(r);
        const items = pIds.length > 0
            ? this.consolidarItems((await this.fetchDetalleItems(pIds)).map((i: any) => this.toItemEntity(i)))
            : [];

        return this.buildVenta(r, pagos, items);
    }

    // ---------------------------------------------------------------
    // Filtros / WHERE
    // ---------------------------------------------------------------

    private buildWhere(filtros: FiltrosVentas): { whereSql: string; params: any[] } {
        const whereClauses: string[] = [`c.estado = '${CUENTA_STATES.PAID}'`];
        const params: any[] = [];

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

    private buildFechaFilter(filtros: FiltrosVentas): { sql: string; params: any[] } {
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
    // Carga y transformación de datos
    // ---------------------------------------------------------------

    private pasaFiltroMetodo(filtros: FiltrosVentas, cuentaPagos: VentaPagoEntity[]): boolean {
        if (!filtros.metodoPago || filtros.metodoPago === 'todos') return true;
        return cuentaPagos.some(p => p.metodo_pago === filtros.metodoPago);
    }

    private async fetchPagosPorCuentas(cuentaIds: number[]): Promise<Map<number, VentaPagoEntity[]>> {
        const allPagos = await db.query(`${PAGOS_SQL} WHERE p.cuenta_id IN (?) ORDER BY p.id ASC`, [cuentaIds]);

        const pagosPorCuenta = new Map<number, VentaPagoEntity[]>();
        for (const pago of (allPagos || [])) {
            const lista = pagosPorCuenta.get(pago.cuenta_id) || [];
            lista.push(this.toPagoEntity(pago));
            pagosPorCuenta.set(pago.cuenta_id, lista);
        }
        return pagosPorCuenta;
    }

    private async fetchDetalleItems(pedidoIds: number[]): Promise<any[]> {
        if (pedidoIds.length === 0) return [];
        return await db.query(ITEMS_SQL, [pedidoIds]) || [];
    }

    /** Items de una cuenta agrupados por pedido_id. */
    private async fetchItemsPorPedido(pedidoIds: number[]): Promise<Map<number, VentaItemEntity[]>> {
        const itemsPorPedido = new Map<number, VentaItemEntity[]>();
        for (const item of await this.fetchDetalleItems(pedidoIds)) {
            const lista = itemsPorPedido.get(item.pedido_id) || [];
            lista.push(this.toItemEntity(item));
            itemsPorPedido.set(item.pedido_id, lista);
        }
        return itemsPorPedido;
    }

    private collectPedidoIds(rows: any[]): number[] {
        const ids: number[] = [];
        for (const row of rows) {
            for (const pid of this.parsePedidoIds(row)) {
                if (!ids.includes(pid)) ids.push(pid);
            }
        }
        return ids;
    }

    /** Parsea 'pedido_ids' (CSV) más el fallback 'pedido_id' legado. */
    private parsePedidoIds(row: any): number[] {
        const pIds: number[] = [];
        if (row.pedido_ids) {
            row.pedido_ids.toString().split(',').forEach((s: string) => {
                const n = parseInt(s.trim(), 10);
                if (!isNaN(n) && !pIds.includes(n)) pIds.push(n);
            });
        }
        if (row.pedido_id && !pIds.includes(Number(row.pedido_id))) {
            pIds.push(Number(row.pedido_id));
        }
        return pIds;
    }

    /** Reúne y consolida (por producto) los items de todos los pedidos de una cuenta. */
    private itemsDeCuenta(row: any, itemsPorPedido: Map<number, VentaItemEntity[]>): VentaItemEntity[] {
        const cuentaItems: VentaItemEntity[] = [];
        for (const pid of this.parsePedidoIds(row)) {
            cuentaItems.push(...(itemsPorPedido.get(pid) || []));
        }
        return this.consolidarItems(cuentaItems);
    }

    /** Fusiona items del mismo producto sumando cantidad y subtotal. */
    private consolidarItems(items: VentaItemEntity[]): VentaItemEntity[] {
        const map = new Map<number, VentaItemEntity>();
        for (const item of items) {
            const existing = map.get(item.producto_id);
            if (existing) {
                existing.cantidad += item.cantidad;
                existing.subtotal += item.subtotal;
            } else {
                map.set(item.producto_id, { ...item });
            }
        }
        return Array.from(map.values());
    }

    private toItemEntity(item: any): VentaItemEntity {
        return {
            id: item.id,
            pedido_id: item.pedido_id,
            producto_id: item.producto_id,
            producto_nombre: item.producto_nombre,
            codigo: item.codigo,
            area: item.area,
            cantidad: Number(item.cantidad),
            precio_unitario: Number(item.precio_unitario),
            subtotal: Number(item.subtotal || item.cantidad * item.precio_unitario),
            observaciones: item.observaciones
        };
    }

    private toPagoEntity(p: any): VentaPagoEntity {
        return {
            id: p.id,
            cuenta_id: p.cuenta_id,
            cajero_id: p.cajero_id,
            cajero_nombre: p.cajero_nombre || FALLBACK_NAMES.CAJERO,
            metodo_pago: p.metodo_pago,
            monto: Number(p.monto || 0),
            efectivo_recibido: Number(p.efectivo_recibido || 0),
            cambio: Number(p.cambio || 0),
            referencia: p.referencia || null,
            fecha_pago: p.fecha_pago
        };
    }

    // ---------------------------------------------------------------
    // Construcción de resultados
    // ---------------------------------------------------------------

    private buildVenta(r: any, pagos: VentaPagoEntity[], items: VentaItemEntity[]): VentaEntity {
        return {
            id: r.id,
            folio: `TKT-${String(r.id).padStart(5, '0')}`,
            mesa_id: r.mesa_id,
            mesa_numero: r.mesa_numero,
            mesa_zona: r.mesa_zona || null,
            pedido_ids: r.pedido_ids || (r.pedido_id ? r.pedido_id.toString() : ''),
            subtotal: Number(r.subtotal || 0),
            descuento: Number(r.descuento || 0),
            total: Number(r.total || 0),
            estado: r.estado,
            fecha_apertura: r.fecha_apertura,
            fecha_cierre: r.fecha_cierre,
            mesero_id: r.mesero_id,
            mesero_nombre: r.mesero_nombre || FALLBACK_NAMES.MESERO,
            cajero_id: r.cajero_id,
            cajero_nombre: r.cajero_nombre || pagos[0]?.cajero_nombre || FALLBACK_NAMES.CAJERO,
            pagos,
            items
        };
    }

    private acumularTotales(
        totales: { monto: number; efectivo: number; tarjeta: number; transferencia: number },
        venta: VentaEntity
    ): void {
        totales.monto += venta.total;
        for (const p of venta.pagos) {
            if (p.metodo_pago === PAYMENT_METHODS.CASH) totales.efectivo += p.monto;
            else if (p.metodo_pago === PAYMENT_METHODS.CARD || p.metodo_pago === 'tarjeta_credito' || p.metodo_pago === 'tarjeta_debito') totales.tarjeta += p.monto;
            else if (p.metodo_pago === PAYMENT_METHODS.TRANSFER) totales.transferencia += p.monto;
        }
    }

    private buildResumen(totalVentas: number, totales: { monto: number; efectivo: number; tarjeta: number; transferencia: number }): ResumenVentas {
        return {
            totalVentas,
            totalMonto: Number(totales.monto.toFixed(2)),
            ticketPromedio: totalVentas > 0 ? Number((totales.monto / totalVentas).toFixed(2)) : 0,
            totalEfectivo: Number(totales.efectivo.toFixed(2)),
            totalTarjeta: Number(totales.tarjeta.toFixed(2)),
            totalTransferencia: Number(totales.transferencia.toFixed(2))
        };
    }
}
