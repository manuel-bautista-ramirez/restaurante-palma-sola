import { create } from 'zustand';
import { api, type UserInfo } from '@/services/api';
import { socketService } from '@/services/socket';

interface AuthState {
  user: UserInfo | null;
  token: string | null;
  isAuthenticated: boolean;
  isInitialized: boolean;
  setAuth: (user: UserInfo, token: string) => void;
  updateCurrentUser: (user: UserInfo) => void;
  updateUserPhoto: (fotoUrl: string) => void;
  logout: () => void;
  initAuth: () => void;
}

const isTokenExpired = (token: string): boolean => {
  try {
    const payloadBase64 = token.split('.')[1];
    if (!payloadBase64) return true;
    const decodedJson = atob(payloadBase64.replace(/-/g, '+').replace(/_/g, '/'));
    const payload = JSON.parse(decodedJson);
    if (!payload.exp) return false;
    return payload.exp * 1000 <= Date.now();
  } catch {
    return true;
  }
};

const getStoredAuth = () => {
  try {
    const token = typeof window !== 'undefined' ? localStorage.getItem('token') : null;
    const userStr = typeof window !== 'undefined' ? localStorage.getItem('user') : null;

    if (token && userStr) {
      if (isTokenExpired(token)) {
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        return { user: null, token: null, isAuthenticated: false, isInitialized: true };
      }
      const user: UserInfo = JSON.parse(userStr);
      // Conectar socket automáticamente si las credenciales existen
      socketService.connect(user.rol, user.id);
      return { user, token, isAuthenticated: true, isInitialized: true };
    }
  } catch (err) {
    console.error('Error al leer credenciales almacenadas:', err);
    try {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
    } catch (cleanupErr) {
      console.error('Error al limpiar credenciales corruptas:', cleanupErr);
    }
  }
  return { user: null, token: null, isAuthenticated: false, isInitialized: true };
};

const initial = getStoredAuth();

export const useAuthStore = create<AuthState>((set) => ({
  user: initial.user,
  token: initial.token,
  isAuthenticated: initial.isAuthenticated,
  isInitialized: initial.isInitialized,

  setAuth: (user, token) => {
    api.setToken(token);
    localStorage.setItem('user', JSON.stringify(user));
    socketService.connect(user.rol, user.id);
    set({ user, token, isAuthenticated: true, isInitialized: true });
  },

  updateCurrentUser: (user) => {
    localStorage.setItem('user', JSON.stringify(user));
    set({ user });
  },

  updateUserPhoto: (fotoUrl: string) => {
    set((state) => {
      if (state.user) {
        const updatedUser = { ...state.user, foto_url: fotoUrl };
        localStorage.setItem('user', JSON.stringify(updatedUser));
        return { user: updatedUser };
      }
      return state;
    });
  },

  logout: () => {
    api.removeToken();
    localStorage.removeItem('user');
    socketService.disconnect();
    set({ user: null, token: null, isAuthenticated: false, isInitialized: true });
  },

  initAuth: () => {
    try {
      const { user, token, isAuthenticated } = getStoredAuth();
      set({ user, token, isAuthenticated, isInitialized: true });
    } catch (err) {
      console.error('Error al inicializar autenticación:', err);
      set({ user: null, token: null, isAuthenticated: false, isInitialized: true });
    }
  },
}));

// Escuchar actualización de foto en tiempo real (fuera del store para que se registre una vez)
socketService.on('usuario_foto_actualizada', (data: { userId: number; fotoUrl: string }) => {
  useAuthStore.setState((state) => {
    if (state.user && state.user.id === data.userId) {
      const updatedUser = { ...state.user, foto_url: data.fotoUrl };
      localStorage.setItem('user', JSON.stringify(updatedUser));
      return { user: updatedUser };
    }
    return state;
  });
});
