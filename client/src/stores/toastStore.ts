import { create } from 'zustand';

export type ToastType = 'success' | 'order' | 'ready' | 'info' | 'warning';

export interface ToastItem {
  id: string;
  title: string;
  description?: string;
  type: ToastType;
  duration?: number;
}

interface ToastState {
  toasts: ToastItem[];
  addToast: (toast: Omit<ToastItem, 'id'>) => void;
  removeToast: (id: string) => void;
}

// Rate limiter de audio para evitar superposición cacofónica de timbres
let lastChimeTime = 0;

const playChime = (type: ToastType) => {
  const now = Date.now();
  if (now - lastChimeTime < 400) {
    return;
  }
  lastChimeTime = now;

  try {
    const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();

    if (type === 'order') {
      // Chime alegre de nueva comanda marchada (C5 -> E5 -> G5)
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(523.25, audioCtx.currentTime);
      osc.frequency.setValueAtTime(659.25, audioCtx.currentTime + 0.1);
      osc.frequency.setValueAtTime(783.99, audioCtx.currentTime + 0.2);
      gain.gain.setValueAtTime(0.2, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.5);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.5);
    } else if (type === 'ready') {
      // Timbre de servicio: ¡Platillo Listo!
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, audioCtx.currentTime);
      osc.frequency.setValueAtTime(1174.66, audioCtx.currentTime + 0.12);
      gain.gain.setValueAtTime(0.25, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.45);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.45);
    } else if (type === 'success') {
      // Notificación suave de éxito o cobro
      osc.type = 'sine';
      osc.frequency.setValueAtTime(587.33, audioCtx.currentTime);
      osc.frequency.setValueAtTime(880, audioCtx.currentTime + 0.12);
      gain.gain.setValueAtTime(0.18, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.4);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.4);
    } else if (type === 'info') {
      // Notificación de información (cambio de estado)
      osc.type = 'sine';
      osc.frequency.setValueAtTime(440, audioCtx.currentTime);
      osc.frequency.setValueAtTime(523.25, audioCtx.currentTime + 0.1);
      gain.gain.setValueAtTime(0.15, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.3);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.3);
    }
  } catch {
    // Si el navegador no permite reproducir audio antes de un toque, continuar silenciosamente
  }
};

// Historial reciente de toasts para deduplicación estricta
const recentToastsMap = new Map<string, number>();

export const useToastStore = create<ToastState>((set) => ({
  toasts: [],
  addToast: (toast) => {
    const fingerprint = `${toast.title.trim()}__${(toast.description || '').trim()}`;
    const now = Date.now();
    const lastSeen = recentToastsMap.get(fingerprint);

    // Si ya se mostró una notificación exactamente igual en los últimos 2500ms, ignorar el duplicado
    if (lastSeen && now - lastSeen < 2500) {
      return;
    }

    recentToastsMap.set(fingerprint, now);

    // Limpieza periódica del mapa de duplicados
    if (recentToastsMap.size > 50) {
      for (const [key, time] of recentToastsMap.entries()) {
        if (now - time > 10000) {
          recentToastsMap.delete(key);
        }
      }
    }

    const id = `${now}-${Math.random().toString(36).substring(2, 9)}`;
    const duration = toast.duration || 4500;
    const newItem: ToastItem = { ...toast, id, duration };

    playChime(toast.type);

    set((state) => {
      // También verificar si ya está visible exactamente el mismo título
      const yaVisible = state.toasts.some(
        (t) => t.title === toast.title && t.description === toast.description
      );
      if (yaVisible) {
        return state;
      }
      return {
        toasts: [newItem, ...state.toasts.slice(0, 3)], // Mantener máximo 4 a la vez
      };
    });

    setTimeout(() => {
      set((state) => ({
        toasts: state.toasts.filter((t) => t.id !== id),
      }));
    }, duration);
  },
  removeToast: (id) => {
    set((state) => ({
      toasts: state.toasts.filter((t) => t.id !== id),
    }));
  },
}));
