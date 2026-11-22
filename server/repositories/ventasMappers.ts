import { FALLBACK_NAMES, PAYMENT_METHODS } from '@/constants/index';
import type {
    VentaEntity,
    VentaItemEntity,
    VentaPagoEntity,
    ResumenVentas,
} from './interfaces/IVentasRepository';

/**
 * Mappers puros fila-SQL → entidad de dominio para ventas.
 * Sin I/O: toda la transformación de datos vive aquí (SRP).
 */

// --- Filas crudas ---------------------------------------------------------

export interface CuentaVentaRow {
    id: number;
    mesa_id: number;
    mesa_numero: number;
    mesa_zona?: string | null;
    pedido_id?: number | null;
    pedido_ids?: string | null;
    subtotal?: number | null;
    descuento?: number | null;
    total?: number | null;
    estado: string;
    fecha_apertura: string | Date;
    fecha_cierre: string | Date;
    mesero_id?: number | null;
    mesero_nombre?: string | null;
    cajero_id?: number | null;
    cajero_nombre?: string | null;
}

export interface PagoRow {
    id: number;
    cuenta_id: number;
    cajero_id: number;
    cajero_nombre?: string | null;
    metodo_pago: string;
    monto?: number | null;
    efectivo_recibido?: number | null;
    cambio?: number | null;
    referencia?: string | null;
    fecha_pago: string | Date;
}

export interface ItemRow {
    id: number;
    pedido_id: number;
    producto_id: number;
    producto_nombre: string;
    codigo?: string;
    area?: string;
    cantidad: number;
    precio_unitario: number;
    subtotal?: number | null;
    observaciones?: string | null;
}

export interface TotalesVenta {
    monto: number;
    efectivo: number;
    tarjeta: number;
    transferencia: number;
}

// --- Parseo de pedido_ids --------------------------------------------------

/** Parsea 'pedido_ids' (CSV) más el fallback 'pedido_id' legado. */
export const parsePedidoIds = (row: { pedido_ids?: string | null; pedido_id?: number | null }): number[] => {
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
};

// --- Fila → entidad --------------------------------------------------------

export const toItemEntity = (item: ItemRow): VentaItemEntity => ({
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
});

export const toPagoEntity = (p: PagoRow): VentaPagoEntity => ({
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
});

// --- Items -----------------------------------------------------------------

/** Fusiona items del mismo producto sumando cantidad y subtotal. */
export const consolidarItems = (items: VentaItemEntity[]): VentaItemEntity[] => {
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
};

/** Reúne y consolida los items de todos los pedidos de una cuenta. */
export const itemsDeCuenta = (
    row: { pedido_ids?: string | null; pedido_id?: number | null },
    itemsPorPedido: Map<number, VentaItemEntity[]>
): VentaItemEntity[] => {
    const cuentaItems: VentaItemEntity[] = [];
    for (const pid of parsePedidoIds(row)) {
        cuentaItems.push(...(itemsPorPedido.get(pid) || []));
    }
    return consolidarItems(cuentaItems);
};

// --- Venta y totales --------------------------------------------------------

export const buildVenta = (r: CuentaVentaRow, pagos: VentaPagoEntity[], items: VentaItemEntity[]): VentaEntity => ({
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
});

export const acumularTotales = (totales: TotalesVenta, venta: VentaEntity): void => {
    totales.monto += venta.total;
    for (const p of venta.pagos) {
        if (p.metodo_pago === PAYMENT_METHODS.CASH) totales.efectivo += p.monto;
        else if (p.metodo_pago === PAYMENT_METHODS.CARD || p.metodo_pago === 'tarjeta_credito' || p.metodo_pago === 'tarjeta_debito') totales.tarjeta += p.monto;
        else if (p.metodo_pago === PAYMENT_METHODS.TRANSFER) totales.transferencia += p.monto;
    }
};

export const buildResumen = (totalVentas: number, totales: TotalesVenta): ResumenVentas => ({
    totalVentas,
    totalMonto: Number(totales.monto.toFixed(2)),
    ticketPromedio: totalVentas > 0 ? Number((totales.monto / totalVentas).toFixed(2)) : 0,
    totalEfectivo: Number(totales.efectivo.toFixed(2)),
    totalTarjeta: Number(totales.tarjeta.toFixed(2)),
    totalTransferencia: Number(totales.transferencia.toFixed(2))
});
