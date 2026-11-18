import { useEffect } from 'react';
import { socketService } from './socket';
import { useToastStore } from '@/stores/toastStore';
import { useAuthStore } from '@/stores/authStore';
import { ITEM_STATES, PRODUCT_AREAS, SOCKET_EVENTS, USER_ROLES } from '@/constants/domain';
import type { SocketComandaPayload, SocketItemEstadoPayload, SocketItemListoAreaPayload, SocketItemListoPayload, SocketPagoPayload } from './socketTypes';

export function useSocketToasts() {
  const { addToast } = useToastStore();
  const { user } = useAuthStore();

  useEffect(() => {
    if (!user) return;

    // Asegurar conexión a sala según rol
    socketService.connect(user.rol, user.id);

    // 1. Notificación para Cocineros cuando entra una nueva comanda
    const handleComandaCocina = (data: SocketComandaPayload) => {
      if (user.rol !== USER_ROLES.COOK) return;
      addToast({
        title: `Nueva Comanda para Cocina`,
        description: `Mesa #${data.mesa_numero} • ${data.items?.length || 1} platillo(s) por marchar`,
        type: 'order',
        duration: 6000,
      });
    };

    // 2. Notificación para Barman cuando entra una nueva bebida
    const handleComandaBar = (data: SocketComandaPayload) => {
      if (user.rol !== USER_ROLES.BARTENDER) return;
      addToast({
        title: `Nueva Comanda para Bar`,
        description: `Mesa #${data.mesa_numero} • ${data.items?.length || 1} bebida(s) por preparar`,
        type: 'order',
        duration: 6000,
      });
    };

    // 3. Notificación para el área de cocina/bar cuando un item pasa a listo
    const handleItemListoArea = (data: SocketItemListoAreaPayload) => {
      // Solo mostrar a cocineros y barmans del área correspondiente
      if (user.rol !== USER_ROLES.COOK && user.rol !== USER_ROLES.BARTENDER) return;
      addToast({
        title: `¡Mesero Notificado!`,
        description: `El mesero fue avisado para recoger: ${data.nombre || 'el platillo'} (Mesa #${data.mesa_numero})`,
        type: 'info',
        duration: 4000,
      });
    };

    // 4. Notificación para el Mesero específico asignado al pedido
    const handleItemListo = (data: SocketItemListoPayload) => {
      // Solo para meseros (los administradores reciben item_estado_actualizado)
      if (user.rol !== USER_ROLES.WAITER) return;
      if (data.destinatario_id !== undefined && Number(data.destinatario_id) !== Number(user.id)) return;

      const esResponsable = data.es_responsable === true
        || Number(data.mesero_responsable_id) === Number(user.id);
      const isBar = data.area === PRODUCT_AREAS.BAR;
      addToast({
        title: esResponsable
          ? (isBar ? 'Bebida lista en barra' : 'Pendiente a entregar')
          : (isBar ? 'Bebida lista en barra (Apoyo)' : 'Aviso de apoyo'),
        description: `${data.nombre} listo en ${isBar ? 'barra' : 'cocina'} — Mesa #${data.mesa_numero}. ${esResponsable ? `Tú eres el responsable.${data.mesero_ayudante_nombre ? ` ${data.mesero_ayudante_nombre} registró este pedido para apoyarte.` : ''} Recoge y entrega ${isBar ? 'la bebida' : 'el platillo'}.` : `El responsable es ${data.mesero_responsable_nombre || 'el mesero asignado'}.`}`,
        type: 'success',
        duration: 8000,
      });
    };

    // 5. Notificación cuando una cuenta se paga en caja (para meseros y administradores)
    const handlePagoProcesado = (data: SocketPagoPayload) => {
      // Los cajeros ya tienen su confirmación visual directa en pantalla
      if (user.rol === USER_ROLES.CASHIER) return;
      addToast({
        title: `Pago Registrado en Caja`,
        description: `Cuenta #${data.cuentaId || data.cuenta_id} liquidada exitosamente`,
        type: 'success',
        duration: 5000,
      });
    };

    // 6. Notificación para cambios de estado de items (exclusivo para cocineros/barman)
    const handleItemEstadoCambiadoArea = (data: SocketItemEstadoPayload) => {
      if (user.rol !== USER_ROLES.COOK && user.rol !== USER_ROLES.BARTENDER) return;

      // 'listo' ya es notificado por handleItemListoArea
      if (data.estado === ITEM_STATES.READY) return;

      const estadoMessages: Record<string, { title: string; description: string; type: string }> = {
        [ITEM_STATES.IN_PREPARATION]: {
          title: 'Iniciando Preparación',
          description: `${data.productoNombre} de Mesa #${data.mesaNumero} está en preparación`,
          type: 'info'
        },
        [ITEM_STATES.SERVED]: {
          title: 'Orden Servida',
          description: `${data.productoNombre} de Mesa #${data.mesaNumero} servido`,
          type: 'info'
        },
        [ITEM_STATES.DELIVERED]: {
          title: 'Orden Entregada',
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

    // 7. Notificación para meseros y administradores sobre cambios clave en preparación/servido/entrega
    const handleItemEstadoActualizado = (data: SocketItemEstadoPayload) => {
      // Meseros reciben notificación cuando su orden se está sirviendo
      // Administradores reciben notificaciones generales
      if (user.rol !== USER_ROLES.ADMIN && user.rol !== USER_ROLES.WAITER) return;

      const estadoMessages: Record<string, { title: string; description: string; type: string }> = {
        [ITEM_STATES.SERVED]: {
          title: 'Sirviendo Pedido',
          description: `${data.productoNombre || 'Platillo'} de Mesa #${data.mesaNumero} se está sirviendo en cocina`,
          type: 'info'
        },
        [ITEM_STATES.READY]: {
          title: data.area === PRODUCT_AREAS.BAR ? 'Bebida Lista en Barra' : 'Platillo Listo en Barra',
          description: `${data.productoNombre || (data.area === PRODUCT_AREAS.BAR ? 'Bebida' : 'Platillo')} de Mesa #${data.mesaNumero} listo para recoger`,
          type: 'success'
        },
        [ITEM_STATES.DELIVERED]: {
          title: 'Orden Entregada',
          description: `${data.productoNombre || 'Platillo'} de Mesa #${data.mesaNumero} entregado al cliente`,
          type: 'success'
        }
      };

      // Si es mesero, solo mostrar 'servido' aquí (porque 'listo' ya tiene handleItemListo)
      if (user.rol === USER_ROLES.WAITER && data.estado !== ITEM_STATES.SERVED) return;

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

    socketService.on(SOCKET_EVENTS.COMANDA_COCINA, handleComandaCocina);
    socketService.on(SOCKET_EVENTS.COMANDA_BAR, handleComandaBar);
    socketService.on(SOCKET_EVENTS.ITEM_LISTO_AREA, handleItemListoArea);
    socketService.on(SOCKET_EVENTS.ITEM_LISTO, handleItemListo);
    socketService.on(SOCKET_EVENTS.PAGO_PROCESADO, handlePagoProcesado);
    socketService.on(SOCKET_EVENTS.ITEM_ESTADO_CAMBIADO_AREA, handleItemEstadoCambiadoArea);
    socketService.on(SOCKET_EVENTS.ITEM_ESTADO_ACTUALIZADO, handleItemEstadoActualizado);

    return () => {
      socketService.off(SOCKET_EVENTS.COMANDA_COCINA, handleComandaCocina);
      socketService.off(SOCKET_EVENTS.COMANDA_BAR, handleComandaBar);
      socketService.off(SOCKET_EVENTS.ITEM_LISTO_AREA, handleItemListoArea);
      socketService.off(SOCKET_EVENTS.ITEM_LISTO, handleItemListo);
      socketService.off(SOCKET_EVENTS.PAGO_PROCESADO, handlePagoProcesado);
      socketService.off(SOCKET_EVENTS.ITEM_ESTADO_CAMBIADO_AREA, handleItemEstadoCambiadoArea);
      socketService.off(SOCKET_EVENTS.ITEM_ESTADO_ACTUALIZADO, handleItemEstadoActualizado);
    };
  }, [user, addToast]);
}
