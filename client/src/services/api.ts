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
};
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
  rol: 'administrador' | 'mesero' | 'cajero' | 'cocinero' | 'barman';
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
  estado: 'disponible' | 'ocupada' | 'en_proceso' | 'servido' | 'esperando_pago' | 'pagada' | 'reservada' | 'fuera_de_servicio';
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
  area: 'cocina' | 'bar';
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
  area: 'cocina' | 'bar';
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
  area: 'cocina' | 'bar';
  cantidad: number;
  precio_unitario: number;
  observaciones?: string | null;
  estado_item: 'pendiente' | 'en_preparacion' | 'listo' | 'en_entrega' | 'servido' | 'entregado';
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

export interface ItemPagoInput {
  metodo_pago: 'efectivo' | 'tarjeta' | 'transferencia';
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
  area: 'cocina' | 'bar';
  categoria_nombre: string;
  estado_stock: 'agotado' | 'bajo' | 'disponible';
}

export interface InsumoAlmacen {
  id: number;
  nombre: string;
  categoria: 'frio' | 'tiempo';
  unidad_medida: string;
  stock_actual: number;
  stock_minimo: number;
  costo_unitario: number;
  ubicacion?: string;
  notas?: string;
  estado_stock: 'agotado' | 'bajo' | 'disponible';
  fecha_actualizacion: string;
  fecha_creacion: string;
}

