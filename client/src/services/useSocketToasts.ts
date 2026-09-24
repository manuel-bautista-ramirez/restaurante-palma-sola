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
    socketService.connect(user.rol, user.id);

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

    // 3. Notificación para el área de cocina/bar cuando un item está listo
    const handleItemListoArea = (data: any) => {
      // Solo mostrar a cocineros y barmans
      if (user.rol !== 'cocinero' && user.rol !== 'barman' && user.rol !== 'administrador') return;
      addToast({
        title: `¡Mesero Notificado!`,
        description: `El mesero fue avisado para pasar a recoger el platillo`,
        type: 'info',
        duration: 4000,
      });
    };

    // 4. Notificación SOLO para el Mesero específico cuando un plato o bebida está listo para recoger
    const handleItemListo = (data: any) => {
      // El servidor ahora envía item_listo solo al mesero específico que atiende esa mesa
      // No necesitamos verificar rol aquí porque el servidor ya filtra por userId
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

    // 5. Notificación para cambios de estado de items (para cocineros/barman)
    const handleItemEstadoCambiadoArea = (data: any) => {
      // Solo mostrar notificaciones a cocineros y barman
      if (user.rol !== 'cocinero' && user.rol !== 'barman') return;

      // No mostrar notificación para 'listo' porque ya es manejada por handleItemListoArea
      if (data.estado === 'listo') return;

      const estadoMessages: Record<string, { title: string; description: string; type: string }> = {
        'en_preparacion': {
          title: '🔥 Iniciando Preparación',
          description: `${data.productoNombre} de Mesa #${data.mesaNumero} está en preparación`,
          type: 'info'
        },
        'servido': {
          title: '🍽️ Orden Servida',
          description: `${data.productoNombre} de Mesa #${data.mesaNumero} servido. ¡Notificar al mesero!`,
          type: 'info'
        },
        'entregado': {
          title: '🎉 Orden Entregada',
          description: `${data.productoNombre} de Mesa #${data.mesaNumero} entregado al cliente`,
          type: 'success'
        }
      };

      const message = estadoMessages[data.estado];
      if (message) {
        addToast({
          title: message.title,
          description: message.description,
          type: message.type as any,
          duration: 4000,
        });
      }
    };

    // 6. Notificación para administradores cuando items salen a barra o se entregan
    const handleItemEstadoActualizado = (data: any) => {
      // Solo mostrar notificaciones a administradores
      if (user.rol !== 'administrador') return;

      const estadoMessages: Record<string, { title: string; description: string; type: string }> = {
        'listo': {
          title: '🍽️ Platillo Listo en Barra',
          description: `${data.productoNombre} de Mesa #${data.mesaNumero} listo para recoger`,
          type: 'info'
        },
        'entregado': {
          title: '🎉 Orden Entregada',
          description: `${data.productoNombre} de Mesa #${data.mesaNumero} entregado al cliente`,
          type: 'success'
        }
      };

      const message = estadoMessages[data.estado];
      if (message) {
        addToast({
          title: message.title,
          description: message.description,
          type: message.type as any,
          duration: 4000,
        });
      }
    };

    socketService.on('comanda_cocina', handleComandaCocina);
    socketService.on('comanda_bar', handleComandaBar);
    socketService.on('item_listo_area', handleItemListoArea);
    socketService.on('item_listo', handleItemListo);
    socketService.on('pago_procesado', handlePagoProcesado);
    socketService.on('item_estado_cambiado_area', handleItemEstadoCambiadoArea);
    socketService.on('item_estado_actualizado', handleItemEstadoActualizado);

    return () => {
      socketService.off('comanda_cocina', handleComandaCocina);
      socketService.off('comanda_bar', handleComandaBar);
      socketService.off('item_listo_area', handleItemListoArea);
      socketService.off('item_listo', handleItemListo);
      socketService.off('pago_procesado', handlePagoProcesado);
      socketService.off('item_estado_cambiado_area', handleItemEstadoCambiadoArea);
      socketService.off('item_estado_actualizado', handleItemEstadoActualizado);
    };
  }, [user, addToast]);
}
