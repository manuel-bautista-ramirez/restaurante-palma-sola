import { useEffect } from 'react';
import { socketService } from './socket';
import { useAuthStore } from '@/stores/authStore';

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