// Constantes centralizadas para evitar magic strings
// y mantener consistencia en toda la aplicación

export const HTTP_STATUS = {
  OK: 200,
  CREATED: 201,
  BAD_REQUEST: 400,
  UNAUTHORIZED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  INTERNAL_SERVER_ERROR: 500,
  SERVICE_UNAVAILABLE: 503,
} as const;

export const RESPONSE_STATUS = {
  SUCCESS: 'success',
  ERROR: 'error',
} as const;

export const ERROR_CODES = {
  // Códigos de MySQL
  ER_DUP_ENTRY: 'ER_DUP_ENTRY',
  ER_NO_REFERENCED_ROW_2: 'ER_NO_REFERENCED_ROW_2',
  ER_ROW_IS_REFERENCED_2: 'ER_ROW_IS_REFERENCED_2',
  ECONNREFUSED: 'ECONNREFUSED',
  ER_DATA_TOO_LONG: 'ER_DATA_TOO_LONG',
  
  // Códigos de SQLite
  SQLITE_CONSTRAINT: 'SQLITE_CONSTRAINT',
  
  // Códigos personalizados
  VALIDATION_ERROR: 'VALIDATION_ERROR',
  AUTH_ERROR: 'AUTH_ERROR',
  NOT_FOUND_ERROR: 'NOT_FOUND_ERROR',
  CONFLICT_ERROR: 'CONFLICT_ERROR',
} as const;

export const ERROR_MESSAGES = {
  // Mensajes genéricos
  INTERNAL_SERVER_ERROR: 'Error interno del servidor.',
  BAD_REQUEST: 'Solicitud inválida.',
  UNAUTHORIZED: 'No autorizado.',
  FORBIDDEN: 'Acceso denegado.',
  NOT_FOUND: 'Recurso no encontrado.',
  CONFLICT: 'Conflicto con el estado actual del recurso.',
  VALIDATION_ERROR: 'Error de validación de datos',
  
  // Mensajes específicos de base de datos
  DUPLICATE_ENTRY: 'El registro ya existe o viola una restricción de unicidad.',
  FOREIGN_KEY_VIOLATION: 'Uno de los recursos relacionados (clave foránea) no existe.',
  REFERENCED_RECORD: 'No es posible eliminar o modificar el registro porque tiene otros datos asociados.',
  DATABASE_UNAVAILABLE: 'El servicio de base de datos no se encuentra disponible temporalmente.',
  DATA_TOO_LONG: 'Uno de los campos supera la longitud máxima permitida.',
  
  // Mensajes de autenticación
  INVALID_CREDENTIALS: 'Credenciales inválidas.',
  USER_DISABLED: 'Usuario desactivado. Contacte al administrador.',
  USER_NOT_FOUND: 'Usuario no encontrado.',
  TOKEN_MISSING: 'Acceso denegado. Token no proporcionado.',
  TOKEN_INVALID: 'Token inválido, expirado o usuario inactivo.',
  TOKEN_EXPIRED: 'Token inválido o expirado.',
} as const;

export const COOKIE_NAMES = {
  AUTH_TOKEN: 'token',
} as const;

export const IDEMPOTENCY_MESSAGES = {
  IN_FLIGHT: 'Una operación idéntica con esta clave de idempotencia aún está en proceso.',
} as const;

export const USER_ROLES = {
  ADMIN: 'administrador',
  WAITER: 'mesero',
  CASHIER: 'cajero',
  COOK: 'cocinero',
  BARTENDER: 'barman',
} as const;
export type UserRole = (typeof USER_ROLES)[keyof typeof USER_ROLES];

// Áreas de preparación de productos (a qué sala de cocina/bar va la comanda).
// 'both' no existe: la BD (CHECK), el KDS (match exacto) y la UI solo soportan cocina/bar.
export const PRODUCT_AREAS = {
  KITCHEN: 'cocina',
  BAR: 'bar',
} as const;
export type ProductArea = (typeof PRODUCT_AREAS)[keyof typeof PRODUCT_AREAS];

// Estados del ciclo de vida de una mesa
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

// Estados de un ítem dentro de un pedido (comanda).
// 'eliminado' no es un estado persistido: los ítems se borran de la BD;
// solo aparece como valor de evento en tiempo real.
export const ITEM_STATES = {
  PENDING: 'pendiente',
  IN_PREPARATION: 'en_preparacion',
  READY: 'listo',
  IN_DELIVERY: 'en_entrega',
  SERVED: 'servido',
  DELIVERED: 'entregado',
} as const;
export type ItemState = (typeof ITEM_STATES)[keyof typeof ITEM_STATES];

// Valores de `estado` emitidos por WebSocket cuando un ítem se elimina o se
// cambia por otro platillo. No son estados persistidos en BD: solo existen en
// el evento `item_estado_actualizado` para que el cliente distinga la acción.
export const ITEM_EVENT_STATES = {
  ELIMINADO: 'eliminado',
  CAMBIADO: 'cambiado',
} as const;
export type ItemEventState = (typeof ITEM_EVENT_STATES)[keyof typeof ITEM_EVENT_STATES];

// Estados de un pedido completo (espejan el ciclo del ítem + cancelación)
export const PEDIDO_STATES = {
  PENDING: 'pendiente',
  IN_PREPARATION: 'en_preparacion',
  READY: 'listo',
  SERVED: 'servido',
  CANCELLED: 'cancelado',
} as const;
export type PedidoState = (typeof PEDIDO_STATES)[keyof typeof PEDIDO_STATES];

