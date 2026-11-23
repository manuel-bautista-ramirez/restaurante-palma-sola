import type {
  AlmacenCategoria,
  AlmacenMovimiento,
  AjusteInventarioTipo,
  CuentaState,
  InventarioOrigen,
  InventarioTipo,
  ItemState,
  MesaState,
  PaymentMethod,
  ProductArea,
  StockState,
  UserRole,
} from '@/constants/domain';

const getApiUrl = () => {
  if (typeof window !== 'undefined') {
    // Detectar si estamos accediendo desde la red (no localhost)
    const hostname = window.location.hostname;
    if (hostname !== 'localhost' && hostname !== '127.0.0.1') {
      // Si accedemos desde la red, usar la IP del backend directamente
      return `http://${hostname}:3001/api`;
    }
    // Si es localhost, usar el rewrite de Next.js
    return '/api';
  }
  return (typeof process !== 'undefined' && process.env.NEXT_PUBLIC_API_URL) || '/api';
}
const API_URL = getApiUrl();

// Todas las llamadas a la API envían la cookie httpOnly de sesión.
// 'include' es necesario cuando el frontend y la API están en puertos/orígenes distintos.
// Contador de reintentos por endpoint para evitar loops infinitos
const retryCounters = new Map<string, number>();
const MAX_RETRIES = 3;
const RETRY_DELAY = 2000; // 2 segundos

const apiFetch = async (input: RequestInfo | URL, init?: RequestInit, retryCount = 0): Promise<Response> => {
  const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url;
  const response = await fetch(input, { credentials: 'include', ...init });

  // Manejo específico para rate limiting (429)
  if (response.status === 429 && retryCount < MAX_RETRIES) {
    const currentRetries = retryCounters.get(url) || 0;
    if (currentRetries < MAX_RETRIES) {
      retryCounters.set(url, currentRetries + 1);
      // Esperar con backoff exponencial
      const delay = RETRY_DELAY * Math.pow(2, currentRetries);
      await new Promise(resolve => setTimeout(resolve, delay));
      console.warn(`Rate limit alcanzado. Reintentando (${currentRetries + 1}/${MAX_RETRIES}) en ${delay}ms...`);
      return apiFetch(input, init, retryCount + 1);
    } else {
      // Limpiar contador después de máximo reintentos
      retryCounters.delete(url);
    }
  } else if (response.status !== 429) {
    // Limpiar contador en respuestas exitosas o otros errores
    retryCounters.delete(url);
  }

  return response;
};

export interface LoginRequest {
  usuario: string;
  password: string;
}

export interface UserInfo {
  id: number;
  nombre: string;
  usuario: string;
  rol: UserRole;
  foto_url?: string | null;
}

export interface LoginResponse {
  message: string;
  user: UserInfo;
}

export interface AdminUser extends UserInfo {
  activo: boolean;
  tiene_foto?: boolean;
  fecha_creacion: string;
}

export interface Mesa {
  id: number;
  numero: number;
  capacidad: number;
  zona: string | null;
  estado: MesaState;
  cliente_reserva: string | null;
}

export interface ModificadoresProducto {
  permite_doble_guarnicion?: boolean;
  precio_doble_guarnicion?: number;
  permite_quitar_ingredientes?: boolean;
  permite_cambios?: boolean;
  [key: string]: any;
}

export interface Categoria {
  id: number;
  nombre: string;
  descripcion?: string | null;
  activa?: number | boolean;
}

export interface Producto {
  id: number;
  categoria_id: number;
  categoria_nombre?: string;
  codigo: string;
  nombre: string;
  descripcion?: string;
  precio: number;
  area: ProductArea;
  disponible: boolean | number;
  controla_inventario?: boolean | number;
  stock?: number;
  stock_minimo?: number;
  ingredientes?: string[] | string;
  guarniciones?: string[] | string;
  modificadores?: ModificadoresProducto | string;
  imagen_url?: string;
}

