import { useEffect } from 'react';
import { socketService } from './socket';
import { useToastStore } from '@/stores/toastStore';
import { useAuthStore } from '@/stores/authStore';

export function useSocketToasts() {
  const { addToast } = useToastStore();
  const { user } = useAuthStore();

  useEffect(() => {
    if (!user) return;

    // Asegurar conexión a sala según rol
    socketService.connect(user.rol);

    // 1. Notificación para Cocineros
    const handleComandaCocina = (data: any) => {
      addToast({
        title: `¡Nueva Comanda para Cocina! 🔥`,
        description: `Mesa #${data.mesa_numero} • ${data.items?.length || 1} platillo(s) por marchar`,
        type: 'order',
        duration: 6000,
      });
    };

    // 2. Notificación para Barman
    const handleComandaBar = (data: any) => {
      addToast({
        title: `¡Nueva Comanda para Bar! 🍸`,
        description: `Mesa #${data.mesa_numero} • ${data.items?.length || 1} bebida(s) por preparar`,
        type: 'order',
        duration: 6000,
      });
    };

    // 3. Notificación SOLO para Meseros cuando un plato o bebida está listo para recoger
    const handleItemListo = (data: any) => {
      // El servidor ya emite item_listo solo a la sala 'mesero',
      // pero añadimos una guarda por si el usuario tiene rol mixto.
      if (user.rol !== 'mesero' && user.rol !== 'administrador') return;
      addToast({
        title: `🔔 ¡Pendiente a entregar!`,
        description: `${data.nombre} listo en barra — Mesa #${data.mesa_numero}. ¡Entregar a comensales!`,
        type: 'ready',
        duration: 8000,
      });
    };

    // 4. Notificación para todos cuando una cuenta se paga
    const handlePagoProcesado = (data: any) => {
      addToast({
        title: `¡Pago Registrado en Caja! 💳`,
        description: `Cuenta #${data.cuentaId} liquidada exitosamente`,
        type: 'success',
        duration: 5000,
      });
    };

    socketService.on('comanda_cocina', handleComandaCocina);
    socketService.on('comanda_bar', handleComandaBar);
    socketService.on('item_listo', handleItemListo);
    socketService.on('pago_procesado', handlePagoProcesado);

    return () => {
      socketService.off('comanda_cocina', handleComandaCocina);
      socketService.off('comanda_bar', handleComandaBar);
      socketService.off('item_listo', handleItemListo);
      socketService.off('pago_procesado', handlePagoProcesado);
    };
  }, [user, addToast]);
}
