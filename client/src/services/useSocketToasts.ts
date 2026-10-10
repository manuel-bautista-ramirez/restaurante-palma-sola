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

    // 1. Notificación para Cocineros cuando entra una nueva comanda
    const handleComandaCocina = (data: any) => {
      if (user.rol !== 'cocinero') return;
      addToast({
        title: `¡Nueva Comanda para Cocina! 🔥`,
        description: `Mesa #${data.mesa_numero} • ${data.items?.length || 1} platillo(s) por marchar`,
        type: 'order',
        duration: 6000,
      });
    };

    // 2. Notificación para Barman cuando entra una nueva bebida
    const handleComandaBar = (data: any) => {
      if (user.rol !== 'barman') return;
      addToast({
        title: `¡Nueva Comanda para Bar! 🍸`,
        description: `Mesa #${data.mesa_numero} • ${data.items?.length || 1} bebida(s) por preparar`,
        type: 'order',
        duration: 6000,
      });
    };

    // 3. Notificación para el área de cocina/bar cuando un item pasa a listo
    const handleItemListoArea = (data: any) => {
      // Solo mostrar a cocineros y barmans del área correspondiente
      if (user.rol !== 'cocinero' && user.rol !== 'barman') return;
      addToast({
        title: `¡Mesero Notificado!`,
        description: `El mesero fue avisado para recoger: ${data.nombre || 'el platillo'} (Mesa #${data.mesa_numero})`,
        type: 'info',
        duration: 4000,
      });
    };

    // 4. Notificación para el Mesero específico asignado al pedido
    const handleItemListo = (data: any) => {
      // Solo para meseros (los administradores reciben item_estado_actualizado)
      if (user.rol !== 'mesero') return;
      if (data.destinatario_id !== undefined && Number(data.destinatario_id) !== Number(user.id)) return;

      const esResponsable = data.es_responsable === true
        || Number(data.mesero_responsable_id) === Number(user.id);
      const isBar = data.area === 'bar';
      addToast({
        title: esResponsable
          ? (isBar ? '🍸 ¡Bebida lista en barra!' : '🔔 ¡Pendiente a entregar!')
          : (isBar ? '🍸 Bebida lista en barra (Apoyo)' : '🔔 Aviso de apoyo'),
        description: `${data.nombre} listo en ${isBar ? 'barra' : 'cocina'} — Mesa #${data.mesa_numero}. ${esResponsable ? `Tú eres el responsable.${data.mesero_ayudante_nombre ? ` ${data.mesero_ayudante_nombre} registró este pedido para apoyarte.` : ''} Recoge y entrega ${isBar ? 'la bebida' : 'el platillo'}.` : `El responsable es ${data.mesero_responsable_nombre || 'el mesero asignado'}.`}`,
        type: 'ready',
        duration: 8000,
      });
    };

    // 5. Notificación cuando una cuenta se paga en caja (para meseros y administradores)
    const handlePagoProcesado = (data: any) => {
      // Los cajeros ya tienen su confirmación visual directa en pantalla
      if (user.rol === 'cajero') return;
      addToast({
        title: `¡Pago Registrado en Caja! 💳`,
        description: `Cuenta #${data.cuentaId || data.cuenta_id} liquidada exitosamente`,
        type: 'success',
        duration: 5000,
      });
    };

    // 6. Notificación para cambios de estado de items (exclusivo para cocineros/barman)
    const handleItemEstadoCambiadoArea = (data: any) => {
      if (user.rol !== 'cocinero' && user.rol !== 'barman') return;

      // 'listo' ya es notificado por handleItemListoArea
      if (data.estado === 'listo') return;

      const estadoMessages: Record<string, { title: string; description: string; type: string }> = {
        'en_preparacion': {
          title: '🔥 Iniciando Preparación',
          description: `${data.productoNombre} de Mesa #${data.mesaNumero} está en preparación`,
          type: 'info'
        },
        'servido': {
          title: '🍽️ Orden Servida',
          description: `${data.productoNombre} de Mesa #${data.mesaNumero} servido`,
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

    // 7. Notificación para meseros y administradores sobre cambios clave en preparación/servido/entrega
    const handleItemEstadoActualizado = (data: any) => {
      // Meseros reciben notificación cuando su orden se está sirviendo
      // Administradores reciben notificaciones generales
      if (user.rol !== 'administrador' && user.rol !== 'mesero') return;

      const estadoMessages: Record<string, { title: string; description: string; type: string }> = {
        'servido': {
          title: '🍽️ Pedido Servido',
          description: `${data.productoNombre || 'Platillo'} de Mesa #${data.mesaNumero} se está sirviendo en cocina`,
          type: 'info'
        },
        'listo': {
          title: data.area === 'bar' ? '🍸 Bebida Lista en Barra' : '🔔 Platillo Listo en Barra',
          description: `${data.productoNombre || (data.area === 'bar' ? 'Bebida' : 'Platillo')} de Mesa #${data.mesaNumero} listo para recoger`,
          type: 'info'
        },
        'entregado': {
          title: '🎉 Orden Entregada',
          description: `${data.productoNombre || 'Platillo'} de Mesa #${data.mesaNumero} entregado al cliente`,
          type: 'success'
        }
      };

      // Si es mesero, solo mostrar 'servido' aquí (porque 'listo' ya tiene handleItemListo)
      if (user.rol === 'mesero' && data.estado !== 'servido') return;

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
