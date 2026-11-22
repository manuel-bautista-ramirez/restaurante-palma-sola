import type { ReportePeriodo } from '@/constants/index';

export type PeriodoReporte = ReportePeriodo;

/** Desglose de ventas por método de pago (una fila de agregado). */
export interface VentasMetodoTotales {
    ventas_efectivo: number;
    ventas_tarjeta: number;
    ventas_transferencia: number;
}

export interface VentasDiaResult extends VentasMetodoTotales {
    fecha: string;
    total_cuentas: number;
    total_ventas: number;
    total_platillos: number;
    total_comandas: number;
}

export interface VentasPeriodoDiaRow extends VentasMetodoTotales {
    fecha: string;
    total_cuentas: number;
    total_ventas: number;
    total_platillos: number;
    total_comandas: number;
}

export interface VentasPeriodoResumen {
    total_ventas: number;
    total_cuentas: number;
    total_platillos: number;
    total_comandas: number;
}

export interface VentasPeriodoResult {
    periodo: PeriodoReporte;
    datos: VentasPeriodoDiaRow[];
    resumen: VentasPeriodoResumen;
}

export interface VentasMetodoRow {
    metodo_pago: string;
    cantidad_transacciones: number;
    total: number;
}

export interface TopProductoRow {
    id: number;
    codigo: string;
    nombre: string;
    area?: string;
    categoria: string;
    total_vendidos: number;
    ingresos_generados: number;
}

export interface CancelacionRow {
    pedido_id: number;
    mesa_numero?: number;
    mesero_nombre?: string;
    fecha_creacion: string;
    total_cancelado: number;
}

export interface IReportesRepository {
    ventasDelDia(): Promise<VentasDiaResult>;
    ventasPorPeriodo(periodo: PeriodoReporte): Promise<VentasPeriodoResult>;
    ventasPorMetodo(periodo?: PeriodoReporte): Promise<VentasMetodoRow[]>;
    topProductos(limit: number): Promise<TopProductoRow[]>;
    cancelaciones(): Promise<CancelacionRow[]>;
}
