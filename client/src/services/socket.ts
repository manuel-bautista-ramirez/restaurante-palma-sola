import { io, Socket } from 'socket.io-client';
import { SOCKET_EVENTS } from '@/constants/domain';
import type { SocketPayloads } from './socketTypes';

type SocketEventName = keyof SocketPayloads;
type SocketEventPayload<E extends SocketEventName> = SocketPayloads[E];
type SocketEventCallback<E extends SocketEventName> = (payload: SocketEventPayload<E>) => void;

// Detectar la IP actual de forma dinámica
const getSocketUrl = () => {
  if (typeof window !== 'undefined') {
    // Use the current hostname to support both localhost and network access
    const hostname = window.location.hostname;
    // socket.io-client convierte https→wss automáticamente
    const protocol = window.location.protocol === 'https:' ? 'https' : 'http';
    const socketUrl = `${protocol}://${hostname}:3001`;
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
    // Actualizar rol y userId siempre
    if (rol !== undefined) {
      this.currentRole = rol;
    }
    if (userId !== undefined) {
      this.currentUserId = userId;
    }

    // Crear nuevo socket solo si no existe
    if (!this.socket) {
      this.socket = io(SOCKET_URL, {
        path: '/ws',
        transports: ['websocket', 'polling'],
        // La cookie httpOnly de sesión se envía automáticamente en el handshake
        withCredentials: true,
        autoConnect: true,
        reconnection: true,
        reconnectionAttempts: Infinity,
        // Backoff exponencial: 1s → hasta 30s entre reintentos.
        // Evita que pestañas con sesión inválida inunden la consola y el servidor.
        reconnectionDelay: 1000,
        reconnectionDelayMax: 30000,
        randomizationFactor: 0.5,
      });

      this.socket.on('connect', () => {
        console.log('🔌 Conectado a WebSockets:', this.socket?.id);
        if (this.currentRole) {
          this.socket?.emit(SOCKET_EVENTS.UNIRSE_SALA, { rol: this.currentRole, userId: this.currentUserId });
          console.log(`🔌 Unido a sala: ${this.currentRole} (user_${this.currentUserId})`);
        }
      });

      this.socket.on('connect_error', (error) => {
        console.error('🔌 Error de conexión WebSocket:', error);
      });

      this.socket.on('disconnect', (reason) => {
        console.log('🔌 Desconectado de WebSockets:', reason);
      });

      // Escuchar confirmación de unión a sala
      this.socket.on(SOCKET_EVENTS.WELCOME, (data) => {
        console.log('🔌 Mensaje de bienvenida recibido:', data);
      });

      // Escuchar cierre de sesión forzosa (usuario desactivado o eliminado por el administrador)
      this.socket.on(SOCKET_EVENTS.SESION_CERRADA, (data) => {
        console.warn('🔒 Sesión cerrada forzosamente por WebSocket:', data);
        console.warn('🔒 Usuario actual:', this.currentUserId);
        console.warn('🔒 Datos del evento:', JSON.stringify(data));
        this.forceLogout(data?.motivo);
      });

      this.socket.on(SOCKET_EVENTS.USUARIO_INACTIVO, (data) => {
        console.warn('🔒 Evento usuario_inactivo recibido:', data);
        if (typeof window !== 'undefined') {
          try {
            const userStr = localStorage.getItem('user');
            if (userStr) {
              const u = JSON.parse(userStr);
              if (data.userId && Number(u.id) === Number(data.userId)) {
                this.forceLogout(data?.motivo);
              }
            }
          } catch (e) {
            // ignore
          }
        }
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
      this.socket.emit(SOCKET_EVENTS.UNIRSE_SALA, { rol: this.currentRole, userId: this.currentUserId });
      console.log(`🔌 Unido a sala: ${this.currentRole} (user_${this.currentUserId})`);
      console.log(`🔌 Socket connected: ${this.socket.connected}`);
      console.log(`🔌 Socket ID: ${this.socket.id}`);
    }

    return this.socket;
  }

  joinRole(rol: string, userId?: number) {
    this.currentRole = rol;
    if (userId !== undefined) {
      this.currentUserId = userId;
    }
    if (this.socket?.connected) {
      this.socket.emit(SOCKET_EVENTS.UNIRSE_SALA, { rol: this.currentRole, userId: this.currentUserId });
      console.log(`🔌 Unido a sala: ${this.currentRole} (user_${this.currentUserId})`);
    }
  }

  on<E extends SocketEventName>(event: E, callback: SocketEventCallback<E>) {
    this.socket?.on(event, callback as any);
  }

  off<E extends SocketEventName>(event: E, callback?: SocketEventCallback<E>) {
    if (callback) {
      this.socket?.off(event, callback as any);
    } else {
      this.socket?.off(event);
    }
  }

  emit<E extends SocketEventName>(event: E, data?: SocketEventPayload<E>) {
    this.socket?.emit(event, data);
  }

  emitWithAck<T>(event: SocketEventName, data?: SocketPayloads[SocketEventName]): Promise<T> {
    if (!this.socket?.connected) {
      return Promise.reject(new Error('No hay conexión con el servidor en tiempo real.'));
    }

    return new Promise((resolve, reject) => {
      this.socket!.timeout(5000).emit(event, data, (error: Error | null, response: T) => {
        if (error) {
          reject(error);
          return;
        }
        resolve(response);
      });
    });
  }

  private forceLogout(motivo?: string) {
    if (typeof window !== 'undefined') {
      try {
        localStorage.removeItem('user');
        sessionStorage.clear();
      } catch (e) {
        // ignore
      }
      this.disconnect();
      console.warn('🔒 Redirigiendo a /login por desconexión forzosa:', motivo);
      window.location.replace('/login');
    }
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
