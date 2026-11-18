import { create } from 'zustand';
import { api, type UserInfo } from '@/services/api';
import { socketService } from '@/services/socket';
import { SOCKET_EVENTS } from '@/constants/domain';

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
// foto_url (blob base64) NO se persiste en localStorage: se hidrata en memoria
// desde GET /auth/me para no inflar el almacenamiento ni cargarlo en cada arranque.
const persistUser = (user: UserInfo) => {
  const { foto_url: _foto, ...rest } = user;
  localStorage.setItem('user', JSON.stringify(rest));
};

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
    persistUser(user);
    socketService.connect(user.rol, user.id);
    set({ user, isAuthenticated: true, isInitialized: true });
  },

  updateCurrentUser: (user) => {
    persistUser(user);
    set({ user });
  },

  updateUserPhoto: (fotoUrl: string) => {
    set((state) => {
      if (state.user) {
        const updatedUser = { ...state.user, foto_url: fotoUrl };
        persistUser(updatedUser);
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

// Hidratación única por sesión: recupera el perfil completo (incl. foto_url)
// y valida que la cookie de sesión siga vigente. Si el servidor responde 401,
// handleApiError ya redirige a /login; errores de red se ignoran para no
// cerrar sesión por una caída temporal del servidor.
if (typeof window !== 'undefined' && initial.isAuthenticated) {
  api.getMe()
    .then(({ user }) => {
      useAuthStore.getState().updateCurrentUser(user);
    })
    .catch(() => {
      // Sesión inválida (401) ya es manejada por handleApiError; el resto se ignora
    });
}

// Escuchar actualización de foto en tiempo real (fuera del store para que se registre una vez)
socketService.on(SOCKET_EVENTS.USUARIO_FOTO_ACTUALIZADA, (data: { userId: number }) => {
  const state = useAuthStore.getState();
  if (state.user && state.user.id === data.userId) {
    // Recargar el perfil para obtener la nueva foto sin persistir el blob
    api.getMe()
      .then(({ user }) => useAuthStore.getState().updateCurrentUser(user))
      .catch(() => {});
  }
});