export interface MovimientoInventario {
  id: number;
  inventario_id?: number | null;
  insumo_id?: number | null;
  origen?: 'almacen' | 'menu';
  tipo_movimiento: 'entrada' | 'salida_venta' | 'salida_merma' | 'ajuste' | 'salida' | 'merma';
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
  metodo_pago: 'efectivo' | 'tarjeta' | 'tarjeta_credito' | 'tarjeta_debito' | 'transferencia';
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
    // Conflicto -通常用于race conditions
    throw new Error(`${message}. La operación entró en conflicto con el estado actual.`);
  } else if (response.status === 400) {
    // Bad request - validation error
    throw new Error(`${message}. Verifique los datos enviados.`);
  }

  throw new Error(message);
}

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
    const response = await apiFetch(`${API_URL}/auth/me`, {
      headers: this.getAuthHeaders(),
    });
    const data = await response.json();
    if (!response.ok) handleApiError(response, data, 'Error al cargar perfil');
    return data;
  },

  /** URL bajo demanda para la foto de perfil (el blob no viaja en las listas de usuarios) */
  userPhotoUrl(userId: number): string {
    return `${API_URL}/auth/users/${userId}/foto`;
  },

  async getAdminUsers(): Promise<AdminUser[]> {
    const response = await apiFetch(`${API_URL}/auth/users`, { headers: this.getAuthHeaders() });
    const data = await response.json();
    if (!response.ok) handleApiError(response, data, 'Error al cargar usuarios');
    return data;
  },

  async registerUser(user: LoginRequest & { nombre: string; rol: UserInfo['rol'] }): Promise<void> {
    const response = await apiFetch(`${API_URL}/auth/register`, {
      method: 'POST',
      headers: this.getAuthHeaders(),
      body: JSON.stringify(user),
    });
    const data = await response.json();
    if (!response.ok) handleApiError(response, data, 'Error al registrar usuario');
  },

  async updateAdminUser(id: number, changes: { nombre: string; rol: UserInfo['rol']; activo: boolean; password?: string }): Promise<void> {
    const response = await apiFetch(`${API_URL}/auth/users/${id}`, {
      method: 'PATCH',
      headers: this.getAuthHeaders(),
      body: JSON.stringify(changes),
    });
    const data = await response.json();
    if (!response.ok) handleApiError(response, data, 'Error al actualizar usuario');
  },

  async updateProfile(nombre: string): Promise<{ message: string; user: UserInfo }> {
    const response = await apiFetch(`${API_URL}/auth/me`, {
      method: 'PATCH',
      headers: this.getAuthHeaders(),
      body: JSON.stringify({ nombre }),
    });
    const data = await response.json();
    if (!response.ok) handleApiError(response, data, 'Error al actualizar perfil');
    return data;
  },

  async updateProfilePhoto(fotoUrl: string): Promise<{ message: string; user: UserInfo }> {
    const response = await apiFetch(`${API_URL}/auth/me/photo`, {
      method: 'PATCH',
      headers: this.getAuthHeaders(),
      body: JSON.stringify({ foto_url: fotoUrl }),
    });
    const data = await response.json();
    if (!response.ok) handleApiError(response, data, 'Error al actualizar foto de perfil');
    return data;
  },

  async deleteAdminUser(id: number): Promise<{ message: string; softDeleted?: boolean }> {
    const response = await apiFetch(`${API_URL}/auth/users/${id}`, {
      method: 'DELETE',
      headers: this.getAuthHeaders(),
    });
    const data = await response.json();
    if (!response.ok) handleApiError(response, data, 'Error al eliminar usuario');
    return data;
  },

  async getAdminHealth(): Promise<{ status: string; uptime: number; environment: string; database: string; websocket: string; timestamp: string }> {
    const response = await apiFetch(`${API_URL}/admin/health`, { headers: this.getAuthHeaders() });
    const data = await response.json();
    if (!response.ok) handleApiError(response, data, 'Error al consultar el sistema');
    return data;
  },

  // Respaldos (solo administrador)
  async listBackups(): Promise<BackupFileInfo[]> {
    const response = await apiFetch(`${API_URL}/admin/backups`, { headers: this.getAuthHeaders() });
    const data = await response.json();
    if (!response.ok) handleApiError(response, data, 'Error al cargar respaldos');
    return data;
  },

  async createBackup(label?: string): Promise<BackupFileInfo> {
    const response = await apiFetch(`${API_URL}/admin/backups`, {
      method: 'POST',
      headers: this.getAuthHeaders(),
      body: JSON.stringify({ label }),
    });
    const data = await response.json();
    if (!response.ok) handleApiError(response, data, 'Error al crear respaldo');
    return data;
  },

  /** Descarga un archivo de respaldo (nuevo si no se indica `file`). */
  async downloadBackup(file?: string): Promise<void> {
    const url = file
      ? `${API_URL}/admin/backups/${encodeURIComponent(file)}/download`
      : `${API_URL}/admin/backups/export`;
    const response = await apiFetch(url, { headers: this.getAuthHeaders() });
    if (!response.ok) {
      const data = await response.json().catch(() => ({}));
      handleApiError(response, data, 'Error al descargar respaldo');
    }
    const disposition = response.headers.get('Content-Disposition') || '';
    const match = disposition.match(/filename="?([^";]+)"?/);
    const name = file || match?.[1] || `respaldo_palma-sola_${new Date().toISOString().slice(0, 10)}.json`;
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

  // El archivo se envía crudo: el navegador no parsea ni retiene el JSON en memoria.
  async previewBackupFile(file: File): Promise<BackupPreview> {
    const response = await apiFetch(`${API_URL}/admin/backups/preview-file`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: file,
    });
    const data = await response.json();
    if (!response.ok) handleApiError(response, data, 'El archivo no es un respaldo válido');
    return data;
  },

  async importBackupFile(file: File): Promise<BackupRestoreResult> {
    const response = await apiFetch(`${API_URL}/admin/backups/restore-file`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: file,
    });
    const data = await response.json();
    if (!response.ok) handleApiError(response, data, 'Error al restaurar respaldo');
    return data;
  },

  async restoreStoredBackup(file: string): Promise<BackupRestoreResult> {
    const response = await apiFetch(`${API_URL}/admin/backups/${encodeURIComponent(file)}/restore`, {
      method: 'POST',
      headers: this.getAuthHeaders(),
    });
    const data = await response.json();
    if (!response.ok) handleApiError(response, data, 'Error al restaurar respaldo');
    return data;
  },

  async deleteBackup(file: string): Promise<void> {
    const response = await apiFetch(`${API_URL}/admin/backups/${encodeURIComponent(file)}`, {
      method: 'DELETE',
      headers: this.getAuthHeaders(),
    });
    const data = await response.json();
    if (!response.ok) handleApiError(response, data, 'Error al eliminar respaldo');
  },

  // Mesas
  async getMesas(): Promise<Mesa[]> {
    const response = await apiFetch(`${API_URL}/mesas`, {
      headers: this.getAuthHeaders(),
    });
    const data = await response.json();
    if (!response.ok) handleApiError(response, data, 'Error al cargar mesas');
    return data;
  },

  async updateEstadoMesa(id: number, estado: Mesa['estado'], clienteReserva?: string): Promise<void> {
    const response = await apiFetch(`${API_URL}/mesas/${id}/estado`, {
      method: 'PATCH',
      headers: this.getAuthHeaders(),
      body: JSON.stringify({ estado, cliente_reserva: clienteReserva }),
    });
    if (!response.ok) {
      const data = await response.json();
      handleApiError(response, data, 'Error al actualizar estado de la mesa');
    }
  },

  async createMesa(mesa: { numero: number; zona?: string }): Promise<{ message: string; mesa: Mesa }> {
    const response = await apiFetch(`${API_URL}/mesas`, {
      method: 'POST',
      headers: this.getAuthHeaders(),
      body: JSON.stringify(mesa),
    });
    const data = await response.json();
    if (!response.ok) handleApiError(response, data, 'Error al crear mesa');
    return data;
  },

  async updateMesa(id: number, mesa: { numero?: number; zona?: string }): Promise<void> {
    const response = await apiFetch(`${API_URL}/mesas/${id}`, {
      method: 'PATCH',
      headers: this.getAuthHeaders(),
      body: JSON.stringify(mesa),
    });
    if (!response.ok) {
      const data = await response.json();
      handleApiError(response, data, 'Error al actualizar mesa');
    }
  },

  async deleteMesa(id: number): Promise<{ message: string }> {
    const response = await apiFetch(`${API_URL}/mesas/${id}`, {
      method: 'DELETE',
      headers: this.getAuthHeaders(),
    });
    const data = await response.json();
    if (!response.ok) handleApiError(response, data, 'Error al eliminar mesa');
    return data;
  },

  // Productos
  async getProductos(categoria_id?: number, area?: string): Promise<Producto[]> {
    const params = new URLSearchParams();
    if (categoria_id) params.append('categoria_id', categoria_id.toString());
    if (area) params.append('area', area);
    const qs = params.toString() ? `?${params.toString()}` : '';
    const response = await apiFetch(`${API_URL}/productos${qs}`, {
      headers: this.getAuthHeaders(),
    });
    const data = await response.json();
    if (!response.ok) handleApiError(response, data, 'Error al cargar productos');
    return data;
  },

  async getProductoById(id: number): Promise<Producto> {
    const response = await apiFetch(`${API_URL}/productos/${id}`, {
      headers: this.getAuthHeaders(),
    });
    const data = await response.json();
    if (!response.ok) handleApiError(response, data, 'Error al consultar producto');
    return data;
  },

  async createProducto(producto: CreateProductoInput): Promise<{ message: string; producto: Producto }> {
    const response = await apiFetch(`${API_URL}/productos`, {
      method: 'POST',
      headers: this.getAuthHeaders(),
      body: JSON.stringify(producto),
    });
    const data = await response.json();
    if (!response.ok) handleApiError(response, data, 'Error al crear producto');
    return data;
  },

  async updateProducto(id: number, changes: Partial<CreateProductoInput>): Promise<{ message: string; producto?: Producto }> {
    const response = await apiFetch(`${API_URL}/productos/${id}`, {
      method: 'PUT',
      headers: this.getAuthHeaders(),
      body: JSON.stringify(changes),
    });
    const data = await response.json();
    if (!response.ok) handleApiError(response, data, 'Error al actualizar producto');
    return data;
  },

  async deleteProducto(id: number): Promise<{ deleted: boolean; deactivated: boolean; message: string }> {
    const response = await apiFetch(`${API_URL}/productos/${id}`, {
      method: 'DELETE',
      headers: this.getAuthHeaders(),
    });
    const data = await response.json();
    if (!response.ok) handleApiError(response, data, 'Error al eliminar producto');
    return data;
  },

  async getCategorias(): Promise<Categoria[]> {
    const response = await apiFetch(`${API_URL}/productos/categorias`, {
      headers: this.getAuthHeaders(),
    });
    const data = await response.json();
    if (!response.ok) handleApiError(response, data, 'Error al obtener categorías');
    return data;
  },

  async createCategoria(nombre: string, descripcion?: string): Promise<{ message: string; categoria: Categoria }> {
    const response = await apiFetch(`${API_URL}/productos/categorias`, {
      method: 'POST',
      headers: this.getAuthHeaders(),
      body: JSON.stringify({ nombre, descripcion }),
    });
    const data = await response.json();
    if (!response.ok) handleApiError(response, data, 'Error al crear categoría');
    return data;
  },

  // Pedidos
  async getPedidos(area?: 'cocina' | 'bar', estado?: string, mesa_id?: number, mesero_id?: number): Promise<Pedido[]> {
    const params = new URLSearchParams();
    if (area) params.append('area', area);
    if (estado) params.append('estado', estado);
    if (mesa_id) params.append('mesa_id', mesa_id.toString());
    if (mesero_id) params.append('mesero_id', mesero_id.toString());

    const response = await apiFetch(`${API_URL}/pedidos?${params.toString()}`, {
      headers: this.getAuthHeaders(),
    });
    const data = await response.json();
    if (!response.ok) handleApiError(response, data, 'Error al cargar comandas');
    return data;
  },

  async crearPedido(mesa_id: number, items: ItemComandaInput[], idempotencyKey?: string): Promise<Pedido> {
    const response = await apiFetch(`${API_URL}/pedidos`, {
      method: 'POST',
      headers: this.getAuthHeaders(idempotencyKey),
      body: JSON.stringify({ mesa_id, items }),
    });
    const data = await response.json();
    if (!response.ok) handleApiError(response, data, 'Error al registrar comanda');
    return data.pedido;
  },

  async updateItemEstado(pedidoId: number, itemId: number, estado: DetallePedido['estado_item']): Promise<void> {
    const response = await apiFetch(`${API_URL}/pedidos/${pedidoId}/items/${itemId}/estado`, {
      method: 'PATCH',
      headers: this.getAuthHeaders(),
      body: JSON.stringify({ estado }),
    });
    if (!response.ok) {
      const data = await response.json();
      handleApiError(response, data, 'Error al actualizar ítem');
    }
  },

  // Cuentas y Pagos
  async getCuentas(mesero_id?: number): Promise<any[]> {
    const params = new URLSearchParams();
    if (mesero_id) params.append('mesero_id', mesero_id.toString());
    const query = params.toString() ? `?${params.toString()}` : '';
    const response = await apiFetch(`${API_URL}/cuentas${query}`, {
      headers: this.getAuthHeaders(),
    });
    const data = await response.json();
    if (!response.ok) handleApiError(response, data, 'Error al cargar cuentas');
    return data;
  },

  async getCuentaById(id: number): Promise<any> {
    const response = await apiFetch(`${API_URL}/cuentas/${id}`, {
      headers: this.getAuthHeaders(),
    });
    const data = await response.json();
    if (!response.ok) handleApiError(response, data, 'Error al cargar cuenta');
    return data;
  },

  async getCuentaByMesaId(mesaId: number): Promise<any> {
    const response = await apiFetch(`${API_URL}/cuentas/mesa/${mesaId}`, {
      headers: this.getAuthHeaders(),
    });
    const data = await response.json();
    if (!response.ok) handleApiError(response, data, 'Error al cargar cuenta de la mesa');
    return data;
  },

  async procesarPago(cuenta_id: number, pagos: ItemPagoInput[], idempotencyKey?: string): Promise<any> {
    const response = await apiFetch(`${API_URL}/pagos/procesar`, {
      method: 'POST',
      headers: this.getAuthHeaders(idempotencyKey),
      body: JSON.stringify({ cuenta_id, pagos }),
    });
    const data = await response.json();
    if (!response.ok) handleApiError(response, data, 'Error al procesar el pago');
    return data;
  },

  async procesarPagoPendiente(cuenta_id: number, pagos: ItemPagoInput[], idempotencyKey?: string): Promise<any> {
    const response = await apiFetch(`${API_URL}/pagos/procesar-pendiente`, {
      method: 'POST',
      headers: this.getAuthHeaders(idempotencyKey),
      body: JSON.stringify({ cuenta_id, pagos }),
    });
    const data = await response.json();
    if (!response.ok) handleApiError(response, data, 'Error al procesar el pago pendiente');
    return data;
  },

  async confirmarPago(cuenta_id: number): Promise<any> {
    const response = await apiFetch(`${API_URL}/pagos/confirmar`, {
      method: 'POST',
      headers: this.getAuthHeaders(),
      body: JSON.stringify({ cuenta_id }),
    });
    const data = await response.json();
    if (!response.ok) handleApiError(response, data, 'Error al confirmar el pago');
    return data;
  },

  async marcarEntregado(pedidoId: number, itemId: number): Promise<void> {
    const response = await apiFetch(`${API_URL}/pedidos/${pedidoId}/items/${itemId}/entregar`, {
      method: 'PATCH',
      headers: this.getAuthHeaders(),
    });
    if (!response.ok) {
      const data = await response.json();
      handleApiError(response, data, 'Error al marcar el ítem como entregado');
    }
  },

  async eliminarItemPedido(pedidoId: number, itemId: number): Promise<any> {
    const response = await apiFetch(`${API_URL}/pedidos/${pedidoId}/items/${itemId}`, {
      method: 'DELETE',
      headers: this.getAuthHeaders(),
    });
    const data = await response.json();
    if (!response.ok) handleApiError(response, data, 'Error al eliminar el producto del pedido');
    return data;
  },

  async cambiarItemPedido(
    pedidoId: number,
    itemId: number,
    body: { nuevo_producto_id: number; cantidad?: number; observaciones?: string }
  ): Promise<any> {
    const response = await apiFetch(`${API_URL}/pedidos/${pedidoId}/items/${itemId}/cambiar`, {
      method: 'PATCH',
      headers: this.getAuthHeaders(),
      body: JSON.stringify(body),
    });
    const data = await response.json();
    if (!response.ok) handleApiError(response, data, 'Error al cambiar el platillo del pedido');
    return data;
  },

  async cancelarPedido(pedidoId: number): Promise<any> {
    const response = await apiFetch(`${API_URL}/pedidos/${pedidoId}/cancelar`, {
      method: 'PATCH',
      headers: this.getAuthHeaders(),
    });
    const data = await response.json();
    if (!response.ok) handleApiError(response, data, 'Error al cancelar el pedido');
    return data;
  },

  // Inventario
  async getInventario(): Promise<InventarioItem[]> {
    const response = await apiFetch(`${API_URL}/inventario`, {
      headers: this.getAuthHeaders(),
    });
    const data = await response.json();
    if (!response.ok) handleApiError(response, data, 'Error al cargar inventario');
    return data;
  },

  async restockInventario(productoId: number, cantidad: number, motivo?: string): Promise<any> {
    const response = await apiFetch(`${API_URL}/inventario/${productoId}/restock`, {
      method: 'PATCH',
      headers: this.getAuthHeaders(),
      body: JSON.stringify({ cantidad, motivo }),
    });
    const data = await response.json();
    if (!response.ok) handleApiError(response, data, 'Error al actualizar stock');
    return data;
  },

  async ajusteInventario(productoId: number, tipo: 'salida_merma' | 'ajuste', cantidad: number, motivo: string): Promise<any> {
    const response = await apiFetch(`${API_URL}/inventario/${productoId}/ajuste`, {
      method: 'PATCH',
      headers: this.getAuthHeaders(),
      body: JSON.stringify({ tipo, cantidad, motivo }),
    });
    const data = await response.json();
    if (!response.ok) handleApiError(response, data, 'Error al registrar ajuste');
    return data;
  },

  async getMovimientosInventario(): Promise<MovimientoInventario[]> {
    const response = await apiFetch(`${API_URL}/inventario/movimientos`, {
      headers: this.getAuthHeaders(),
    });
    const data = await response.json();
    if (!response.ok) handleApiError(response, data, 'Error al cargar movimientos');
    return data;
  },

  // Almacén General (Fríos y Al Tiempo)
  async getInsumosAlmacen(categoria?: 'frio' | 'tiempo'): Promise<InsumoAlmacen[]> {
    const url = categoria ? `${API_URL}/inventario/almacen?categoria=${categoria}` : `${API_URL}/inventario/almacen`;
    const response = await apiFetch(url, { headers: this.getAuthHeaders() });
    const data = await response.json();
    if (!response.ok) handleApiError(response, data, 'Error al cargar insumos de almacén');
    return data;
  },

  async createInsumoAlmacen(item: {
    nombre: string;
    categoria: 'frio' | 'tiempo';
    unidad_medida: string;
    stock_actual: number;
    stock_minimo: number;
    costo_unitario?: number;
    ubicacion?: string;
    notas?: string;
  }): Promise<InsumoAlmacen> {
    const response = await apiFetch(`${API_URL}/inventario/almacen`, {
      method: 'POST',
      headers: this.getAuthHeaders(),
      body: JSON.stringify(item),
    });
    const data = await response.json();
    if (!response.ok) handleApiError(response, data, 'Error al agregar insumo');
    return data;
  },

  async updateInsumoAlmacen(id: number, item: {
    nombre: string;
    categoria: 'frio' | 'tiempo';
    unidad_medida: string;
    stock_actual: number;
    stock_minimo: number;
    costo_unitario?: number;
    ubicacion?: string;
    notas?: string;
  }): Promise<InsumoAlmacen> {
    const response = await apiFetch(`${API_URL}/inventario/almacen/${id}`, {
      method: 'PUT',
      headers: this.getAuthHeaders(),
      body: JSON.stringify(item),
    });
    const data = await response.json();
    if (!response.ok) handleApiError(response, data, 'Error al actualizar insumo');
    return data;
  },

  async deleteInsumoAlmacen(id: number): Promise<{ message: string }> {
    const response = await apiFetch(`${API_URL}/inventario/almacen/${id}`, {
      method: 'DELETE',
      headers: this.getAuthHeaders(),
    });
    const data = await response.json();
    if (!response.ok) handleApiError(response, data, 'Error al eliminar insumo');
    return data;
  },

  async movimientoInsumoAlmacen(id: number, tipo: 'entrada' | 'salida' | 'merma' | 'ajuste', cantidad: number, motivo?: string): Promise<InsumoAlmacen> {
    const response = await apiFetch(`${API_URL}/inventario/almacen/${id}/movimiento`, {
      method: 'POST',
      headers: this.getAuthHeaders(),
      body: JSON.stringify({ tipo, cantidad, motivo }),
    });
    const data = await response.json();
    if (!response.ok) handleApiError(response, data, 'Error al registrar movimiento en almacén');
    return data;
  },

  // Reportes
  async getVentasDelDia(): Promise<any> {
    const response = await apiFetch(`${API_URL}/reportes/ventas-dia`, {
      headers: this.getAuthHeaders(),
    });
    const data = await response.json();
    if (!response.ok) handleApiError(response, data, 'Error al cargar ventas del día');
    return data;
  },

  async getVentasPorPeriodo(periodo: 'dia' | 'semana' | 'quincena' | 'mes'): Promise<any> {
    const response = await apiFetch(`${API_URL}/reportes/ventas-por-periodo?periodo=${periodo}`, {
      headers: this.getAuthHeaders(),
    });
    const data = await response.json();
    if (!response.ok) handleApiError(response, data, 'Error al cargar ventas por período');
    return data;
  },

  async getVentasPorMetodo(periodo: 'dia' | 'semana' | 'quincena' | 'mes' = 'dia'): Promise<any[]> {
    const response = await apiFetch(`${API_URL}/reportes/ventas-por-metodo?periodo=${periodo}`, {
      headers: this.getAuthHeaders(),
    });
    const data = await response.json();
    if (!response.ok) handleApiError(response, data, 'Error al cargar ventas por método');
    return data;
  },

  async getTopProductos(limit?: number): Promise<any[]> {
    const url = limit ? `${API_URL}/reportes/top-productos?limit=${limit}` : `${API_URL}/reportes/top-productos`;
    const response = await apiFetch(url, {
      headers: this.getAuthHeaders(),
    });
    const data = await response.json();
    if (!response.ok) handleApiError(response, data, 'Error al cargar top productos');
    return data;
  },

  async getCancelaciones(): Promise<any[]> {
    const response = await apiFetch(`${API_URL}/reportes/cancelaciones`, {
      headers: this.getAuthHeaders(),
    });
    const data = await response.json();
    if (!response.ok) handleApiError(response, data, 'Error al cargar cancelaciones');
    return data;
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

    const url = `${API_URL}/ventas${query.toString() ? `?${query.toString()}` : ''}`;
    const response = await apiFetch(url, {
      headers: this.getAuthHeaders(),
    });
    const data = await response.json();
    if (!response.ok) handleApiError(response, data, 'Error al cargar historial de ventas');
    return data;
  },

  async getVentaById(id: number): Promise<VentaTicket> {
    const response = await apiFetch(`${API_URL}/ventas/${id}`, {
      headers: this.getAuthHeaders(),
    });
    const data = await response.json();
    if (!response.ok) handleApiError(response, data, `Error al cargar venta #${id}`);
    return data;
  },

  // ============================================================
  // Impresión directa (sin diálogo del navegador)
  // ============================================================

  async getPrinters(): Promise<{ name: string; isDefault: boolean; status: string }[]> {
    const response = await apiFetch(`${API_URL}/print/printers`, {
      headers: this.getAuthHeaders(),
    });
    const data = await response.json();
    if (!response.ok) handleApiError(response, data, 'Error al obtener impresoras');
    return data.data ?? [];
  },

  async printTicket(
    ticket: VentaTicket,
    opts?: { printerName?: string; paperWidth?: 80 | 58 }
  ): Promise<{ ok: boolean; message: string }> {
    const response = await apiFetch(`${API_URL}/print/ticket`, {
      method: 'POST',
      headers: this.getAuthHeaders(),
      body: JSON.stringify({
        ticket,
        printerName: opts?.printerName,
        paperWidth:  opts?.paperWidth,
      }),
    });
    const data = await response.json();
    if (!response.ok) handleApiError(response, data, 'Error al imprimir ticket');
    return data;
  },

  // Configuración del Restaurante
  async getConfiguracion(): Promise<{ id: number; nombre_comercial: string; telefono: string | null; direccion: string | null; horario_atencion: string; actualizado_en: string }> {
    const response = await apiFetch(`${API_URL}/configuracion`, {
      headers: this.getAuthHeaders(),
    });
    const data = await response.json();
    if (!response.ok) handleApiError(response, data, 'Error al cargar configuración');
    return data;
  },

  async updateConfiguracion(config: { nombre_comercial?: string; telefono?: string; direccion?: string; horario_atencion?: string }): Promise<{ message: string; config: any }> {
    const response = await apiFetch(`${API_URL}/configuracion`, {
      method: 'PUT',
      headers: this.getAuthHeaders(),
      body: JSON.stringify(config),
    });
    const data = await response.json();
    if (!response.ok) handleApiError(response, data, 'Error al actualizar configuración');
    return data;
  },
};
