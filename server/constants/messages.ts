import { ITEM_STATES } from './index.js';

/**
 * Mensajes de dominio centralizados.
 * Las funciones permiten interpolar IDs/nombres sin duplicar literales en services y repositories.
 * OCP: agregar un mensaje nuevo = una entrada aquí, cero cambios en los consumidores.
 */

export const PEDIDO_MESSAGES = {
    EMPTY_ITEMS: 'El pedido debe incluir al menos un producto.',
    NOT_FOUND: (id: number) => `El pedido #${id} no fue encontrado.`,
    NOT_FOUND_SIMPLE: (id: number) => `El pedido #${id} no existe.`,
    MESA_NOT_FOUND: (id: number) => `La mesa con ID ${id} no existe.`,
    ITEM_NOT_FOUND: (itemId: number, pedidoId: number) => `Ítem #${itemId} no encontrado en el pedido #${pedidoId}.`,
    ITEM_NOT_IN_PEDIDO: (itemId: number, pedidoId: number) => `El ítem #${itemId} no pertenece al pedido #${pedidoId}.`,
    ITEM_NOT_EXISTS_IN_PEDIDO: (itemId: number, pedidoId: number) => `El ítem #${itemId} no existe en el pedido #${pedidoId}.`,
    ITEM_STATE_UPDATE_FAILED: 'No se pudo actualizar el estado del ítem.',
    ITEM_DELIVER_FAILED: 'No se pudo marcar el ítem como entregado.',
    ITEM_DELIVERY_STATE: (current: string) =>
        `El ítem debe estar en estado '${ITEM_STATES.READY}' o '${ITEM_STATES.IN_DELIVERY}' para poder entregarlo. Estado actual: '${current}'.`,
    CANNOT_DELETE_ITEM: (nombre: string | undefined, estado: string) =>
        `No se puede eliminar el producto "${nombre}" porque ya se encuentra en estado '${estado}' (solo se puede eliminar antes de iniciar su preparación).`,
    CANNOT_DELETE_ITEM_NO_NAME: (estado: string) =>
        `No se puede eliminar el producto porque ya se encuentra en estado '${estado}' (solo se puede eliminar antes de iniciar su preparación).`,
    CANNOT_CHANGE_ITEM: (nombre: string | undefined, estado: string) =>
        `No se puede cambiar el platillo "${nombre}" porque ya se encuentra en estado '${estado}' (solo se puede cambiar antes de iniciar su preparación).`,
    CANNOT_CHANGE_ITEM_NO_NAME: (estado: string) =>
        `No se puede cambiar el platillo porque ya se encuentra en estado '${estado}' (solo se puede cambiar antes de iniciar su preparación).`,
    MUST_USE_MARK_DELIVERED: () => `Use marcarEntregado() para establecer el estado '${ITEM_STATES.DELIVERED}'.`,
    ALREADY_CANCELLED: 'El pedido ya está cancelado.',
    CANNOT_CANCEL_PAID: 'No se puede cancelar un pedido cuya cuenta ya ha sido pagada/liquidada.',
    ITEM_DELETED: (nombre: string | undefined) => `"${nombre}" eliminado del pedido.`,
    ITEM_CHANGED: (nombre: string | undefined) => `Platillo cambiado exitosamente por "${nombre}".`,
    CANCELLED_SUCCESS: (id: number) => `Pedido #${id} cancelado exitosamente.`,
    CREATED: 'Pedido creado exitosamente',
    ITEM_STATE_UPDATED: 'Estado de ítem actualizado correctamente.',
    ITEM_DELIVERED: 'Ítem marcado como entregado.',
} as const;

export const PRODUCTO_MESSAGES = {
    NOT_FOUND: 'Producto no encontrado.',
    NOT_FOUND_INVENTARIO: 'Producto no encontrado en inventario.',
    REQUIRED_FIELDS: 'Campos requeridos: categoria_id, codigo, nombre, precio, area.',
    DUPLICATE_CODE: 'Ya existe un producto con ese código.',
    DUPLICATE_CODE_OTHER: 'Ya existe otro producto con ese código.',
    PRODUCT_NOT_FOUND_BY_ID: (id: number) => `Producto con ID ${id} no existe.`,
    PRODUCT_NOT_AVAILABLE: (nombre: string) => `El producto "${nombre}" no está disponible.`,
    PLATILLO_NOT_AVAILABLE: (nombre: string) => `El platillo "${nombre}" no está disponible.`,
    CATEGORIA_NAME_REQUIRED: 'El nombre de la categoría es obligatorio.',
    DUPLICATE_CATEGORY: 'Ya existe una categoría con ese nombre.',
    DELETE_OK: 'Producto eliminado correctamente.',
    CREATED: 'Producto creado exitosamente',
    UPDATED: 'Producto actualizado exitosamente.',
    CATEGORY_CREATED: 'Categoría creada exitosamente.',
} as const;

