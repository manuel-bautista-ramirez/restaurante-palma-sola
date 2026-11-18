// Constantes de dominio del cliente — espejo de server/constants/index.ts.
// Fuente única para estados, roles, eventos socket y áreas.
// Si cambia un valor en el servidor, se actualiza aquí (o se comparte paquete en el futuro).

export const USER_ROLES = {
  ADMIN: 'administrador',
  WAITER: 'mesero',
  CASHIER: 'cajero',
  COOK: 'cocinero',
  BARTENDER: 'barman',
} as const;
export type UserRole = (typeof USER_ROLES)[keyof typeof USER_ROLES];

export const PRODUCT_AREAS = {
  KITCHEN: 'cocina',
  BAR: 'bar',
} as const;
export type ProductArea = (typeof PRODUCT_AREAS)[keyof typeof PRODUCT_AREAS];

export const MESA_STATES = {
  AVAILABLE: 'disponible',
  OCCUPIED: 'ocupada',
  IN_PROGRESS: 'en_proceso',
  SERVED: 'servido',
  WAITING_PAYMENT: 'esperando_pago',
  PAID: 'pagada',
  RESERVED: 'reservada',
  OUT_OF_SERVICE: 'fuera_de_servicio',
} as const;
export type MesaState = (typeof MESA_STATES)[keyof typeof MESA_STATES];

export const ITEM_STATES = {
  PENDING: 'pendiente',
  IN_PREPARATION: 'en_preparacion',
  READY: 'listo',
  IN_DELIVERY: 'en_entrega',
  SERVED: 'servido',
  DELIVERED: 'entregado',
} as const;
export type ItemState = (typeof ITEM_STATES)[keyof typeof ITEM_STATES];

export const PEDIDO_STATES = {
  PENDING: 'pendiente',
  IN_PREPARATION: 'en_preparacion',
  READY: 'listo',
  SERVED: 'servido',
  CANCELLED: 'cancelado',
} as const;
export type PedidoState = (typeof PEDIDO_STATES)[keyof typeof PEDIDO_STATES];

export const CUENTA_STATES = {
  OPEN: 'abierta',
  PRE_BILL: 'pre_cuenta',
  PENDING_CONFIRMATION: 'pendiente_confirmacion',
  PAID: 'pagada',
} as const;
export type CuentaState = (typeof CUENTA_STATES)[keyof typeof CUENTA_STATES];

export const PAYMENT_METHODS = {
  CASH: 'efectivo',
  CARD: 'tarjeta',
  TRANSFER: 'transferencia',
} as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[keyof typeof PAYMENT_METHODS];

export const ALMACEN_CATEGORIAS = {
  COLD: 'frio',
  ROOM_TEMP: 'tiempo',
} as const;
export type AlmacenCategoria = (typeof ALMACEN_CATEGORIAS)[keyof typeof ALMACEN_CATEGORIAS];

export const ALMACEN_MOVIMIENTOS = {
  ENTRY: 'entrada',
  EXIT: 'salida',
  WASTE: 'merma',
  ADJUSTMENT: 'ajuste',
} as const;
export type AlmacenMovimiento = (typeof ALMACEN_MOVIMIENTOS)[keyof typeof ALMACEN_MOVIMIENTOS];

export const INVENTARIO_TIPOS = {
  ENTRY: 'entrada',
  SALE_EXIT: 'salida_venta',
  WASTE_EXIT: 'salida_merma',
  ADJUSTMENT: 'ajuste',
} as const;
export type InventarioTipo = (typeof INVENTARIO_TIPOS)[keyof typeof INVENTARIO_TIPOS];
export type AjusteInventarioTipo = typeof INVENTARIO_TIPOS.WASTE_EXIT | typeof INVENTARIO_TIPOS.ADJUSTMENT;

export const STOCK_STATES = {
  AVAILABLE: 'disponible',
  LOW: 'bajo',
  OUT: 'agotado',
} as const;
export type StockState = (typeof STOCK_STATES)[keyof typeof STOCK_STATES];

export const INVENTARIO_ORIGEN = {
  MENU: 'menu',
  ALMACEN: 'almacen',
} as const;
export type InventarioOrigen = (typeof INVENTARIO_ORIGEN)[keyof typeof INVENTARIO_ORIGEN];

// Nombres de eventos Socket.IO emitidos por el servidor.
// Espejo de los emit() en server/sockets/index.ts.
export const SOCKET_EVENTS = {
  WELCOME: 'welcome',
  COMANDA_CREADA: 'comanda_creada',
  COMANDA_COCINA: 'comanda_cocina',
  COMANDA_BAR: 'comanda_bar',
  ITEM_ESTADO_ACTUALIZADO: 'item_estado_actualizado',
  ITEM_ESTADO_CAMBIADO_AREA: 'item_estado_cambiado_area',
  ITEM_LISTO: 'item_listo',
  ITEM_LISTO_AREA: 'item_listo_area',
  ITEM_CAMBIADO: 'item_cambiado',
  ITEM_ELIMINADO: 'item_eliminado',
  ESTADO_MESA_ACTUALIZADO: 'estado_mesa_actualizado',
  MESAS_ATENDIDAS_ACTUALIZADAS: 'mesas_atendidas_actualizadas',
  MESAS_EN_CAPTURA_ACTUALIZADAS: 'mesas_en_captura_actualizadas',
  PAGO_PROCESADO: 'pago_procesado',
  PAGO_CONFIRMADO: 'pago_confirmado',
  PAGO_PENDIENTE: 'pago_pendiente',
  PRODUCTO_ACTUALIZADO: 'producto_actualizado',
  SESION_CERRADA: 'sesion_cerrada',
  USUARIO_INACTIVO: 'usuario_inactivo',
  USUARIO_FOTO_ACTUALIZADA: 'usuario_foto_actualizada',
  // Cliente → servidor
  UNIRSE_SALA: 'unirse_sala',
  OBTENER_MESAS_ATENDIDAS: 'obtener_mesas_atendidas',
  OBTENER_MESAS_EN_CAPTURA: 'obtener_mesas_en_captura',
  MESA_INICIAR_CAPTURA: 'mesa:iniciar_captura',
  MESA_TERMINAR_CAPTURA: 'mesa:terminar_captura',
  MESA_INICIAR_ATENCION: 'mesa:iniciar_atencion',
} as const;
export type SocketEvent = (typeof SOCKET_EVENTS)[keyof typeof SOCKET_EVENTS];

export const BUSINESS_TIMEZONE = 'America/Mexico_City';
export const DEFAULT_BUSINESS_NAME = 'RESTAURANTE LA PALMA SOLA';
