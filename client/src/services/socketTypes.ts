import type {
  ItemState,
  MesaState,
  PaymentMethod,
  ProductArea,
} from '@/constants/domain';
import type { Pedido, Producto } from '@/services/api';

// Payloads de eventos Socket.IO — espejo de los emit() en server/sockets/index.ts
// y de DomainEvents en server/core/events/eventBus.ts.

export interface SocketWelcomePayload {
  message?: string;
}

export interface SocketComandaPayload {
  pedido_id: number;
  mesa_numero: number;
  mesero_nombre?: string | null;
  mesero_responsable_id?: number | null;
  mesero_responsable_nombre?: string | null;
  mesero_ayudante_nombre?: string | null;
  items: Array<Record<string, unknown>>;
  hora?: string;
}

export interface SocketItemEstadoPayload {
  pedidoId: number;
  itemId: number;
  estado: ItemState | 'eliminado' | 'cambiado';
  productoNombre?: string;
  productoAnterior?: string;
  nuevoProducto?: string;
  area?: ProductArea;
  mesaId?: number;
  mesaNumero?: number;
  mesero_id?: number;
  mesero_nombre?: string;
  mesero_responsable_id?: number;
  mesero_responsable_nombre?: string;
  mesero_ayudante_nombre?: string | null;
}

export interface SocketItemListoAreaPayload {
  pedido_id: number;
  item_id: number;
  nombre: string;
  area?: ProductArea;
  mesa_numero?: number;
}

export interface SocketItemListoPayload extends SocketItemListoAreaPayload {
  destinatario_id: number;
  es_responsable: boolean;
  mesero_responsable_id: number | null;
  mesero_responsable_nombre?: string;
  mesero_ayudante_id: number | null;
  mesero_ayudante_nombre?: string | null;
}

export interface SocketMesaEstadoPayload {
  mesaId: number;
  estado: MesaState;
  mesaNumero?: number;
}

export interface SocketPagoPayload {
  cuentaId: number;
  cuenta_id?: number; // alias defensivo por si algún emisor usa snake_case
  mesaId: number;
  total: number;
  pagos?: Array<{ metodo_pago?: PaymentMethod; monto?: number }>;
  meseroId?: number;
  cajeroId?: number;
}

export interface SocketSesionCerradaPayload {
  userId: number;
  motivo?: string;
}

export interface SocketProductoPayload {
  productoId?: number;
  producto?: Producto | null;
  activo?: boolean;
  suspendido?: boolean;
}

export interface SocketMesaListaItem {
  mesaId: number;
  meseroId: number;
  meseroNombre: string;
  iniciadoEn: string;
}

// Eventos cliente → servidor (emit con payload de petición)
export interface SocketUnirseSalaPayload {
  rol: string;
  userId?: number | null;
}

export interface SocketMesaCapturaPayload {
  mesaId: number;
  meseroId?: number;
  meseroNombre?: string;
}

export interface SocketMesaAtencionPayload {
  mesaId: number;
  meseroId?: number;
  meseroNombre?: string;
}

// Mapa evento → payload. Agregar un evento nuevo = una línea aquí (OCP).
export interface SocketPayloads {
  welcome: SocketWelcomePayload;
  comanda_creada: Pedido;
  comanda_cocina: SocketComandaPayload;
  comanda_bar: SocketComandaPayload;
  item_estado_actualizado: SocketItemEstadoPayload;
  item_estado_cambiado_area: SocketItemEstadoPayload;
  item_listo: SocketItemListoPayload;
  item_listo_area: SocketItemListoAreaPayload;
  item_cambiado: SocketItemEstadoPayload;
  item_eliminado: SocketItemEstadoPayload;
  estado_mesa_actualizado: SocketMesaEstadoPayload;
  mesas_atendidas_actualizadas: SocketMesaListaItem[];
  mesas_en_captura_actualizadas: SocketMesaListaItem[];
  pago_procesado: SocketPagoPayload;
  pago_confirmado: SocketPagoPayload;
  pago_pendiente: SocketPagoPayload;
  producto_actualizado: SocketProductoPayload;
  sesion_cerrada: SocketSesionCerradaPayload;
  usuario_inactivo: SocketSesionCerradaPayload;
  usuario_foto_actualizada: { userId: number };
  // Cliente → servidor
  unirse_sala: SocketUnirseSalaPayload;
  obtener_mesas_atendidas: undefined;
  obtener_mesas_en_captura: undefined;
  'mesa:iniciar_captura': SocketMesaCapturaPayload;
  'mesa:terminar_captura': { mesaId: number };
  'mesa:iniciar_atencion': SocketMesaAtencionPayload;
}
