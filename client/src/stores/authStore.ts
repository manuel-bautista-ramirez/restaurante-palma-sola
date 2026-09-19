import { create } from 'zustand';
import { api, type UserInfo } from '@/services/api';
import { socketService } from '@/services/socket';

interface AuthState {
  user: UserInfo | null;
  token: string | null;
  isAuthenticated: boolean;
  setAuth: (user: UserInfo, token: string) => void;
  logout: () => void;
  initAuth: () => void;
}

export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  token: null,
  isAuthenticated: false,

  setAuth: (user, token) => {
    api.setToken(token);
    localStorage.setItem('user', JSON.stringify(user));
    socketService.connect(user.rol);
    set({ user, token, isAuthenticated: true });
  },

  logout: () => {
    api.removeToken();
    localStorage.removeItem('user');
    socketService.disconnect();
    set({ user: null, token: null, isAuthenticated: false });
  },

  initAuth: () => {
    const token = api.getToken();
    const userStr = localStorage.getItem('user');

    if (token && userStr) {
      try {
        const user: UserInfo = JSON.parse(userStr);
        socketService.connect(user.rol);
        set({ user, token, isAuthenticated: true });
      } catch {
        api.removeToken();
        localStorage.removeItem('user');
        set({ user: null, token: null, isAuthenticated: false });
      }
    } else {
      set({ user: null, token: null, isAuthenticated: false });
    }
  },
}));
