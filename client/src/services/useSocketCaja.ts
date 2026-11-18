import { useEffect } from 'react';
import { socketService } from './socket';
import { useAuthStore } from '@/stores/authStore';
import { SOCKET_EVENTS, USER_ROLES } from '@/constants/domain';;
import type { SocketPagoPayload, SocketMesaEstadoPayload } from './socketTypes';

export function useSocketCaja(onCuentaActualizada: () => void) {
  const { user } = useAuthStore();

  useEffect(() => {
    if (!user) return;

    // Permitir meseros, cajeros y administradores en la vista de caja
    if (user.rol !== USER_ROLES.CASHIER && user.rol !== USER_ROLES.ADMIN && user.rol !== USER_ROLES.WAITER) return;

    // Conectar a sala según rol
    socketService.connect(user.rol);

    // Escuchar cuando se procesa un pago para recargar cuentas
    const handlePagoProcesado = (data: SocketPagoPayload) => {
      console.log('🔔 Pago procesado, recargando cuentas...', data);
      onCuentaActualizada();
    };

    // Escuchar cuando se confirma un pago para recargar cuentas
    const handlePagoConfirmado = (data: SocketPagoPayload) => {
      console.log('🔔 Pago confirmado, recargando cuentas...', data);
      onCuentaActualizada();
    };

    // Escuchar cuando se procesa un pago pendiente para recargar cuentas
    const handlePagoPendiente = (data: SocketPagoPayload) => {
      console.log('🔔 Pago pendiente procesado, recargando cuentas...', data);
      onCuentaActualizada();
    };

    // También escuchar cambios de estado de mesas
    const handleEstadoMesaActualizado = (data: SocketMesaEstadoPayload) => {
      console.log('🔔 Estado de mesa actualizado, recargando cuentas...', data);
      onCuentaActualizada();
    };

    socketService.on(SOCKET_EVENTS.PAGO_PROCESADO, handlePagoProcesado);
    socketService.on(SOCKET_EVENTS.PAGO_CONFIRMADO, handlePagoConfirmado);
    socketService.on(SOCKET_EVENTS.PAGO_PENDIENTE, handlePagoPendiente);
    socketService.on(SOCKET_EVENTS.ESTADO_MESA_ACTUALIZADO, handleEstadoMesaActualizado);

    return () => {
      socketService.off(SOCKET_EVENTS.PAGO_PROCESADO, handlePagoProcesado);
      socketService.off(SOCKET_EVENTS.PAGO_CONFIRMADO, handlePagoConfirmado);
      socketService.off(SOCKET_EVENTS.PAGO_PENDIENTE, handlePagoPendiente);
      socketService.off(SOCKET_EVENTS.ESTADO_MESA_ACTUALIZADO, handleEstadoMesaActualizado);
    };
  }, [user, onCuentaActualizada]);
}