export interface CreateProductoInput {
  categoria_id: number;
  codigo: string;
  nombre: string;
  descripcion?: string;
  precio: number;
  area: ProductArea;
  disponible?: boolean;
  controla_inventario?: boolean;
  stock?: number;
  stock_minimo?: number;
  ingredientes?: string[];
  guarniciones?: string[];
  modificadores?: ModificadoresProducto;
}

export interface ItemComandaInput {
  producto_id: number;
  cantidad: number;
  observaciones?: string | null;
}

export interface DetallePedido {
  id: number;
  pedido_id: number;
  producto_id: number;
  producto_nombre: string;
  codigo: string;
  area: ProductArea;
  cantidad: number;
  precio_unitario: number;
  observaciones?: string | null;
  estado_item: ItemState;
  fecha_inicio_preparacion?: string | null;
  fecha_servido?: string | null;
  fecha_listo?: string | null;
}

export interface Pedido {
  id: number;
  mesa_id: number;
  mesa_numero: number;
  mesa_zona?: string | null;
  mesero_id: number;
  mesero_nombre: string;
  mesa_mesero_id?: number | null;
  mesa_mesero_nombre?: string | null;
  cuenta_estado?: string;
  estado: string;
  fecha_creacion: string;
  items: DetallePedido[];
}

export interface CuentaItem {
  id: number;
  producto_nombre: string;
  cantidad: number;
  precio_unitario: number;
  estado_item?: ItemState;
  observaciones?: string | null;
}

export interface Cuenta {
  cuenta_id: number;
  mesa_id: number;
  mesa_numero: number;
  mesa_zona?: string | null;
  pedido_ids: string;
  subtotal: number;
  descuento: number;
  total: number;
  estado: CuentaState | string;
  mesero_id?: number;
  mesero_nombre?: string;
  cajero_nombre?: string;
  items?: CuentaItem[];
}

export interface ItemPagoInput {
  metodo_pago: PaymentMethod;
  monto: number;
  efectivo_recibido?: number;
  referencia?: string;
}

export interface InventarioItem {
  id: number;
  producto_id: number;
  existencia_actual: number;
  existencia_minima: number;
  ultima_actualizacion: string;
  producto_nombre: string;
  codigo: string;
  precio: number;
  area: ProductArea;
  categoria_nombre: string;
  estado_stock: StockState;
}

export interface InsumoAlmacen {
  id: number;
  nombre: string;
  categoria: AlmacenCategoria;
  unidad_medida: string;
  stock_actual: number;
  stock_minimo: number;
  costo_unitario: number;
  ubicacion?: string;
  notas?: string;
  estado_stock: StockState;
  fecha_actualizacion: string;
  fecha_creacion: string;
}

export interface MovimientoInventario {
  id: number;
  inventario_id?: number | null;
  insumo_id?: number | null;
  origen?: InventarioOrigen;
  tipo_movimiento: InventarioTipo | AlmacenMovimiento;
  cantidad: number;
  unidad_medida?: string;
  motivo?: string;
  fecha: string;
  producto_id?: number | null;
  producto_nombre: string;
  codigo: string;
}

