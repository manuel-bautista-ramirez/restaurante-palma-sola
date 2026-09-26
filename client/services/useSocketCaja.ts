import { useEffect } from 'react';
import { io } from 'socket.io-client';
import type { Socket } from 'socket.io-client';
import { useAuthStore } from '@/stores/authStore';

const socketService = (() => {
  let socket: Socket | null = null;

  return {
    connect(rol: string) {
      if (!socket) {
        socket = io(
          (import.meta.env as unknown as Record<string, string | undefined>).VITE_SOCKET_URL ??
            window.location.origin,
          {
          autoConnect: false,
          query: { rol },
          },
        );
      }

      if (!socket.connected) socket.connect();
    },
    on(event: string, handler: (data: any) => void) {
      socket?.on(event, handler);
    },
    off(event: string, handler: (data: any) => void) {
      socket?.off(event, handler);
    },
  };
})();

export function useSocketCaja(onCuentaActualizada: () => void) {
  const { user } = useAuthStore();

  useEffect(() => {
    if (!user) return;

    // Solo para cajeros y administradores
    if (user.rol !== 'cajero' && user.rol !== 'administrador') return;

    // Conectar a sala según rol
    socketService.connect(user.rol);

    // Escuchar cuando se procesa un pago para recargar cuentas
    const handlePagoProcesado = (data: any) => {
      console.log('🔔 Pago procesado, recargando cuentas...', data);
      onCuentaActualizada();
    };

    // También escuchar cambios de estado de mesas
    const handleEstadoMesaActualizado = (data: any) => {
      console.log('🔔 Estado de mesa actualizado, recargando cuentas...', data);
      onCuentaActualizada();
    };

    socketService.on('pago_procesado', handlePagoProcesado);
    socketService.on('estado_mesa_actualizado', handleEstadoMesaActualizado);

    return () => {
      socketService.off('pago_procesado', handlePagoProcesado);
      socketService.off('estado_mesa_actualizado', handleEstadoMesaActualizado);
    };
  }, [user, onCuentaActualizada]);
}