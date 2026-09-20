const API_URL = (typeof process !== 'undefined' && process.env.NEXT_PUBLIC_API_URL) || 'http://localhost:3001/api';

export interface LoginRequest {
  usuario: string;
  password: string;
}

export interface UserInfo {
  id: number;
  nombre: string;
  usuario: string;
  rol: 'administrador' | 'mesero' | 'cajero' | 'cocinero' | 'barman';
}

export interface LoginResponse {
  message: string;
  token: string;
  user: UserInfo;
}

export interface Mesa {
  id: number;
  numero: number;
  capacidad: number;
  estado: 'disponible' | 'ocupada' | 'en_proceso' | 'servido' | 'esperando_pago' | 'pagada';
}

export interface Producto {
  id: number;
  categoria_id: number;
  codigo: string;
  nombre: string;
  descripcion?: string;
  precio: number;
  area: 'cocina' | 'bar';
  disponible: boolean;
  imagen_url?: string;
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
  estado_item: 'pendiente' | 'en_preparacion' | 'listo' | 'servido';
}

export interface Pedido {
  id: number;
  mesa_id: number;
  mesa_numero: number;
  mesero_id: number;
  mesero_nombre: string;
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

export interface PagoRegistrado {
  id: number;
  cuenta_id: number;
  cajero_id: number;
  cajero_nombre?: string;
  cajero_usuario?: string;
  metodo_pago: 'efectivo' | 'tarjeta' | 'transferencia' | string;
  monto: number;
  efectivo_recibido?: number;
  cambio?: number;
  referencia?: string | null;
  fecha_pago: string;
}

export interface ItemCuenta {
  id: number;
  pedido_id: number;
  producto_id: number;
  producto_nombre: string;
  codigo?: string;
  cantidad: number;
  precio_unitario: number;
  observaciones?: string | null;
  estado_item?: string;
}

export interface Cuenta {
  id: number;
  mesa_id: number;
  mesa_numero: number;
  pedido_id: number;
  subtotal: number;
  descuento: number;
  total: number;
  estado: 'abierta' | 'pre_cuenta' | 'pagada' | string;
  fecha_apertura: string;
  fecha_cierre?: string | null;
  mesero_id?: number;
  mesero_nombre?: string;
  mesero_usuario?: string;
  pedido_fecha?: string;
  items?: ItemCuenta[];
  pagos?: PagoRegistrado[];
}

async function handleResponse<T>(response: Response, defaultError: string): Promise<T> {
  let data: any = null;
  try {
    data = await response.json();
  } catch {
    data = {};
  }

  if (!response.ok) {
    if (response.status === 401 || (response.status === 403 && data?.error?.toLowerCase().includes('token'))) {
      if (typeof window !== 'undefined') {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        if (window.location.pathname !== '/login') {
          window.location.href = '/login';
        }
      }
    }

    const message = data?.message || data?.error || defaultError;
    throw new Error(message);
  }

  return data as T;
}

export const api = {
  // Autenticación y Tokens
  setToken(token: string) {
    localStorage.setItem('token', token);
  },

  getToken(): string | null {
    return localStorage.getItem('token');
  },

  removeToken() {
    localStorage.removeItem('token');
  },

  isAuthenticated(): boolean {
    const token = this.getToken();
    return Boolean(token && token.trim().length > 0);
  },

  getAuthHeaders(idempotencyKey?: string): HeadersInit {
    const token = this.getToken();
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
    if (idempotencyKey) {
      headers['Idempotency-Key'] = idempotencyKey;
    }
    return headers;
  },

  async login(credentials: LoginRequest): Promise<LoginResponse> {
    const response = await fetch(`${API_URL}/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(credentials),
    });

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.message || data.error || 'Error al iniciar sesión');
    }
    return data;
  },

  // Mesas
  async getMesas(): Promise<Mesa[]> {
    const response = await fetch(`${API_URL}/mesas`, {
      headers: this.getAuthHeaders(),
    });
    return handleResponse<Mesa[]>(response, 'Error al cargar mesas');
  },

  async updateEstadoMesa(id: number, estado: Mesa['estado']): Promise<void> {
    const response = await fetch(`${API_URL}/mesas/${id}/estado`, {
      method: 'PATCH',
      headers: this.getAuthHeaders(),
      body: JSON.stringify({ estado }),
    });
    await handleResponse<void>(response, 'Error al actualizar estado de la mesa');
  },

  // Productos
  async getProductos(): Promise<Producto[]> {
    const response = await fetch(`${API_URL}/productos`, {
      headers: this.getAuthHeaders(),
    });
    return handleResponse<Producto[]>(response, 'Error al cargar productos');
  },

  // Pedidos
  async getPedidos(area?: 'cocina' | 'bar', estado?: string, mesa_id?: number): Promise<Pedido[]> {
    const params = new URLSearchParams();
    if (area) params.append('area', area);
    if (estado) params.append('estado', estado);
    if (mesa_id) params.append('mesa_id', mesa_id.toString());

    const response = await fetch(`${API_URL}/pedidos?${params.toString()}`, {
      headers: this.getAuthHeaders(),
    });
    return handleResponse<Pedido[]>(response, 'Error al cargar comandas');
  },

  async crearPedido(mesa_id: number, items: ItemComandaInput[], idempotencyKey?: string): Promise<Pedido> {
    const response = await fetch(`${API_URL}/pedidos`, {
      method: 'POST',
      headers: this.getAuthHeaders(idempotencyKey),
      body: JSON.stringify({ mesa_id, items }),
    });
    const data = await handleResponse<{ pedido: Pedido }>(response, 'Error al registrar comanda');
    return data.pedido;
  },

  async updateItemEstado(pedidoId: number, itemId: number, estado: DetallePedido['estado_item']): Promise<void> {
    const response = await fetch(`${API_URL}/pedidos/${pedidoId}/items/${itemId}/estado`, {
      method: 'PATCH',
      headers: this.getAuthHeaders(),
      body: JSON.stringify({ estado }),
    });
    await handleResponse<void>(response, 'Error al actualizar ítem');
  },

  // Cuentas y Pagos
  async getCuentas(): Promise<Cuenta[]> {
    const response = await fetch(`${API_URL}/cuentas`, {
      headers: this.getAuthHeaders(),
    });
    return handleResponse<Cuenta[]>(response, 'Error al cargar cuentas');
  },

  async getCuentaById(id: number): Promise<Cuenta> {
    const response = await fetch(`${API_URL}/cuentas/${id}`, {
      headers: this.getAuthHeaders(),
    });
    return handleResponse<Cuenta>(response, 'Error al cargar cuenta');
  },

  async getCuentaByMesaId(mesaId: number): Promise<Cuenta> {
    const response = await fetch(`${API_URL}/cuentas/mesa/${mesaId}`, {
      headers: this.getAuthHeaders(),
    });
    return handleResponse<Cuenta>(response, 'Error al cargar cuenta de la mesa');
  },

  async procesarPago(cuenta_id: number, pagos: ItemPagoInput[], idempotencyKey?: string): Promise<any> {
    const response = await fetch(`${API_URL}/pagos/procesar`, {
      method: 'POST',
      headers: this.getAuthHeaders(idempotencyKey),
      body: JSON.stringify({ cuenta_id, pagos }),
    });
    return handleResponse<any>(response, 'Error al procesar el pago');
  }
};