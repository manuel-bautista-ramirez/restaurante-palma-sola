import { create } from 'zustand';
import { api, type UserInfo } from '@/services/api';
import { socketService } from '@/services/socket';

interface AuthState {
  user: UserInfo | null;
  isAuthenticated: boolean;
  isInitialized: boolean;
  setAuth: (user: UserInfo) => void;
  updateCurrentUser: (user: UserInfo) => void;
  updateUserPhoto: (fotoUrl: string) => void;
  logout: () => void;
  initAuth: () => void;
}

// La sesión vive en una cookie httpOnly del servidor; aquí solo se guarda
// el perfil del usuario para la UI. La validez real la verifica el backend.
const getStoredAuth = () => {
  try {
    const userStr = typeof window !== 'undefined' ? localStorage.getItem('user') : null;

    if (userStr) {
      const user: UserInfo = JSON.parse(userStr);
      // Conectar socket automáticamente si hay un usuario almacenado
      socketService.connect(user.rol, user.id);
      return { user, isAuthenticated: true, isInitialized: true };
    }
  } catch (err) {
    console.error('Error al leer credenciales almacenadas:', err);
    try {
      localStorage.removeItem('user');
    } catch (cleanupErr) {
      console.error('Error al limpiar credenciales corruptas:', cleanupErr);
    }
  }
  return { user: null, isAuthenticated: false, isInitialized: true };
};

const initial = getStoredAuth();

export const useAuthStore = create<AuthState>((set) => ({
  user: initial.user,
  isAuthenticated: initial.isAuthenticated,
  isInitialized: initial.isInitialized,

  setAuth: (user) => {
    localStorage.setItem('user', JSON.stringify(user));
    socketService.connect(user.rol, user.id);
    set({ user, isAuthenticated: true, isInitialized: true });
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
    api.logout();
    localStorage.removeItem('user');
    socketService.disconnect();
    set({ user: null, isAuthenticated: false, isInitialized: true });
  },

  initAuth: () => {
    try {
      const { user, isAuthenticated } = getStoredAuth();
      set({ user, isAuthenticated, isInitialized: true });
    } catch (err) {
      console.error('Error al inicializar autenticación:', err);
      set({ user: null, isAuthenticated: false, isInitialized: true });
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
