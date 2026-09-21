import { useEffect } from 'react';
import { socketService } from './socket';
import { useAuthStore } from '@/stores/authStore';

export function useSocketCaja(onCuentaActualizada: () => void) {
  const { user } = useAuthStore();

  useEffect(() => {
    if (!user) return;

    // Permitir meseros, cajeros y administradores en la vista de caja
    if (user.rol !== 'cajero' && user.rol !== 'administrador' && user.rol !== 'mesero') return;

    // Conectar a sala según rol
    socketService.connect(user.rol);

    // Escuchar cuando se procesa un pago para recargar cuentas
    const handlePagoProcesado = (data: any) => {
      console.log('🔔 Pago procesado, recargando cuentas...', data);
      onCuentaActualizada();
    };

    // Escuchar cuando se confirma un pago para recargar cuentas
    const handlePagoConfirmado = (data: any) => {
      console.log('🔔 Pago confirmado, recargando cuentas...', data);
      onCuentaActualizada();
    };

    // Escuchar cuando se procesa un pago pendiente para recargar cuentas
    const handlePagoPendiente = (data: any) => {
      console.log('🔔 Pago pendiente procesado, recargando cuentas...', data);
      onCuentaActualizada();
    };

    // También escuchar cambios de estado de mesas
    const handleEstadoMesaActualizado = (data: any) => {
      console.log('🔔 Estado de mesa actualizado, recargando cuentas...', data);
      onCuentaActualizada();
    };

    socketService.on('pago_procesado', handlePagoProcesado);
    socketService.on('pago_confirmado', handlePagoConfirmado);
    socketService.on('pago_pendiente', handlePagoPendiente);
    socketService.on('estado_mesa_actualizado', handleEstadoMesaActualizado);

    return () => {
      socketService.off('pago_procesado', handlePagoProcesado);
      socketService.off('pago_confirmado', handlePagoConfirmado);
      socketService.off('pago_pendiente', handlePagoPendiente);
      socketService.off('estado_mesa_actualizado', handleEstadoMesaActualizado);
    };
  }, [user, onCuentaActualizada]);
}