export const INVENTARIO_MESSAGES = {
    // Alias de PRODUCTO_MESSAGES: mismo texto, dominio de inventario
    PRODUCTO_NOT_FOUND: PRODUCTO_MESSAGES.NOT_FOUND,
    NOT_FOUND_INVENTORY: PRODUCTO_MESSAGES.NOT_FOUND_INVENTARIO,
    INVENTORY_NOT_FOUND: (productoId: number) => `Inventario del producto con ID ${productoId} no encontrado.`,
    QUANTITY_POSITIVE: 'La cantidad debe ser mayor a 0.',
    INVALID_TYPE: (tiposValidos: string) => `Tipo inválido. Válidos: ${tiposValidos}`,
    QUANTITY_AND_REASON_REQUIRED: 'Cantidad y motivo son requeridos.',
} as const;

export const ALMACEN_MESSAGES = {
    INVALID_INSUMO_ID: 'ID de insumo inválido.',
    INSUMO_NOT_FOUND: 'Insumo no encontrado.',
    INVALID_MOVEMENT_TYPE: 'Tipo de movimiento inválido.',
    QUANTITY_POSITIVE: 'La cantidad debe ser un número positivo.',
    INSUMO_NAME_REQUIRED: 'El nombre del insumo es obligatorio.',
    INVALID_CATEGORY: (categoriasValidas: string) => `La categoría debe ser: ${categoriasValidas}.`,
} as const;

export const MESA_MESSAGES = {
    NOT_FOUND: (id: number) => `Mesa con ID ${id} no encontrada.`,
    DUPLICATE_NUMBER: (numero: number) => `Ya existe una mesa con el número ${numero}.`,
    ONLY_EDIT_WHEN_AVAILABLE: 'Solo se pueden editar mesas que estén en estado "disponible".',
    UPDATE_FAILED: 'No se pudo actualizar la mesa.',
    CANNOT_FOS_RESERVED: 'No se puede poner fuera de servicio una mesa reservada. Primero libere la reserva.',
    CANNOT_RESERVE_FOS: 'No se puede reservar una mesa fuera de servicio. Primero actívela.',
    CANNOT_RESERVE_OR_FOS_OPEN_ACCOUNT: 'La mesa tiene una cuenta o pedido abierto. Cobre la cuenta o cancele el pedido antes de reservarla o ponerla fuera de servicio.',
    STATE_UPDATE_FAILED: 'No se pudo actualizar el estado de la mesa.',
    ONLY_DELETE_WHEN_AVAILABLE: 'Solo se pueden eliminar mesas que estén en estado "disponible".',
    CREATED: 'Mesa creada exitosamente',
    UPDATED: 'Mesa actualizada exitosamente',
    STATE_UPDATED: 'Estado de mesa actualizado',
} as const;

export const CUENTA_MESSAGES = {
    REQUIRED_FIELDS: 'mesa_id y pedido_id son requeridos.',
    NOT_FOUND: 'Cuenta no encontrada.',
    ACTIVE_NOT_FOUND: 'No hay cuenta activa para esta mesa.',
    PRECUENTA_GENERATED: 'Pre-cuenta generada',
} as const;

export const PAGO_MESSAGES = {
    CUENTA_NOT_FOUND: (cuentaId: number) => `La cuenta #${cuentaId} no existe.`,
    CUENTA_NOT_FOUND_SIMPLE: CUENTA_MESSAGES.NOT_FOUND,
    AT_LEAST_ONE_METHOD: 'Debe registrar al menos un método de pago.',
    ACCOUNT_IN_PROCESS: 'Esta cuenta ya está siendo procesada o ha sido liquidada.',
    NOT_PENDING_CONFIRMATION: 'La cuenta no está pendiente de confirmación.',
    NOT_PENDING_CONFIRMATION_SIMPLE: 'La cuenta no está en estado pendiente de confirmación',
    ALREADY_SETTLED: 'Esta cuenta ya ha sido liquidada previamente.',
    UNDERPAY: (suma: number, total: number) =>
        `El monto total abonado ($${suma.toFixed(2)}) no cubre el saldo de la cuenta ($${total.toFixed(2)}).`,
    OVERPAY: (suma: number, total: number) =>
        `El monto total abonado ($${suma.toFixed(2)}) excede el total de la cuenta ($${total.toFixed(2)}). Ajuste los montos divididos.`,
    PROCESSED_PENDING: 'Pago procesado exitosamente. Por favor entregue el dinero a caja.',
    CONFIRMED: 'Pago confirmado exitosamente',
    PROCESSED: 'Pago procesado exitosamente',
} as const;

