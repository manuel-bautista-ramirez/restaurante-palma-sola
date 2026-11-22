/** Tipos de datos del ticket de impresión. */
export interface TicketItem {
  cantidad: number;
  producto_nombre: string;
  precio_unitario: number;
  subtotal: number;
  observaciones?: string;
}

export interface TicketPago {
  metodo_pago: string;
  monto: number;
  efectivo_recibido?: number;
  cambio?: number;
  referencia?: string;
}

export interface ConfiguracionRestaurante {
  nombre_comercial: string;
  telefono: string | null;
  direccion: string | null;
  horario_atencion: string;
}

export interface TicketData {
  folio: string;
  mesa_numero: number | string;
  fecha_cierre?: string;
  fecha_apertura?: string;
  mesero_nombre?: string;
  cajero_nombre?: string;
  items: TicketItem[];
  pagos: TicketPago[];
  subtotal: number;
  descuento: number;
  total: number;
  configuracion?: ConfiguracionRestaurante;
}

export interface PrintOptions {
  printerName?: string;
  paperWidth?: 80 | 58;
}
