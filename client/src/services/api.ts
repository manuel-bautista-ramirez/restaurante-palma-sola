const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001/api';

interface LoginRequest {
  usuario: string;
  password: string;
}

interface LoginResponse {
  message: string;
  token: string;
  user: {
    id: number;
    nombre: string;
    usuario: string;
    rol: string;
  };
}

interface ApiError {
  error: string;
}

export const api = {
  async login(credentials: LoginRequest): Promise<LoginResponse> {
    const response = await fetch(`${API_URL}/auth/login`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(credentials),
    });

    if (!response.ok) {
      const error: ApiError = await response.json();
      throw new Error(error.error || 'Error al iniciar sesión');
    }

    return response.json();
  },

  // Guardar token en localStorage
  setToken(token: string) {
    localStorage.setItem('token', token);
  },

  // Obtener token del localStorage
  getToken(): string | null {
    return localStorage.getItem('token');
  },

  // Eliminar token del localStorage
  removeToken() {
    localStorage.removeItem('token');
  },

  // Verificar si hay un token válido
  isAuthenticated(): boolean {
    const token = this.getToken();
    return token !== null && token !== '';
  },

  // Obtener headers con autenticación
  getAuthHeaders(): HeadersInit {
    const token = this.getToken();
    const headers: HeadersInit = {
      'Content-Type': 'application/json',
    };
    
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
    
    return headers;
  }
};