export const AUTH_MESSAGES = {
    INVALID_ROLE: (rolesValidos: string) => `Rol inválido. Roles válidos: ${rolesValidos}`,
    LOGIN_RATE_LIMIT: 'Demasiados intentos de inicio de sesión. Por favor, intente de nuevo en 15 minutos.',
    USERNAME_IN_USE: 'El nombre de usuario ya está en uso.',
    CANNOT_REMOVE_OWN_ADMIN: 'No puedes quitarte el rol de administrador ni desactivar tu propia cuenta.',
    CANNOT_DELETE_OWN_ADMIN: 'No puedes eliminar tu propia cuenta de administrador.',
    ACCESS_DENIED_ROLES: (roles: string) => `Acceso denegado. Se requiere uno de los roles: ${roles}`,
    // Validaciones de entrada (BAD_REQUEST)
    LOGIN_REQUIRED: 'Usuario y contraseña son requeridos.',
    REGISTER_REQUIRED: 'Todos los campos son requeridos.',
    NAME_INVALID: 'Nombre inválido. Debe tener entre 2 y 100 caracteres.',
    PHOTO_URL_INVALID: 'URL de foto inválida.',
    PHOTO_NOT_BASE64: 'La foto debe ser una imagen en formato base64.',
    PHOTO_TOO_LARGE: 'La imagen es muy grande. Máximo 4MB.',
    INVALID_USER_ID: 'ID de usuario inválido.',
    USER_NO_PHOTO: 'El usuario no tiene foto de perfil.',
    PHOTO_FORMAT_INVALID: 'Formato de foto no válido.',
    INVALID_USER_DATA: 'Datos de usuario inválidos.',
    // Respuestas de éxito
    LOGIN_SUCCESS: 'Inicio de sesión exitoso',
    REGISTER_SUCCESS: 'Usuario registrado exitosamente',
    PROFILE_UPDATED: 'Perfil actualizado correctamente.',
    PHOTO_UPDATED: 'Foto de perfil actualizada correctamente.',
    LOGOUT_SUCCESS: 'Sesión cerrada exitosamente.',
    USER_UPDATED: 'Usuario actualizado correctamente.',
    USER_SOFT_DELETED: 'El usuario cuenta con registros históricos asociados (pedidos o ventas). Ha sido desactivado del sistema en lugar de eliminarse por completo para preservar el historial.',
    USER_DELETED: 'Usuario eliminado correctamente.',
} as const;

export const SOCKET_MESSAGES = {
    AUTH_REQUIRED: 'Autenticación requerida',
    TOKEN_INVALID_OR_EXPIRED: 'Token inválido o sesión expirada',
    AUTH_ERROR: 'Error de autenticación',
} as const;

export const PRINT_MESSAGES = {
    INVALID_TICKET_DATA: 'Datos del ticket inválidos o incompletos.',
    INVALID_PRINTER_NAME: 'Nombre de impresora inválido o no seguro.',
    NO_PRINTER_AVAILABLE: 'No se encontró ninguna impresora disponible.',
    PRINTER_ERROR: (err: unknown) => `Error de impresora: ${err}`,
    PRINT_OK: (folio: string, printerName: string) => `Ticket ${folio} impreso correctamente en "${printerName}"`,
    UNEXPECTED_RESPONSE: (out: string) => `Respuesta inesperada: ${out}`,
    UNKNOWN_ERROR: 'Error desconocido al imprimir.',
    LIST_ERROR: 'Error al obtener impresoras',
    INTERNAL_ERROR: 'Error interno al imprimir.',
} as const;

export const BACKUP_MESSAGES = {
    INVALID_FILE: 'El archivo no es un respaldo válido.',
    WRONG_FORMAT: 'El archivo no corresponde a un respaldo de La Palma Sola.',
    INCOMPATIBLE_VERSION: 'La versión del respaldo no es compatible con este sistema.',
    NO_TABLES: 'El respaldo no contiene tablas.',
    DAMAGED_TABLE: (name: string) => `La tabla "${name}" del respaldo está dañada.`,
    NO_USERS: 'El respaldo no contiene usuarios; restaurarlo dejaría el sistema sin acceso.',
    WRITE_FAILED: 'El respaldo no se pudo escribir correctamente en disco.',
    INVALID_FILENAME: 'Nombre de archivo inválido.',
    NOT_FOUND: 'El respaldo no existe.',
    DAMAGED_FILE: 'El archivo de respaldo está dañado.',
    INVALID_BACKUP_FILE: 'El archivo no es un respaldo válido (se esperaba JSON o SQL).',
    BROKEN_REFERENCES: (count: number) => `El respaldo tiene ${count} referencia(s) rotas entre tablas. No se aplicó ningún cambio.`,
    RESTORE_OK: 'Respaldo restaurado correctamente.',
    DELETE_OK: 'Respaldo eliminado.',
} as const;