export interface VentaItem {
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

export interface VentaPago {
  id: number;
  cuenta_id: number;
  cajero_id: number;
  cajero_nombre?: string;
  // Incluye valores legacy persistidos en BD además de los métodos actuales
  metodo_pago: PaymentMethod | 'tarjeta_credito' | 'tarjeta_debito';
  monto: number;
  efectivo_recibido: number;
  cambio: number;
  referencia?: string | null;
  fecha_pago: string;
}

export interface VentaTicket {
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
  fecha_apertura: string;
  fecha_cierre: string;
  mesero_id?: number | null;
  mesero_nombre?: string | null;
  cajero_id?: number | null;
  cajero_nombre?: string | null;
  pagos: VentaPago[];
  items: VentaItem[];
}

export interface VentasDia {
  fecha: string;
  total_ventas: number;
  total_cuentas: number;
  total_comandas: number;
  total_platillos: number;
  ventas_efectivo: number;
}

export interface ReporteVentasPeriodo {
  datos: VentasDia[];
  resumen: {
    total_ventas: number;
    total_cuentas: number;
    total_comandas: number;
    total_platillos: number;
  } & Record<string, unknown>;
}

export interface VentaPorMetodo {
  metodo_pago: string;
  cantidad_transacciones: number;
  total: number;
}

export interface TopProducto {
  id: number;
  nombre: string;
  categoria: string;
  area: string;
  total_vendidos: number;
}

export interface VentasResumen {
  totalVentas: number;
  totalMonto: number;
  ticketPromedio: number;
  totalEfectivo: number;
  totalTarjeta: number;
  totalTransferencia: number;
}

export interface VentasResponse {
  ventas: VentaTicket[];
  resumen: VentasResumen;
}

export type PeriodoReporte = 'dia' | 'semana' | 'quincena' | 'mes';

export interface FiltrosVentas {
  periodo?: 'hoy' | 'ayer' | 'semana' | 'mes' | 'todos';
  fechaInicio?: string;
  fechaFin?: string;
  mesaId?: number;
  cajeroId?: number;
  metodoPago?: string;
  search?: string;
  limit?: number;
  offset?: number;
}

export interface BackupFileInfo {
  file: string;
  size: number;
  createdAt: string;
  label?: string;
  tables: number;
  rows: number;
}

export interface BackupPreview {
  createdAt: string;
  engine: 'sqlite' | 'mysql';
  label?: string;
  tables: { name: string; rows: number }[];
  totalRows: number;
}

export interface BackupRestoreResult {
  message: string;
  restoredTables: number;
  skippedTables: string[];
  insertedRows: number;
}

export function isNetworkOrServerError(error: unknown): boolean {
  if (!error) return false;
  if (typeof navigator !== 'undefined' && !navigator.onLine) return true;
  const message =
    error instanceof Error
      ? error.message
      : typeof error === 'string'
      ? error
      : (error as any)?.message || '';

  const lower = String(message).toLowerCase();
  return (
    lower.includes('failed to fetch') ||
    lower.includes('networkerror') ||
    lower.includes('network error') ||
    lower.includes('load failed') ||
    lower.includes('fetch failed') ||
    lower.includes('err_connection_refused') ||
    lower.includes('connection refused') ||
    lower.includes('econnrefused') ||
    lower.includes('socket hang up') ||
    lower.includes('servidor no está disponible') ||
    lower.includes('no se pudo conectar con el servidor') ||
    lower.includes('servidor backend esté corriendo')
  );
}

function handleApiError(response: Response, data: any, fallback: string): never {
  // El servidor usa { error: '...' } en 401/403 y { message: '...' } en otros errores
  const message = data?.message || data?.error || fallback;

  // Logging para debugging
  console.error(`API Error ${response.status}:`, message, data);

  // Rate limiting (429) - no redirigir, solo informar
  if (response.status === 429) {
    throw new Error(`${message}. Por favor, espere unos momentos antes de intentar nuevamente.`);
  }

  // Sesión expirada o token inválido → limpiar y redirigir al login
  if (response.status === 401 || response.status === 403) {
    if (typeof window !== 'undefined') {
      localStorage.removeItem('user');
      window.location.href = '/login';
    }
  } else if (response.status >= 500) {
    // Error del servidor - notificar para retry
    throw new Error(`${message}. El servidor tuvo un problema. Intente nuevamente.`);
  } else if (response.status === 404) {
    throw new Error(`${message}. Recurso no encontrado.`);
  } else if (response.status === 409) {
    // Conflicto - usualmente por race conditions
    throw new Error(`${message}. La operación entró en conflicto con el estado actual.`);
  } else if (response.status === 400) {
    // Bad request - validation error
    throw new Error(`${message}. Verifique los datos enviados.`);
  }

  throw new Error(message);
}

type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';

interface RequestOptions {
  method?: HttpMethod;
  body?: unknown;
  idempotencyKey?: string;
  fallback?: string;
}

/**
 * Request JSON centralizado: único punto donde se repite el patrón
 * fetch → parse → handleApiError. Cada método del api solo declara
 * ruta, método, body y mensaje de fallback.
 */
const requestJson = async <T>(path: string, options: RequestOptions = {}): Promise<T> => {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (options.idempotencyKey) {
    headers['Idempotency-Key'] = options.idempotencyKey;
  }
  const response = await apiFetch(`${API_URL}${path}`, {
    method: options.method ?? 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    handleApiError(response, data, options.fallback ?? 'Error en la solicitud');
  }
  return data as T;
};

export const api = {
  // Autenticación: la sesión vive en una cookie httpOnly gestionada por el servidor.
  // El frontend no almacena ni envía tokens manualmente.

  getAuthHeaders(idempotencyKey?: string): HeadersInit {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (idempotencyKey) {
      headers['Idempotency-Key'] = idempotencyKey;
    }
    return headers;
  },

  /** Request JSON genérico para consumidores externos del api */
  request: requestJson,

  async logout(): Promise<void> {
    try {
      await apiFetch(`${API_URL}/auth/logout`, {
        method: 'POST',
        headers: this.getAuthHeaders(),
      });
    } catch {
      // La limpieza local continúa aunque el servidor no responda
    }
  },

  async checkServerHealth(): Promise<boolean> {
    try {
      const response = await apiFetch(`${API_URL}/health`, {
        method: 'GET',
        signal: AbortSignal.timeout(3000), // Timeout de 3 segundos
      });
      return response.ok;
    } catch (error) {
      return false;
    }
  },

  async login(credentials: LoginRequest): Promise<LoginResponse> {
    const response = await apiFetch(`${API_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(credentials),
    });

    // Manejar errores de conexión (servidor caído)
    if (!response) {
      throw new Error('No se pudo conectar con el servidor. Verifique que el servidor backend esté corriendo en el puerto 3001.');
    }

    // Intentar parsear JSON, si falla significa que recibimos HTML o texto (error del servidor)
    let data;
    try {
      data = await response.json();
    } catch (parseError) {
      if (!response.ok) {
        throw new Error('El servidor no está disponible. Por favor inicie el servidor backend.');
      }
      throw new Error('Error al procesar la respuesta del servidor.');
    }

    if (!response.ok) {
      throw new Error(data.message || data.error || 'Error al iniciar sesión');
    }
    return data;
  },

  async getMe(): Promise<{ user: UserInfo }> {
    return requestJson('/auth/me', { fallback: 'Error al cargar perfil' });
  },

  /** URL bajo demanda para la foto de perfil (el blob no viaja en las listas de usuarios) */
  userPhotoUrl(userId: number): string {
    return `${API_URL}/auth/users/${userId}/foto`;
  },

  async getAdminUsers(): Promise<AdminUser[]> {
    return requestJson('/auth/users', { fallback: 'Error al cargar usuarios' });
  },

  async registerUser(user: LoginRequest & { nombre: string; rol: UserInfo['rol'] }): Promise<void> {
    await requestJson('/auth/register', { method: 'POST', body: user, fallback: 'Error al registrar usuario' });
  },

  async updateAdminUser(id: number, changes: { nombre: string; rol: UserInfo['rol']; activo: boolean; password?: string }): Promise<void> {
    await requestJson(`/auth/users/${id}`, { method: 'PATCH', body: changes, fallback: 'Error al actualizar usuario' });
  },

  async updateProfile(nombre: string): Promise<{ message: string; user: UserInfo }> {
    return requestJson('/auth/me', { method: 'PATCH', body: { nombre }, fallback: 'Error al actualizar perfil' });
  },

  async updateProfilePhoto(fotoUrl: string): Promise<{ message: string; user: UserInfo }> {
    return requestJson('/auth/me/photo', { method: 'PATCH', body: { foto_url: fotoUrl }, fallback: 'Error al actualizar foto de perfil' });
  },

  async deleteAdminUser(id: number): Promise<{ message: string; softDeleted?: boolean }> {
    return requestJson(`/auth/users/${id}`, { method: 'DELETE', fallback: 'Error al eliminar usuario' });
  },

  async getAdminHealth(): Promise<{ status: string; uptime: number; environment: string; database: string; websocket: string; timestamp: string }> {
    return requestJson('/admin/health', { fallback: 'Error al consultar el sistema' });
  },

  // Respaldos (solo administrador)
  async listBackups(): Promise<BackupFileInfo[]> {
    return requestJson('/admin/backups', { fallback: 'Error al cargar respaldos' });
  },

  async createBackup(label?: string): Promise<BackupFileInfo> {
    return requestJson('/admin/backups', { method: 'POST', body: { label }, fallback: 'Error al crear respaldo' });
  },

  /** Descarga un archivo de respaldo (nuevo si no se indica `file`).
   *  `full=true` genera el volcado con estructura para importar en MySQL/MariaDB. */
  async downloadBackup(file?: string, full = false): Promise<void> {
    const url = file
      ? `${API_URL}/admin/backups/${encodeURIComponent(file)}/download`
      : `${API_URL}/admin/backups/${full ? 'export-full' : 'export'}`;
    const response = await apiFetch(url, { headers: this.getAuthHeaders() });
    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      handleApiError(response, data, 'Error al descargar respaldo');
    }
    const disposition = response.headers.get('Content-Disposition') || '';
    const match = disposition.match(/filename="?([^";]+)"?/);
    const name = file || match?.[1] || `respaldo_palma-sola_${new Date().toISOString().slice(0, 10)}.sql`;
    const blob = await response.blob();
    const href = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = href;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(href);
  },

  // El archivo se envía crudo: el navegador no parsea ni retiene el contenido en memoria.
  async previewBackupFile(file: File): Promise<BackupPreview> {
    const response = await apiFetch(`${API_URL}/admin/backups/preview-file`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/octet-stream' },
      body: file,
    });
    const data = await response.json();
    if (!response.ok) handleApiError(response, data, 'El archivo no es un respaldo válido');
    return data;
  },

  async importBackupFile(file: File): Promise<BackupRestoreResult> {
    const response = await apiFetch(`${API_URL}/admin/backups/restore-file`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/octet-stream' },
      body: file,
    });
    const data = await response.json();
    if (!response.ok) handleApiError(response, data, 'Error al restaurar respaldo');
    return data;
  },

  async restoreStoredBackup(file: string): Promise<BackupRestoreResult> {
    return requestJson(`/admin/backups/${encodeURIComponent(file)}/restore`, { method: 'POST', fallback: 'Error al restaurar respaldo' });
  },

  async deleteBackup(file: string): Promise<void> {
    await requestJson(`/admin/backups/${encodeURIComponent(file)}`, { method: 'DELETE', fallback: 'Error al eliminar respaldo' });
  },

  // Mesas
  async getMesas(): Promise<Mesa[]> {
    return requestJson('/mesas', { fallback: 'Error al cargar mesas' });
  },

  async updateEstadoMesa(id: number, estado: MesaState, clienteReserva?: string): Promise<void> {
    await requestJson(`/mesas/${id}/estado`, {
      method: 'PATCH',
      body: { estado, cliente_reserva: clienteReserva },
      fallback: 'Error al actualizar estado de la mesa',
    });
  },

  async createMesa(mesa: { numero: number; zona?: string }): Promise<{ message: string; mesa: Mesa }> {
    return requestJson('/mesas', { method: 'POST', body: mesa, fallback: 'Error al crear mesa' });
  },

  async updateMesa(id: number, mesa: { numero?: number; zona?: string }): Promise<void> {
    await requestJson(`/mesas/${id}`, { method: 'PATCH', body: mesa, fallback: 'Error al actualizar mesa' });
  },

  async deleteMesa(id: number): Promise<{ message: string }> {
    return requestJson(`/mesas/${id}`, { method: 'DELETE', fallback: 'Error al eliminar mesa' });
  },

  // Productos
  async getProductos(categoria_id?: number, area?: ProductArea): Promise<Producto[]> {
    const params = new URLSearchParams();
    if (categoria_id) params.append('categoria_id', categoria_id.toString());
    if (area) params.append('area', area);
    const qs = params.toString() ? `?${params.toString()}` : '';
    return requestJson(`/productos${qs}`, { fallback: 'Error al cargar productos' });
  },

  async getProductoById(id: number): Promise<Producto> {
    return requestJson(`/productos/${id}`, { fallback: 'Error al consultar producto' });
  },

  async createProducto(producto: CreateProductoInput): Promise<{ message: string; producto: Producto }> {
    return requestJson('/productos', { method: 'POST', body: producto, fallback: 'Error al crear producto' });
  },

  async updateProducto(id: number, changes: Partial<CreateProductoInput>): Promise<{ message: string; producto?: Producto }> {
    return requestJson(`/productos/${id}`, { method: 'PUT', body: changes, fallback: 'Error al actualizar producto' });
  },

  async deleteProducto(id: number): Promise<{ deleted: boolean; deactivated: boolean; message: string }> {
    return requestJson(`/productos/${id}`, { method: 'DELETE', fallback: 'Error al eliminar producto' });
  },

  async getCategorias(): Promise<Categoria[]> {
    return requestJson('/productos/categorias', { fallback: 'Error al obtener categorías' });
  },

  async createCategoria(nombre: string, descripcion?: string): Promise<{ message: string; categoria: Categoria }> {
    return requestJson('/productos/categorias', { method: 'POST', body: { nombre, descripcion }, fallback: 'Error al crear categoría' });
  },

  // Pedidos
  async getPedidos(area?: ProductArea, estado?: string, mesa_id?: number, mesero_id?: number): Promise<Pedido[]> {
    const params = new URLSearchParams();
    if (area) params.append('area', area);
    if (estado) params.append('estado', estado);
    if (mesa_id) params.append('mesa_id', mesa_id.toString());
    if (mesero_id) params.append('mesero_id', mesero_id.toString());

    return requestJson(`/pedidos?${params.toString()}`, { fallback: 'Error al cargar comandas' });
  },

  async crearPedido(mesa_id: number, items: ItemComandaInput[], idempotencyKey?: string): Promise<Pedido> {
    const data = await requestJson<{ pedido: Pedido }>('/pedidos', {
      method: 'POST',
      body: { mesa_id, items },
      idempotencyKey,
      fallback: 'Error al registrar comanda',
    });
    return data.pedido;
  },

  async updateItemEstado(pedidoId: number, itemId: number, estado: ItemState): Promise<void> {
    await requestJson(`/pedidos/${pedidoId}/items/${itemId}/estado`, {
      method: 'PATCH',
      body: { estado },
      fallback: 'Error al actualizar ítem',
    });
  },

  // Cuentas y Pagos
  async getCuentas(mesero_id?: number): Promise<Cuenta[]> {
    const params = new URLSearchParams();
    if (mesero_id) params.append('mesero_id', mesero_id.toString());
    const query = params.toString() ? `?${params.toString()}` : '';
    return requestJson(`/cuentas${query}`, { fallback: 'Error al cargar cuentas' });
  },

  async getCuentaById(id: number): Promise<Cuenta> {
    return requestJson(`/cuentas/${id}`, { fallback: 'Error al cargar cuenta' });
  },

  async getCuentaByMesaId(mesaId: number): Promise<Cuenta> {
    return requestJson(`/cuentas/mesa/${mesaId}`, { fallback: 'Error al cargar cuenta de la mesa' });
  },

  async procesarPago(cuenta_id: number, pagos: ItemPagoInput[], idempotencyKey?: string): Promise<any> {
    return requestJson('/pagos/procesar', {
      method: 'POST',
      body: { cuenta_id, pagos },
      idempotencyKey,
      fallback: 'Error al procesar el pago',
    });
  },

  async procesarPagoPendiente(cuenta_id: number, pagos: ItemPagoInput[], idempotencyKey?: string): Promise<any> {
    return requestJson('/pagos/procesar-pendiente', {
      method: 'POST',
      body: { cuenta_id, pagos },
      idempotencyKey,
      fallback: 'Error al procesar el pago pendiente',
    });
  },

  async confirmarPago(cuenta_id: number): Promise<any> {
    return requestJson('/pagos/confirmar', {
      method: 'POST',
      body: { cuenta_id },
      fallback: 'Error al confirmar el pago',
    });
  },

  async marcarEntregado(pedidoId: number, itemId: number): Promise<void> {
    await requestJson(`/pedidos/${pedidoId}/items/${itemId}/entregar`, {
      method: 'PATCH',
      fallback: 'Error al marcar el ítem como entregado',
    });
  },

  async eliminarItemPedido(pedidoId: number, itemId: number): Promise<any> {
    return requestJson(`/pedidos/${pedidoId}/items/${itemId}`, {
      method: 'DELETE',
      fallback: 'Error al eliminar el producto del pedido',
    });
  },

  async cambiarItemPedido(
    pedidoId: number,
    itemId: number,
    body: { nuevo_producto_id: number; cantidad?: number; observaciones?: string }
  ): Promise<any> {
    return requestJson(`/pedidos/${pedidoId}/items/${itemId}/cambiar`, {
      method: 'PATCH',
      body,
      fallback: 'Error al cambiar el platillo del pedido',
    });
  },

  async cancelarPedido(pedidoId: number): Promise<any> {
    return requestJson(`/pedidos/${pedidoId}/cancelar`, {
      method: 'PATCH',
      fallback: 'Error al cancelar el pedido',
    });
  },

  // Inventario
  async getInventario(): Promise<InventarioItem[]> {
    return requestJson('/inventario', { fallback: 'Error al cargar inventario' });
  },

  async restockInventario(productoId: number, cantidad: number, motivo?: string): Promise<any> {
    return requestJson(`/inventario/${productoId}/restock`, {
      method: 'PATCH',
      body: { cantidad, motivo },
      fallback: 'Error al actualizar stock',
    });
  },

  async ajusteInventario(productoId: number, tipo: AjusteInventarioTipo, cantidad: number, motivo: string): Promise<any> {
    return requestJson(`/inventario/${productoId}/ajuste`, {
      method: 'PATCH',
      body: { tipo, cantidad, motivo },
      fallback: 'Error al registrar ajuste',
    });
  },

  async getMovimientosInventario(): Promise<MovimientoInventario[]> {
    return requestJson('/inventario/movimientos', { fallback: 'Error al cargar movimientos' });
  },

  // Almacén General (Fríos y Al Tiempo)
  async getInsumosAlmacen(categoria?: AlmacenCategoria): Promise<InsumoAlmacen[]> {
    const url = categoria ? `/inventario/almacen?categoria=${categoria}` : '/inventario/almacen';
    return requestJson(url, { fallback: 'Error al cargar insumos de almacén' });
  },

  async createInsumoAlmacen(item: {
    nombre: string;
    categoria: AlmacenCategoria;
    unidad_medida: string;
    stock_actual: number;
    stock_minimo: number;
    costo_unitario?: number;
    ubicacion?: string;
    notas?: string;
  }): Promise<InsumoAlmacen> {
    return requestJson('/inventario/almacen', { method: 'POST', body: item, fallback: 'Error al agregar insumo' });
  },

  async updateInsumoAlmacen(id: number, item: {
    nombre: string;
    categoria: AlmacenCategoria;
    unidad_medida: string;
    stock_actual: number;
    stock_minimo: number;
    costo_unitario?: number;
    ubicacion?: string;
    notas?: string;
  }): Promise<InsumoAlmacen> {
    return requestJson(`/inventario/almacen/${id}`, { method: 'PUT', body: item, fallback: 'Error al actualizar insumo' });
  },

  async deleteInsumoAlmacen(id: number): Promise<{ message: string }> {
    return requestJson(`/inventario/almacen/${id}`, { method: 'DELETE', fallback: 'Error al eliminar insumo' });
  },

  async movimientoInsumoAlmacen(id: number, tipo: AlmacenMovimiento, cantidad: number, motivo?: string): Promise<InsumoAlmacen> {
    return requestJson(`/inventario/almacen/${id}/movimiento`, {
      method: 'POST',
      body: { tipo, cantidad, motivo },
      fallback: 'Error al registrar movimiento en almacén',
    });
  },

  // Reportes
  async getVentasDelDia(): Promise<any> {
    return requestJson('/reportes/ventas-dia', { fallback: 'Error al cargar ventas del día' });
  },

  async getVentasPorPeriodo(periodo: PeriodoReporte): Promise<ReporteVentasPeriodo> {
    return requestJson(`/reportes/ventas-por-periodo?periodo=${periodo}`, { fallback: 'Error al cargar ventas por período' });
  },

  async getVentasPorMetodo(periodo: PeriodoReporte = 'dia'): Promise<VentaPorMetodo[]> {
    return requestJson(`/reportes/ventas-por-metodo?periodo=${periodo}`, { fallback: 'Error al cargar ventas por método' });
  },

  async getTopProductos(limit?: number): Promise<TopProducto[]> {
    const url = limit ? `/reportes/top-productos?limit=${limit}` : '/reportes/top-productos';
    return requestJson(url, { fallback: 'Error al cargar top productos' });
  },

  async getCancelaciones(): Promise<any[]> {
    return requestJson('/reportes/cancelaciones', { fallback: 'Error al cargar cancelaciones' });
  },

  // Ventas y Tickets
  async getVentas(filtros: FiltrosVentas = {}): Promise<VentasResponse> {
    const query = new URLSearchParams();
    if (filtros.periodo) query.append('periodo', filtros.periodo);
    if (filtros.fechaInicio) query.append('fechaInicio', filtros.fechaInicio);
    if (filtros.fechaFin) query.append('fechaFin', filtros.fechaFin);
    if (filtros.mesaId) query.append('mesaId', filtros.mesaId.toString());
    if (filtros.cajeroId) query.append('cajeroId', filtros.cajeroId.toString());
    if (filtros.metodoPago) query.append('metodoPago', filtros.metodoPago);
    if (filtros.search) query.append('search', filtros.search);
    if (filtros.limit) query.append('limit', filtros.limit.toString());
    if (filtros.offset) query.append('offset', filtros.offset.toString());

    return requestJson(`/ventas${query.toString() ? `?${query.toString()}` : ''}`, { fallback: 'Error al cargar historial de ventas' });
  },

  async getVentaById(id: number): Promise<VentaTicket> {
    return requestJson(`/ventas/${id}`, { fallback: `Error al cargar venta #${id}` });
  },

  // ============================================================
  // Impresión directa (sin diálogo del navegador)
  // ============================================================

  async getPrinters(): Promise<{ name: string; isDefault: boolean; status: string }[]> {
    const data = await requestJson<{ data?: { name: string; isDefault: boolean; status: string }[] }>(
      '/print/printers',
      { fallback: 'Error al obtener impresoras' }
    );
    return data.data ?? [];
  },

  async printTicket(
    ticket: VentaTicket,
    opts?: { printerName?: string; paperWidth?: 80 | 58 }
  ): Promise<{ ok: boolean; message: string }> {
    return requestJson('/print/ticket', {
      method: 'POST',
      body: {
        ticket,
        printerName: opts?.printerName,
        paperWidth:  opts?.paperWidth,
      },
      fallback: 'Error al imprimir ticket',
    });
  },

  // Configuración del Restaurante
  async getConfiguracion(): Promise<{ id: number; nombre_comercial: string; telefono: string | null; direccion: string | null; horario_atencion: string; actualizado_en: string }> {
    return requestJson('/configuracion', { fallback: 'Error al cargar configuración' });
  },

  async updateConfiguracion(config: { nombre_comercial?: string; telefono?: string; direccion?: string; horario_atencion?: string }): Promise<{ message: string; config: any }> {
    return requestJson('/configuracion', { method: 'PUT', body: config, fallback: 'Error al actualizar configuración' });
  },
};