// Estados de una cuenta (pre-cuenta / cuenta por cobrar)
export const CUENTA_STATES = {
  OPEN: 'abierta',
  PRE_BILL: 'pre_cuenta',
  PENDING_CONFIRMATION: 'pendiente_confirmacion',
  PAID: 'pagada',
} as const;
export type CuentaState = (typeof CUENTA_STATES)[keyof typeof CUENTA_STATES];

// Métodos de pago aceptados
export const PAYMENT_METHODS = {
  CASH: 'efectivo',
  CARD: 'tarjeta',
  TRANSFER: 'transferencia',
} as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[keyof typeof PAYMENT_METHODS];

// Periodos válidos para consultar ventas
export const VENTA_PERIODOS = ['hoy', 'ayer', 'semana', 'mes', 'todos', 'custom'] as const;
export type VentaPeriodo = (typeof VENTA_PERIODOS)[number];

// Periodos válidos para reportes agregados
export const REPORTE_PERIODOS = ['dia', 'semana', 'quincena', 'mes'] as const;
export type ReportePeriodo = (typeof REPORTE_PERIODOS)[number];

// Categorías de insumos de almacén
export const ALMACEN_CATEGORIAS = {
  COLD: 'frio',
  ROOM_TEMP: 'tiempo',
} as const;
export type AlmacenCategoria = (typeof ALMACEN_CATEGORIAS)[keyof typeof ALMACEN_CATEGORIAS];

// Unidad de medida por defecto para insumos de almacén
export const ALMACEN_DEFAULT_UNIDAD = 'unidades';

// Etiquetas visibles de las categorías de almacén
export const ALMACEN_CATEGORIA_ETIQUETAS: Record<AlmacenCategoria, string> = {
  [ALMACEN_CATEGORIAS.COLD]: 'FRÍO',
  [ALMACEN_CATEGORIAS.ROOM_TEMP]: 'AL TIEMPO',
};

// Motivos por defecto registrados en movimientos de inventario
export const INVENTARIO_MOTIVOS = {
  RESTOCK_MANUAL: 'Restock manual',
  VENTA_AUTOMATICA: 'Venta automática',
  VENTA_LIQUIDADA: (cuentaId: number) => `Venta liquidada - Cuenta #${cuentaId}`,
} as const;

// Tipos de movimiento en almacén
export const ALMACEN_MOVIMIENTOS = {
  ENTRY: 'entrada',
  EXIT: 'salida',
  WASTE: 'merma',
  ADJUSTMENT: 'ajuste',
} as const;
export type AlmacenMovimiento = (typeof ALMACEN_MOVIMIENTOS)[keyof typeof ALMACEN_MOVIMIENTOS];

// Tipos de ajuste en inventario de productos
export const INVENTARIO_TIPOS = {
  ENTRY: 'entrada',
  SALE_EXIT: 'salida_venta',
  WASTE_EXIT: 'salida_merma',
  ADJUSTMENT: 'ajuste',
} as const;
export type InventarioTipo = (typeof INVENTARIO_TIPOS)[keyof typeof INVENTARIO_TIPOS];

// Subconjunto permitido para ajustes manuales de inventario
export type AjusteInventarioTipo = typeof INVENTARIO_TIPOS.WASTE_EXIT | typeof INVENTARIO_TIPOS.ADJUSTMENT;

// Estado de stock calculado (almacén e inventario de menú)
export const STOCK_STATES = {
  AVAILABLE: 'disponible',
  LOW: 'bajo',
  OUT: 'agotado',
} as const;
export type StockState = (typeof STOCK_STATES)[keyof typeof STOCK_STATES];

// Origen de un movimiento de inventario en el reporte unificado
export const INVENTARIO_ORIGEN = {
  MENU: 'menu',
  ALMACEN: 'almacen',
} as const;
export type InventarioOrigen = (typeof INVENTARIO_ORIGEN)[keyof typeof INVENTARIO_ORIGEN];

// Tolerancias monetarias para validación de pagos (en pesos)
export const PAYMENT_TOLERANCE = {
  UNDERPAY: 0.01,
  OVERPAY: 0.05,
} as const;

// Salas de Socket.IO. Los nombres coinciden con los valores de USER_ROLES
// porque socket.join(rol) une al cliente a una sala con el nombre de su rol.
export const SOCKET_ROOMS = {
  COOK: USER_ROLES.COOK,
  BARTENDER: USER_ROLES.BARTENDER,
  WAITER: USER_ROLES.WAITER,
  ADMIN: USER_ROLES.ADMIN,
} as const;

export const PORTS = {
  CLIENT: 3000,
  API: 3001,
  VITE_DEV: 5173,
  VITE_DEV_SECONDARY: 5174,
} as const;

// Zona horaria del negocio (tickets, reportes)
export const BUSINESS_TIMEZONE = 'America/Mexico_City';

// Nombre comercial por defecto cuando no hay configuración en BD
export const DEFAULT_BUSINESS_NAME = 'RESTAURANTE LA PALMA SOLA';

// Prefijo de sala personal en Socket.IO (user_<id>)
export const SOCKET_USER_PREFIX = 'user_';

// Valores por defecto del dominio de respaldos
export const BACKUP_DEFAULTS = {
  MAX_SIZE: '100mb',
  EXPORT_LABEL: 'Descarga manual',
  FILE_PREFIX: 'respaldo',
} as const;

// Orígenes locales permitidos por CORS en desarrollo
export const LOCAL_CORS_ORIGINS = [
  `http://localhost:${PORTS.CLIENT}`,
  `http://localhost:${PORTS.VITE_DEV}`,
  `http://localhost:${PORTS.VITE_DEV_SECONDARY}`,
] as const;

export * from "./messages.js";
