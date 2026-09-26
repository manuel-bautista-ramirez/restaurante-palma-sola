import { io, Socket } from 'socket.io-client';

// Detectar la IP actual de forma dinámica
const getSocketUrl = () => {
  if (typeof window !== 'undefined') {
    // Use the current hostname to support both localhost and network access
    const hostname = window.location.hostname;
    const socketUrl = `http://${hostname}:3001`;
    console.log('🔌 Socket URL dinámica:', socketUrl);
    return socketUrl;
  }
  return (typeof process !== 'undefined' && process.env.NEXT_PUBLIC_WS_URL) || 'http://localhost:3001';
};

const SOCKET_URL = getSocketUrl();

class SocketService {
  private socket: Socket | null = null;
  private currentRole: string | null = null;
  private currentUserId: number | null = null;

  connect(rol?: string, userId?: number): Socket {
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
          this.socket?.emit('unirse_sala', { rol: this.currentRole, userId: this.currentUserId });
          console.log(`🔌 Unido a sala: ${this.currentRole} (user_${this.currentUserId})`);
        }
      });

      this.socket.on('disconnect', (reason) => {
        console.log('🔌 Desconectado de WebSockets:', reason);
      });

      // Escuchar confirmación de unión a sala
      this.socket.on('welcome', (data: any) => {
        console.log('🔌 Mensaje de bienvenida recibido:', data);
      });
    }

    // Siempre actualizar rol y userId si se proporcionan
    if (rol !== undefined) {
      this.currentRole = rol;
    }
    if (userId !== undefined) {
      this.currentUserId = userId;
    }

    // Unirse a sala si está conectado y hay cambios
    if (this.socket.connected && (rol !== undefined || userId !== undefined)) {
      this.socket.emit('unirse_sala', { rol: this.currentRole, userId: this.currentUserId });
      console.log(`🔌 Unido a sala: ${this.currentRole} (user_${this.currentUserId})`);
    }

    return this.socket;
  }

  joinRole(rol: string, userId?: number) {
    this.currentRole = rol;
    if (userId !== undefined) {
      this.currentUserId = userId;
    }
    if (this.socket?.connected) {
      this.socket.emit('unirse_sala', { rol: this.currentRole, userId: this.currentUserId });
      console.log(`🔌 Unido a sala: ${this.currentRole} (user_${this.currentUserId})`);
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
