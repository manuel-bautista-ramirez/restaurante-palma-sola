import { io, Socket } from 'socket.io-client';

// Detectar la IP actual de forma dinámica
const getSocketUrl = () => {
  if (typeof window !== 'undefined') {
    // Use the current hostname to support both localhost and network access
    const hostname = window.location.hostname;
    return `http://${hostname}:3001`;
  }
  return (typeof process !== 'undefined' && process.env.NEXT_PUBLIC_WS_URL) || 'http://localhost:3001';
};

const SOCKET_URL = getSocketUrl();

class SocketService {
  private socket: Socket | null = null;
  private currentRole: string | null = null;

  connect(rol?: string): Socket {
    if (!this.socket) {
      this.socket = io(SOCKET_URL, {
        path: '/ws',
        transports: ['websocket', 'polling'],
        withCredentials: true,
        autoConnect: true,
        reconnection: true,
        reconnectionAttempts: Infinity,
        reconnectionDelay: 1000,
      });

      this.socket.on('connect', () => {
        console.log('🔌 Conectado a WebSockets:', this.socket?.id);
        if (this.currentRole) {
          this.socket?.emit('unirse_sala', this.currentRole);
        }
      });

      this.socket.on('disconnect', (reason) => {
        console.log('🔌 Desconectado de WebSockets:', reason);
      });
    }

    if (rol && rol !== this.currentRole) {
      this.currentRole = rol;
      if (this.socket.connected) {
        this.socket.emit('unirse_sala', rol);
      }
    }

    return this.socket;
  }

  joinRole(rol: string) {
    this.currentRole = rol;
    if (this.socket?.connected) {
      this.socket.emit('unirse_sala', rol);
    }
  }

  on(event: string, callback: (...args: any[]) => void) {
    this.socket?.on(event, callback);
  }

  off(event: string, callback?: (...args: any[]) => void) {
    if (callback) {
      this.socket?.off(event, callback);
    } else {
      this.socket?.off(event);
    }
  }

  emit(event: string, data?: any) {
    this.socket?.emit(event, data);
  }

  disconnect() {
    if (this.socket) {
      this.socket.disconnect();
      this.socket = null;
      this.currentRole = null;
    }
  }
}

export const socketService = new SocketService();
