import type { VentaPeriodo } from '@/constants/index';

export interface VentaItemEntity {
    id: number;
    pedido_id: number;
    producto_id: number;
    producto_nombre: string;
    codigo?: string;
    area?: string;
    cantidad: number;
    precio_unitario: number;
    subtotal: number;
    observaciones?: string | null;
}

export interface VentaPagoEntity {
    id: number;
    cuenta_id: number;
    cajero_id: number;
    cajero_nombre?: string;
    metodo_pago: string;
    monto: number;
    efectivo_recibido: number;
    cambio: number;
    referencia?: string | null;
    fecha_pago: string | Date;
}

export interface VentaEntity {
    id: number;
    folio: string;
    mesa_id: number;
    mesa_numero: number;
    mesa_zona?: string | null;
    pedido_ids: string;
    subtotal: number;
    descuento: number;
    total: number;
    estado: string;
    fecha_apertura: string | Date;
    fecha_cierre: string | Date;
    mesero_id?: number | null;
    mesero_nombre?: string | null;
    cajero_id?: number | null;
    cajero_nombre?: string | null;
    pagos: VentaPagoEntity[];
    items: VentaItemEntity[];
}

export interface FiltrosVentas {
    periodo?: VentaPeriodo;
    fechaInicio?: string;
    fechaFin?: string;
    mesaId?: number;
    cajeroId?: number;
    meseroId?: number;
    metodoPago?: string;
    search?: string;
    limit?: number;
    offset?: number;
}

export interface ResumenVentas {
    totalVentas: number;
    totalMonto: number;
    ticketPromedio: number;
    totalEfectivo: number;
    totalTarjeta: number;
    totalTransferencia: number;
}

export interface IVentasRepository {
    findVentas(filtros: FiltrosVentas): Promise<{ ventas: VentaEntity[]; resumen: ResumenVentas }>;
    findVentaById(id: number): Promise<VentaEntity | null>;
}
