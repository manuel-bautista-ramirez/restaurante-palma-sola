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

export const USER_ROLES = {
  ADMIN: 'administrador',
  WAITER: 'mesero',
  CASHIER: 'cajero',
  COOK: 'cocinero',
  BARTENDER: 'barman',
} as const;

// Áreas de preparación de productos (a qué sala de cocina/bar va la comanda)
export const PRODUCT_AREAS = {
  KITCHEN: 'cocina',
  BAR: 'bar',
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

// Orígenes locales permitidos por CORS en desarrollo
export const LOCAL_CORS_ORIGINS = [
  `http://localhost:${PORTS.CLIENT}`,
  `http://localhost:${PORTS.VITE_DEV}`,
  `http://localhost:${PORTS.VITE_DEV_SECONDARY}`,
] as const;