export const VENTA_MESSAGES = {
    TICKET_NOT_FOUND: (id: number | string) => `No se encontró el ticket de venta con folio/ID #${id}`,
} as const;

export const CONFIG_MESSAGES = {
    UPDATE_FAILED: 'No se pudo actualizar la configuración.',
    UPDATED: 'Configuración actualizada exitosamente.',
    JWT_SECRET_MISSING: '[Auth] JWT_SECRET no está definido en las variables de entorno. El servidor no puede arrancar sin él.',
} as const;

export const VALIDATION_MESSAGES = {
    INVALID_DATA: 'Error en la validación de los datos enviados',
    // Números e IDs
    CANTIDAD_NUMERICA: 'La cantidad debe ser numérica',
    CANTIDAD_NUMERO: 'La cantidad debe ser un número',
    CANTIDAD_ENTERA: 'La cantidad debe ser un número entero',
    CANTIDAD_MAYOR_CERO: 'La cantidad debe ser mayor a 0',
    CANTIDAD_MAX_100K: 'La cantidad máxima es 100,000',
    CANTIDAD_MIN_1: 'La cantidad mínima es 1',
    CANTIDAD_MAX_50: 'La cantidad máxima es 50',
    MONTO_NUMERICO: 'El monto debe ser numérico',
    MONTO_MAYOR_CERO: 'El monto debe ser mayor a 0',
    MONTO_MAX: 'El monto máximo es 999,999.99',
    PRECIO_NUMERICO: 'El precio debe ser numérico',
    PRECIO_MAYOR_CERO: 'El precio debe ser mayor a 0',
    PRECIO_MAX: 'El precio máximo es 999,999.99',
    ID_CUENTA_NUMERICO: 'El ID de la cuenta debe ser numérico',
    ID_CUENTA_POSITIVO: 'El ID de la cuenta debe ser positivo',
    ID_PRODUCTO_NUMERICO: 'El ID del producto debe ser numérico',
    ID_PRODUCTO_POSITIVO: 'El ID del producto debe ser positivo',
    ID_MESA_NUMERICO: 'El ID de la mesa debe ser numérico',
    ID_MESA_POSITIVO: 'El ID de la mesa debe ser positivo',
    ID_CATEGORIA_NUMERICO: 'El ID de la categoría debe ser numérico',
    ID_CATEGORIA_POSITIVO: 'El ID de la categoría debe ser positivo',
    // Textos
    CODIGO_REQUERIDO: 'El código es requerido',
    CODIGO_MAX_50: 'El código no puede exceder 50 caracteres',
    NOMBRE_MIN_2: 'El nombre debe tener al menos 2 caracteres',
    NOMBRE_MAX_100: 'El nombre no puede exceder 100 caracteres',
    NOMBRE_MAX_50: 'El nombre no puede exceder 50 caracteres',
    DESCRIPCION_MAX_500: 'La descripción no puede exceder 500 caracteres',
    OBSERVACIONES_MAX_500: 'Las observaciones no pueden exceder 500 caracteres',
    MOTIVO_MAX_500: 'El motivo no puede exceder 500 caracteres',
    REFERENCIA_MAX_100: 'La referencia no puede exceder 100 caracteres',
    EXISTENCIA_MAX_100K: 'La existencia máxima es 100,000',
    EXISTENCIA_MIN_MAX_100K: 'La existencia mínima no puede exceder 100,000',
    INGREDIENTES_MAX_20: 'Máximo 20 ingredientes',
    GUARNICIONES_MAX_10: 'Máximo 10 guarniciones',
    // Colecciones y enums
    UNO_DE: (campo: string, valores: string) => `${campo} debe ser: ${valores}`,
    MIN_1_ITEM_PEDIDO: 'Debe incluir al menos un producto en la comanda',
    MAX_100_ITEMS: 'Máximo 100 ítems por pedido',
    MIN_1_PAGO: 'Debe registrar al menos un método de pago',
    MAX_10_PAGOS: 'Máximo 10 métodos de pago por cuenta',
} as const;

/** Nombres de respaldo cuando el usuario asociado no tiene nombre registrado. */
export const FALLBACK_NAMES = {
    CAJERO: 'Cajero',
    MESERO: 'Mesero',
    NOT_AVAILABLE: 'N/A',
} as const;
