import { useEffect, useState, useCallback, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
import { useTableStore } from '@/stores/tableStore';
import { useToastStore } from '@/stores/toastStore';
import { useAuthStore } from '@/stores/authStore';
import { socketService } from '@/services/socket';
import { api, type Mesa, type Pedido, type Producto } from '@/services/api';
import Icon from '@/components/ui/Icon';
import ModalPortal from '@/components/ui/ModalPortal';
import { MesasSkeleton } from '@/components/ui/Skeleton';
import { useDelayedLoading } from '@/hooks/useDelayedLoading';

const ESTADOS_CONFIG: Record<
  Mesa['estado'],
  { label: string; bg: string; border: string; badge: string; text: string; icon: string }
> = {
  disponible: {
    label: 'Disponible',
    bg: 'bg-emerald-950/20 hover:bg-emerald-900/30 border-emerald-500/40 hover:border-emerald-400',
    border: 'border-emerald-500',
    badge: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
    text: 'text-emerald-400',
    icon: 'solar:check-circle-bold',
  },
  ocupada: {
    label: 'Pedido',
    bg: 'bg-blue-950/20 hover:bg-blue-900/30 border-blue-500/40 hover:border-blue-400',
    border: 'border-blue-500',
    badge: 'bg-blue-500/20 text-blue-300 border-blue-500/40',
    text: 'text-blue-400',
    icon: 'solar:notes-bold',
  },
  en_proceso: {
    label: 'Preparando',
    bg: 'bg-amber-950/20 hover:bg-amber-900/30 border-amber-500/40 hover:border-amber-400',
    border: 'border-amber-500',
    badge: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
    text: 'text-amber-400',
    icon: 'solar:fire-bold',
  },
  servido: {
    label: 'Pedido Servido',
    bg: 'bg-purple-950/20 hover:bg-purple-900/30 border-purple-500/40 hover:border-purple-400',
    border: 'border-purple-500',
    badge: 'bg-purple-500/20 text-purple-300 border-purple-500/40',
    text: 'text-purple-400',
    icon: 'solar:dish-bold',
  },
  esperando_pago: {
    label: 'Esperando Pago',
    bg: 'bg-yellow-950/20 hover:bg-yellow-900/30 border-yellow-500/40 hover:border-yellow-400',
    border: 'border-yellow-500',
    badge: 'bg-yellow-500/20 text-yellow-300 border-yellow-500/40',
    text: 'text-yellow-400',
    icon: 'solar:wallet-money-bold',
  },
  pagada: {
    label: 'Pagada / Limpiar',
    bg: 'bg-slate-900/30 hover:bg-slate-800/40 border-slate-700 hover:border-slate-600',
    border: 'border-slate-600',
    badge: 'bg-slate-800 text-slate-400 border-slate-700',
    text: 'text-slate-400',
    icon: 'solar:broom-bold',
  },
  reservada: {
    label: 'Reservada',
    bg: 'bg-cyan-950/20 hover:bg-cyan-900/30 border-cyan-500/40 hover:border-cyan-400',
    border: 'border-cyan-500',
    badge: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40',
    text: 'text-cyan-400',
    icon: 'solar:clock-circle-bold',
  },
  fuera_de_servicio: {
    label: 'Fuera de Servicio',
    bg: 'bg-rose-950/20 hover:bg-rose-900/30 border-rose-500/40 hover:border-rose-400',
    border: 'border-rose-500',
    badge: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
    text: 'text-rose-400',
    icon: 'solar:shield-cross-bold',
  },
};

const isItemBar = (area?: string | null): boolean => {
  if (!area) return false;
  const a = area.toLowerCase().trim();
  return a === 'bar' || a === 'barra' || a === 'bebida' || a === 'bebidas';
};

export default function MesasPage() {
  const {
    mesas,
    mesasAtendidas,
    setMesasAtendidas,
    mesasEnCaptura,
    setMesasEnCaptura,
    loading,
    loadMesas,
    updateMesaLocal,
    filtroEstado,
    setFiltroEstado,
  } = useTableStore();
  const { addToast } = useToastStore();
  const { user } = useAuthStore();
  const router = useRouter();

  const [pedidos, setPedidos] = useState<Pedido[] | null>(null);
  const showSkeleton = useDelayedLoading(loading || pedidos === null);
  const [modalMesa, setModalMesa] = useState<Mesa | null>(null);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [procesandoItemIds, setProcesandoItemIds] = useState<Set<number>>(new Set());
  const [itemAEliminar, setItemAEliminar] = useState<{
    pedidoId: number;
    itemId: number;
    nombreProducto: string;
    cantidad: number;
  } | null>(null);
  const [eliminandoItem, setEliminandoItem] = useState(false);

  const [itemACambiar, setItemACambiar] = useState<{
    pedidoId: number;
    itemId: number;
    nombreProducto: string;
    cantidad: number;
    precioUnitario: number;
    observaciones?: string | null;
  } | null>(null);
  const [menuProductos, setMenuProductos] = useState<Producto[]>([]);
  const [cargandoMenuProductos, setCargandoMenuProductos] = useState(false);
  const [productoSeleccionadoId, setProductoSeleccionadoId] = useState<number | null>(null);
  const [nuevaCantidadCambio, setNuevaCantidadCambio] = useState<number>(1);
  const [nuevasObservacionesCambio, setNuevasObservacionesCambio] = useState<string>('');
  const [busquedaProductoCambio, setBusquedaProductoCambio] = useState<string>('');
  const [filtroCategoriaCambio, setFiltroCategoriaCambio] = useState<string>('todos');
  const [cambiandoItem, setCambiandoItem] = useState(false);

  const [soloMisMesas, setSoloMisMesas] = useState(false);
  const [filtroZona, setFiltroZona] = useState<string>('todas');

  const cargarPedidos = useCallback(async () => {
    try {
      // Cargar todas las órdenes activas para que el plano de mesas identifique
      // el estado global y a qué mesero pertenece cada mesa
      const data = await api.getPedidos();
      setPedidos(data);
    } catch (err) {
      console.error('Error al cargar pedidos:', err);
      addToast({
        title: 'Error de conexión',
        description: 'No se pudieron cargar los pedidos. Verifique su conexión.',
        type: 'warning',
        duration: 3000,
      });
    }
  }, [addToast]);

  useEffect(() => {
    loadMesas();
    cargarPedidos();

    const timerInterval = setInterval(() => setCurrentTime(Date.now()), 5000);

    const handleMesaActualizada = (data: { mesaId: number; estado: Mesa['estado'] }) => {
      updateMesaLocal(data.mesaId, data.estado);
      loadMesas();
      cargarPedidos();
    };

    const handlePagoProcesado = (data: { mesaId: number }) => {
      if (data?.mesaId) {
        updateMesaLocal(data.mesaId, 'disponible');
      }
      loadMesas();
      cargarPedidos();
    };

    const handleItemActualizado = () => {
      // Recargar cuando el item cambia de estado (preparando, servido, listo, entregado)
      cargarPedidos();
      loadMesas();
    };

    const handleComandaCreada = () => {
      cargarPedidos();
      loadMesas();
    };

    const handleMesasAtendidas = (list: any[]) => {
      if (Array.isArray(list)) {
        setMesasAtendidas(list);
      }
    };

    const handleMesasEnCaptura = (list: any[]) => {
      if (Array.isArray(list)) {
        setMesasEnCaptura(list);
      }
    };

    socketService.emit('obtener_mesas_atendidas');
    socketService.emit('obtener_mesas_en_captura');
    socketService.on('estado_mesa_actualizado', handleMesaActualizada);
    socketService.on('pago_procesado', handlePagoProcesado);
    socketService.on('item_estado_actualizado', handleItemActualizado);
    socketService.on('comanda_creada', handleComandaCreada);
    socketService.on('mesas_atendidas_actualizadas', handleMesasAtendidas);
    socketService.on('mesas_en_captura_actualizadas', handleMesasEnCaptura);

    return () => {
      clearInterval(timerInterval);
      socketService.off('estado_mesa_actualizado', handleMesaActualizada);
      socketService.off('pago_procesado', handlePagoProcesado);
      socketService.off('item_estado_actualizado', handleItemActualizado);
      socketService.off('comanda_creada', handleComandaCreada);
      socketService.off('mesas_atendidas_actualizadas', handleMesasAtendidas);
      socketService.off('mesas_en_captura_actualizadas', handleMesasEnCaptura);
    };
  }, [loadMesas, updateMesaLocal, cargarPedidos, setMesasAtendidas, setMesasEnCaptura]);

  // Helper para obtener el label dinámico del estado
  const getEstadoLabel = useCallback((mesa: Mesa, estadoEfectivo: Mesa['estado']): string => {
    if (!mesa) return ESTADOS_CONFIG[estadoEfectivo]?.label || estadoEfectivo;

    // Los estados administrativos mantienen su label original
    if (estadoEfectivo === 'fuera_de_servicio' || estadoEfectivo === 'reservada') {
      return ESTADOS_CONFIG[estadoEfectivo]?.label || estadoEfectivo;
    }

    // Buscar todos los pedidos no cancelados de esta mesa
    const pedidosMesa = pedidos?.filter((p) => p.mesa_id === mesa.id && p.estado !== 'cancelado') || [];
    const todosItemsMesa = pedidosMesa.flatMap((p) => p.items || []);

    if (todosItemsMesa.length > 0) {
      const todosSirviendo = todosItemsMesa.every((i) => i.estado_item === 'servido');
      const todosListos = todosItemsMesa.every((i) => i.estado_item === 'listo');
      const todosEnEntrega = todosItemsMesa.every((i) => i.estado_item === 'en_entrega');

      if (todosSirviendo) return 'Sirviendo';
      if (todosListos) return 'En barra';
      if (todosEnEntrega) return 'Llevando';

      // Si hay mezcla de estados, dar prioridad al estado más relevante
      const tieneListos = todosItemsMesa.some((i) => i.estado_item === 'listo');
      const tieneEnEntrega = todosItemsMesa.some((i) => i.estado_item === 'en_entrega');
      const tieneSirviendo = todosItemsMesa.some((i) => i.estado_item === 'servido');

      if (tieneListos) return 'En barra'; // Prioridad: items listos para entregar
      if (tieneEnEntrega) return 'Llevando'; // Prioridad: items en entrega
      if (tieneSirviendo) return 'Sirviendo'; // Prioridad: items sirviendo
    }

    return ESTADOS_CONFIG[estadoEfectivo]?.label || estadoEfectivo;
  }, [pedidos]);

  // El estado global de la mesa se calcula dinámicamente según el ciclo de vida de sus comandas
  const getEstadoEfectivoMesa = useCallback((mesa: Mesa): Mesa['estado'] => {
    if (!mesa || !mesa.estado) return 'disponible';

    // Los estados administrativos se mantienen tal cual
    if (mesa.estado === 'fuera_de_servicio' || mesa.estado === 'reservada') return mesa.estado;

    // Buscar todos los pedidos no cancelados de esta mesa
    const pedidosMesa = pedidos?.filter((p) => p.mesa_id === mesa.id && p.estado !== 'cancelado') || [];
    const todosItemsMesa = pedidosMesa.flatMap((p) => p.items || []);

    if (todosItemsMesa.length > 0) {
      // Verificar si TODOS los items están en el mismo estado
      const todosSirviendo = todosItemsMesa.every((i) => i.estado_item === 'servido');
      const todosListos = todosItemsMesa.every((i) => i.estado_item === 'listo');
      const todosEnEntrega = todosItemsMesa.every((i) => i.estado_item === 'en_entrega');
      const todosEnPreparacion = todosItemsMesa.every((i) => i.estado_item === 'en_preparacion');
      const todosPendientes = todosItemsMesa.every((i) => i.estado_item === 'pendiente');
      const todosEntregados = todosItemsMesa.every((i) => i.estado_item === 'entregado');

      // 1. Si TODOS están sirviendo -> usar estado 'servido' pero con contexto especial
      if (todosSirviendo) {
        return 'servido'; // "Sirviendo" (se ajustará el label dinámicamente)
      }

      // 2. Si TODOS están listos en barra -> usar estado 'servido' pero con contexto especial
      if (todosListos) {
        return 'servido'; // "En barra" (se ajustará el label dinámicamente)
      }

      // 3. Si TODOS están en entrega -> 'servido' (Sirviendo)
      if (todosEnEntrega) {
        return 'servido'; // "Llevando" (se ajustará el label dinámicamente)
      }

      // 4. Si TODOS están en preparación -> 'en_proceso' (Preparando)
      if (todosEnPreparacion) {
        return 'en_proceso'; // "Preparando"
      }

      // 5. Si TODOS están pendientes -> 'ocupada' (Pedido)
      if (todosPendientes) {
        return 'ocupada'; // "Pedido"
      }

      // 6. Si TODOS fueron entregados -> 'esperando_pago' (Esperando Pago)
      if (todosEntregados) {
        return 'esperando_pago'; // "Esperando Pago"
      }

      // 7. Si hay mezcla de estados, verificar prioridad
      // Si hay items en entrega -> 'servido' (Sirviendo)
      const tieneEnEntrega = todosItemsMesa.some((i) => i.estado_item === 'en_entrega');
      if (tieneEnEntrega) {
        return 'servido'; // "Sirviendo"
      }

      // Si hay items listos -> 'servido' (Sirviendo)
      const tieneListos = todosItemsMesa.some((i) => i.estado_item === 'listo');
      if (tieneListos) {
        return 'servido'; // "Sirviendo"
      }

      // Si hay items en preparación o sirviendo -> 'en_proceso' (Preparando)
      const tieneEnCocina = todosItemsMesa.some(
        (i) => i.estado_item === 'en_preparacion' || i.estado_item === 'servido'
      );
      if (tieneEnCocina) {
        return 'en_proceso'; // "Preparando"
      }

      // Si hay items pendientes -> 'ocupada' (Pedido)
      const tienePendientes = todosItemsMesa.some((i) => i.estado_item === 'pendiente');
      if (tienePendientes) {
        return 'ocupada'; // "Pedido"
      }
    }

    if (mesa.estado === 'disponible') return 'disponible';
    if (mesa.estado === 'pagada') return 'pagada';

    return mesa.estado;
  }, [pedidos]);

  const zonasDisponibles = useMemo(() => {
    const setZonas = new Set<string>();
    mesas.forEach((m) => {
      if (m.zona && m.zona.trim()) {
        setZonas.add(m.zona.trim());
      }
    });
    return Array.from(setZonas).sort();
  }, [mesas]);

  const mesasFiltradas = mesas.filter((m) => {
    if (!m) return false;
    const estadoMesa = getEstadoEfectivoMesa(m);
    if (filtroEstado !== 'todos' && estadoMesa !== filtroEstado) return false;

    if (filtroZona !== 'todas') {
      const zonaMesa = (m.zona || '').trim().toLowerCase();
      if (zonaMesa !== filtroZona.toLowerCase()) return false;
    }

    if (soloMisMesas && user?.rol === 'mesero') {
      const atencion = mesasAtendidas.find((a) => a.mesaId === m.id);
      const ped = pedidos?.find((p) => p.mesa_id === m.id && p.estado !== 'cancelado');
      const esMia = atencion?.meseroId === user.id ||
        ped?.mesa_mesero_id === user.id ||
        ped?.mesero_id === user.id ||
        (Boolean(user.nombre) && (
          atencion?.meseroNombre?.toLowerCase() === user.nombre.toLowerCase() ||
          ped?.mesa_mesero_nombre?.toLowerCase() === user.nombre.toLowerCase() ||
          ped?.mesero_nombre?.toLowerCase() === user.nombre.toLowerCase()
        ));
      if (!esMia) return false;
    }

    return true;
  });

  const cambiarEstado = async (mesaId: number, nuevoEstado: Mesa['estado']) => {
    try {
      await api.updateEstadoMesa(mesaId, nuevoEstado);
      updateMesaLocal(mesaId, nuevoEstado);
      const cfg = ESTADOS_CONFIG[nuevoEstado];
      addToast({
        title: `Mesa #${modalMesa?.numero} Actualizada`,
        description: `Estado cambiado a ${cfg?.label || nuevoEstado}`,
        type: 'info',
        duration: 3500,
      });
      setModalMesa(null);
    } catch (err: any) {
      alert(err.message || 'Error al cambiar estado');
    }
  };

  const handleLlevarAMesa = async (pedidoId: number, itemId: number, nombreProducto?: string, mesaNumero?: number) => {
    if (procesandoItemIds.has(itemId)) return;
    setProcesandoItemIds((prev) => new Set(prev).add(itemId));

    try {
      await api.updateItemEstado(pedidoId, itemId, 'en_entrega');
      addToast({
        title: `🚶 En camino a la mesa`,
        description: `${nombreProducto || 'Platillo'} retirado de barra. Llevando a Mesa #${mesaNumero || ''}`,
        type: 'info',
        duration: 3500,
      });
      await cargarPedidos();
      await loadMesas();
    } catch (err: any) {
      if (err?.message?.includes('en_entrega')) {
        await cargarPedidos();
        await loadMesas();
        return;
      }
      addToast({
        title: 'Error al cambiar estado',
        description: err.message || 'No se pudo marcar como en entrega',
        type: 'warning',
        duration: 4000,
      });
    } finally {
      setProcesandoItemIds((prev) => {
        const next = new Set(prev);
        next.delete(itemId);
        return next;
      });
    }
  };

  const handleMarcarEntregado = async (pedidoId: number, itemId: number, nombreProducto?: string, mesaNumero?: number) => {
    if (procesandoItemIds.has(itemId)) return;
    setProcesandoItemIds((prev) => new Set(prev).add(itemId));

    try {
      await api.marcarEntregado(pedidoId, itemId);
      addToast({
        title: `¡Platillo Entregado! 🍽️`,
        description: `${nombreProducto || 'Platillo'} entregado en Mesa #${mesaNumero || ''}`,
        type: 'success',
        duration: 3500,
      });
      await cargarPedidos();
      await loadMesas();
    } catch (err: any) {
      if (err?.message?.includes('entregado')) {
        await cargarPedidos();
        await loadMesas();
        return;
      }
      addToast({
        title: 'Error al entregar',
        description: err.message || 'No se pudo marcar como entregado',
        type: 'warning',
        duration: 4000,
      });
    } finally {
      setProcesandoItemIds((prev) => {
        const next = new Set(prev);
        next.delete(itemId);
        return next;
      });
    }
  };

  const handleLlevarTodosMesa = async (items: any[], mesaNumero: number) => {
    const ids = items.map((it) => it.id);
    if (ids.some((id) => procesandoItemIds.has(id))) return;
    setProcesandoItemIds((prev) => {
      const next = new Set(prev);
      ids.forEach((id) => next.add(id));
      return next;
    });

    try {
      await Promise.all(
        items.map((it) => api.updateItemEstado(it.pedidoId, it.id, 'en_entrega'))
      );
      addToast({
        title: `🚶 En camino a Mesa #${mesaNumero}`,
        description: `Se retiraron ${items.length} platillos de la barra`,
        type: 'info',
        duration: 3500,
      });
      await cargarPedidos();
      await loadMesas();
    } catch (err: any) {
      addToast({
        title: 'Error al cambiar estado',
        description: err.message || 'No se pudieron marcar los platillos',
        type: 'warning',
        duration: 4000,
      });
    } finally {
      setProcesandoItemIds((prev) => {
        const next = new Set(prev);
        ids.forEach((id) => next.delete(id));
        return next;
      });
    }
  };

  const handleEntregarTodosMesa = async (items: any[], mesaNumero: number) => {
    const ids = items.map((it) => it.id);
    if (ids.some((id) => procesandoItemIds.has(id))) return;
    setProcesandoItemIds((prev) => {
      const next = new Set(prev);
      ids.forEach((id) => next.add(id));
      return next;
    });

    try {
      await Promise.all(
        items.map((it) => api.marcarEntregado(it.pedidoId, it.id))
      );
      addToast({
        title: `🍽️ ¡Mesa #${mesaNumero} Entregada!`,
        description: `Se entregaron los ${items.length} platillos con éxito`,
        type: 'success',
        duration: 3500,
      });
      await cargarPedidos();
      await loadMesas();
    } catch (err: any) {
      addToast({
        title: 'Error al entregar',
        description: err.message || 'No se pudieron marcar como entregados',
        type: 'warning',
        duration: 4000,
      });
    } finally {
      setProcesandoItemIds((prev) => {
        const next = new Set(prev);
        ids.forEach((id) => next.delete(id));
        return next;
      });
    }
  };

  const handleEliminarItem = (
    pedidoId: number,
    itemId: number,
    nombreProducto?: string,
    cantidad: number = 1
  ) => {
    setItemAEliminar({
      pedidoId,
      itemId,
      nombreProducto: nombreProducto || 'este platillo',
      cantidad,
    });
  };

  const handleConfirmarEliminarItem = async () => {
    if (!itemAEliminar) return;

    setEliminandoItem(true);
    try {
      const res = await api.eliminarItemPedido(itemAEliminar.pedidoId, itemAEliminar.itemId);
      addToast({
        title: 'Platillo Eliminado 🗑️',
        description: res.message || `${itemAEliminar.nombreProducto} eliminado de la comanda`,
        type: 'info',
        duration: 3500,
      });
      setItemAEliminar(null);
      await cargarPedidos();
      await loadMesas();
    } catch (err: any) {
      addToast({
        title: 'No se pudo eliminar',
        description: err?.message || 'El platillo ya se encuentra en preparación en cocina',
        type: 'warning',
        duration: 4500,
      });
    } finally {
      setEliminandoItem(false);
    }
  };

  const handleAbrirModalCambiarItem = async (
    pedidoId: number,
    itemId: number,
    nombreProducto: string,
    cantidad: number,
    precioUnitario: number,
    observaciones?: string | null
  ) => {
    setItemACambiar({
      pedidoId,
      itemId,
      nombreProducto,
      cantidad,
      precioUnitario,
      observaciones,
    });
    setNuevaCantidadCambio(cantidad);
    setNuevasObservacionesCambio(observaciones || '');
    setProductoSeleccionadoId(null);
    setBusquedaProductoCambio('');
    setFiltroCategoriaCambio('todos');

    if (menuProductos.length === 0) {
      setCargandoMenuProductos(true);
      try {
        const prods = await api.getProductos();
        setMenuProductos(prods.filter((p) => Boolean(p.disponible)));
      } catch (err) {
        console.error('Error al cargar productos para cambio:', err);
      } finally {
        setCargandoMenuProductos(false);
      }
    }
  };

  const handleConfirmarCambioItem = async () => {
    if (!itemACambiar || !productoSeleccionadoId) return;

    setCambiandoItem(true);
    try {
      const res = await api.cambiarItemPedido(itemACambiar.pedidoId, itemACambiar.itemId, {
        nuevo_producto_id: productoSeleccionadoId,
        cantidad: nuevaCantidadCambio,
        observaciones: nuevasObservacionesCambio.trim(),
      });
      addToast({
        title: 'Platillo Cambiado 🔄',
        description: res.message || 'Platillo actualizado en la comanda',
        type: 'info',
        duration: 3500,
      });
      setItemACambiar(null);
      await cargarPedidos();
      await loadMesas();
    } catch (err: any) {
      addToast({
        title: 'No se pudo cambiar el platillo',
        description: err?.message || 'Ocurrió un error al intentar cambiar el platillo',
        type: 'warning',
        duration: 4500,
      });
    } finally {
      setCambiandoItem(false);
    }
  };

  const puedeAtenderPedido = (pedido: Pedido) =>
    Number(pedido.mesero_id) === Number(user?.id)
    || Number(pedido.mesa_mesero_id ?? pedido.mesero_id) === Number(user?.id);

  // 1. Platillos listos en barra o pase esperando que el mesero los recoja
  const platillosListosEnPase = pedidos?.flatMap((p) => {
    const mesaAsociada = mesas.find((m) => m.id === p.mesa_id);
    if (!mesaAsociada || mesaAsociada.estado === 'disponible') return [];

    // El responsable y el mesero que capturó el pedido pueden recogerlo.
    if (user?.rol === 'mesero' && !puedeAtenderPedido(p)) return [];

    return (p.items || [])
      .filter((i) => i.estado_item === 'listo')
      .map((i) => ({
        ...i,
        pedidoId: p.id,
        mesaNumero: p.mesa_numero,
        mesaId: p.mesa_id,
        meseroResponsableNombre: p.mesa_mesero_nombre || p.mesero_nombre,
        meseroAyudanteNombre: Number(p.mesero_id) !== Number(p.mesa_mesero_id ?? p.mesero_id)
          ? p.mesero_nombre
          : null,
        pedido_fecha_creacion: p.fecha_creacion,
      }));
  }) || [];

  // 2. Platillos que el mesero ya retiró de cocina y está llevando a las mesas
  const platillosEnEntrega = pedidos?.flatMap((p) => {
    const mesaAsociada = mesas.find((m) => m.id === p.mesa_id);
    if (!mesaAsociada || mesaAsociada.estado === 'disponible') return [];

    // Ambos meseros conservan visibilidad mientras los platillos llegan a la mesa.
    if (user?.rol === 'mesero' && !puedeAtenderPedido(p)) return [];

    return (p.items || [])
      .filter((i) => i.estado_item === 'en_entrega')
      .map((i) => ({
        ...i,
        pedidoId: p.id,
        mesaNumero: p.mesa_numero,
        mesaId: p.mesa_id,
        meseroResponsableNombre: p.mesa_mesero_nombre || p.mesero_nombre,
        meseroAyudanteNombre: Number(p.mesero_id) !== Number(p.mesa_mesero_id ?? p.mesero_id)
          ? p.mesero_nombre
          : null,
      }));
  }) || [];

  // Agrupar platillos por mesa para visualización ordenada y clara
  const gruposListosPorMesa = useMemo(() => {
    const mapa = new Map<number, { mesaNumero: number; mesaId: number; meseroNombre?: string; items: typeof platillosListosEnPase }>();
    platillosListosEnPase.forEach((item) => {
      const num = Number(item.mesaNumero) || 0;
      const existing = mapa.get(num);
      if (existing) {
        existing.items.push(item);
      } else {
        mapa.set(num, {
          mesaNumero: num,
          mesaId: item.mesaId,
          meseroNombre: item.meseroResponsableNombre,
          items: [item],
        });
      }
    });
    return Array.from(mapa.values()).sort((a, b) => a.mesaNumero - b.mesaNumero);
  }, [platillosListosEnPase]);

  const gruposEnEntregaPorMesa = useMemo(() => {
    const mapa = new Map<number, { mesaNumero: number; mesaId: number; meseroNombre?: string; items: typeof platillosEnEntrega }>();
    platillosEnEntrega.forEach((item) => {
      const num = Number(item.mesaNumero) || 0;
      const existing = mapa.get(num);
      if (existing) {
        existing.items.push(item);
      } else {
        mapa.set(num, {
          mesaNumero: num,
          mesaId: item.mesaId,
          meseroNombre: item.meseroResponsableNombre,
          items: [item],
        });
      }
    });
    return Array.from(mapa.values()).sort((a, b) => a.mesaNumero - b.mesaNumero);
  }, [platillosEnEntrega]);

  const contadores = {
    todos: mesas.length,
    disponible: mesas.filter((m) => getEstadoEfectivoMesa(m) === 'disponible').length,
    ocupada: mesas.filter((m) => getEstadoEfectivoMesa(m) === 'ocupada').length,
    en_proceso: mesas.filter((m) => getEstadoEfectivoMesa(m) === 'en_proceso').length,
    servido: mesas.filter((m) => getEstadoEfectivoMesa(m) === 'servido').length,
    esperando_pago: mesas.filter((m) => getEstadoEfectivoMesa(m) === 'esperando_pago').length,
    reservada: mesas.filter((m) => getEstadoEfectivoMesa(m) === 'reservada').length,
    fuera_de_servicio: mesas.filter((m) => getEstadoEfectivoMesa(m) === 'fuera_de_servicio').length,
  };

  // Pedido activo de la mesa seleccionada en modal (sólo si no está disponible/libre)
  const pedidoActivoModal = modalMesa && modalMesa.estado !== 'disponible'
    ? pedidos?.find((p) => p.mesa_id === modalMesa.id && p.estado !== 'cancelado')
    : null;

  // --- HELPERS PARA TIEMPO ---
  const parseDate = (fechaStr: string): number => {
    if (!fechaStr) return 0;
    let safeStr = fechaStr;
    if (fechaStr.length === 19 && fechaStr.includes(' ') && !fechaStr.includes('T')) {
      safeStr = fechaStr.replace(' ', 'T') + 'Z';
    }
    return new Date(safeStr).getTime();
  };

  const getTimeSince = (fecha?: string | null): { label: string; seconds: number } => {
    if (!fecha) return { label: '0 seg', seconds: 0 };
    const diffMs = Math.max(0, currentTime - parseDate(fecha));
    const totalSeg = Math.floor(diffMs / 1000);
    if (totalSeg < 60) return { label: `${totalSeg} seg`, seconds: totalSeg };
    const min = Math.floor(totalSeg / 60);
    if (min < 60) return { label: `${min} min`, seconds: totalSeg };
    const hrs = Math.floor(min / 60);
    const remMin = min % 60;
    return { label: `${hrs}h ${remMin}m`, seconds: totalSeg };
  };

  const getTimeColor = (seconds: number) => {
    if (seconds < 600) return 'text-emerald-400';
    if (seconds < 1200) return 'text-amber-400';
    return 'text-rose-400';
  };

  const getTimeBetween = (from?: string | null, to?: string | null): { label: string; seconds: number } | null => {
    if (!from || !to) return null;
    const diffMs = Math.max(0, parseDate(to) - parseDate(from));
    const totalSeg = Math.floor(diffMs / 1000);
    if (totalSeg < 60) return { label: `${totalSeg} seg`, seconds: totalSeg };
    const min = Math.floor(totalSeg / 60);
    if (min < 60) return { label: `${min} min`, seconds: totalSeg };
    const hrs = Math.floor(min / 60);
    const remMin = min % 60;
    return { label: `${hrs}h ${remMin}m`, seconds: totalSeg };
  };
  // ---------------------------

  return (
    <div className="h-screen bg-slate-950 text-slate-100 flex flex-col overflow-hidden">
      <Navbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 lg:px-8 py-3 sm:py-4 flex flex-col h-full min-h-0 animate-page-enter">
        {/* BANDEJA DE DESPACHO Y CONTROL DE ENTREGA */}
        {(platillosListosEnPase.length > 0 || platillosEnEntrega.length > 0) && (
          <div className="mb-4 shrink-0 bg-linear-to-r from-purple-950/60 via-slate-900/80 to-emerald-950/60 border-2 border-purple-500/50 rounded-3xl p-4 shadow-2xl backdrop-blur-xl animate-toast-slide-in space-y-4">
            {/* Paso 1: Listos en barra para recoger */}
            {platillosListosEnPase.length > 0 && (
              <div>
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <span className="relative flex h-3 w-3">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-purple-400 opacity-75"></span>
                      <span className="relative inline-flex rounded-full h-3 w-3 bg-purple-500"></span>
                    </span>
                    <h2 className="text-sm font-black text-white font-display flex items-center gap-1.5 uppercase tracking-wider">
                      <Icon icon="solar:bell-bing-bold" className="w-4 h-4 text-purple-400 animate-pulse" />
                      1. Listos en barra para recoger ({platillosListosEnPase.length} en {gruposListosPorMesa.length} {gruposListosPorMesa.length === 1 ? 'mesa' : 'mesas'})
                    </h2>
                  </div>
                  <span className="text-[11px] font-bold text-slate-400">Recoge en barra y marca que te lo llevas</span>
                </div>

                {/* Lista dividida por Mesa */}
                <div className="space-y-3">
                  {gruposListosPorMesa.map((grupo) => {
                    const mesaInfo = mesas.find((m) => m.numero === grupo.mesaNumero || m.id === grupo.mesaId);
                    return (
                      <div
                        key={`grupo-listo-mesa-${grupo.mesaNumero}`}
                        className="bg-slate-900/90 border border-purple-500/40 rounded-2xl p-3 shadow-lg shadow-purple-950/20"
                      >
                        {/* Encabezado de la Mesa */}
                        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 mb-2.5 border-b border-purple-500/20">
                          <div className="flex items-center gap-2.5">
                            <div className="flex items-center gap-1.5 bg-purple-500/20 border border-purple-500/50 px-3 py-1 rounded-xl">
                              <Icon icon="solar:chair-bold" className="w-4 h-4 text-purple-300" />
                              <span className="text-sm font-black text-white font-display tracking-wide">
                                Mesa #{grupo.mesaNumero}
                              </span>
                              {mesaInfo?.zona && (
                                <span className="text-[10px] font-extrabold text-cyan-300 bg-cyan-950/80 border border-cyan-500/40 px-1.5 py-0.5 rounded-md flex items-center gap-1">
                                  <Icon icon="solar:map-point-linear" className="w-2.5 h-2.5 text-cyan-400" />
                                  {mesaInfo.zona}
                                </span>
                              )}
                            </div>

                            <span className="text-xs font-bold text-purple-200 bg-purple-950/80 border border-purple-800/60 px-2.5 py-0.5 rounded-lg">
                              {grupo.items.length} {grupo.items.length === 1 ? 'platillo listo' : 'platillos listos'}
                            </span>

                            {user?.rol === 'administrador' && grupo.meseroNombre && (
                              <span className="text-xs text-blue-300 font-medium flex items-center gap-1 bg-blue-950/60 border border-blue-800/40 px-2 py-0.5 rounded-lg">
                                <Icon icon="solar:user-bold" className="w-3.5 h-3.5 text-blue-400" />
                                {grupo.meseroNombre}
                              </span>
                            )}
                          </div>

                          {/* Botón Llevar Todo de esta mesa */}
                          {grupo.items.length > 1 && (
                            <button
                              disabled={grupo.items.some((it) => procesandoItemIds.has(it.id))}
                              onClick={() => handleLlevarTodosMesa(grupo.items, grupo.mesaNumero)}
                              className="py-1.5 px-3 bg-linear-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-xl text-xs font-black shadow-md shadow-blue-600/30 flex items-center gap-1.5 transition"
                              title={`Llevar los ${grupo.items.length} platillos de Mesa #${grupo.mesaNumero}`}
                            >
                              <Icon icon="solar:delivery-bold" className="w-4 h-4" />
                              <span>Llevar todos ({grupo.items.length})</span>
                            </button>
                          )}
                        </div>

                        {/* Platillos de esta mesa en una sola línea con scroll horizontal */}
                        <div className="flex items-stretch gap-2.5 overflow-x-auto overscroll-x-contain pb-2 pt-0.5">
                          {grupo.items.map((item) => (
                            <div
                              key={`listo-${item.pedidoId}-${item.id}`}
                              className="w-70 sm:w-[320px] shrink-0 bg-slate-950/80 border border-slate-800 hover:border-purple-500/50 rounded-xl p-2.5 flex items-center justify-between gap-2.5 transition shadow-sm"
                            >
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-1.5 mb-0.5">
                                  <span className={`text-[10px] uppercase font-black flex items-center gap-1 border px-1.5 py-0.5 rounded ${isItemBar(item.area)
                                    ? 'text-cyan-300 bg-cyan-950/80 border-cyan-500/40'
                                    : 'text-purple-300 bg-purple-950/80 border-purple-500/40'
                                    }`}>
                                    <Icon
                                      icon={isItemBar(item.area) ? 'solar:wineglass-triangle-bold' : 'solar:chef-hat-bold'}
                                      className={`w-3 h-3 ${isItemBar(item.area) ? 'text-cyan-400' : 'text-purple-400'}`}
                                    />
                                    {item.area}
                                  </span>
                                </div>
                                <p className="text-xs font-black text-white truncate" title={item.producto_nombre}>{item.cantidad}x {item.producto_nombre}</p>
                                <p className="text-[9px] text-slate-400 truncate">
                                  Responsable: {item.meseroResponsableNombre}
                                  {item.meseroAyudanteNombre && ` · Apoyo: ${item.meseroAyudanteNombre}`}
                                </p>
                                {item.observaciones && (
                                  <p className="text-[10px] text-amber-300 truncate font-medium" title={item.observaciones}>Nota: {item.observaciones}</p>
                                )}
                                {item.fecha_listo && (() => {
                                  const t = getTimeSince(item.fecha_listo);
                                  return (
                                    <span className={`text-[9px] font-semibold flex items-center gap-0.5 mt-0.5 ${getTimeColor(t.seconds)}`}>
                                      <Icon icon="solar:clock-circle-bold" className="w-2.5 h-2.5" />
                                      Esperando hace {t.label}
                                    </span>
                                  );
                                })()}
                              </div>

                              <button
                                disabled={procesandoItemIds.has(item.id)}
                                onClick={() => handleLlevarAMesa(item.pedidoId, item.id, item.producto_nombre, item.mesaNumero)}
                                className={`shrink-0 py-1.5 px-2.5 bg-linear-to-r from-blue-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500 text-white rounded-lg text-[11px] font-black shadow-md shadow-blue-600/30 flex items-center gap-1 transition ${procesandoItemIds.has(item.id) ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`}
                                title="Marcar que lo llevas a la mesa"
                              >
                                <Icon icon={procesandoItemIds.has(item.id) ? 'solar:refresh-circle-bold' : 'solar:walking-round-bold'} className={`w-3.5 h-3.5 ${procesandoItemIds.has(item.id) ? 'animate-spin' : ''}`} />
                                <span>{procesandoItemIds.has(item.id) ? '...' : 'Llevar'}</span>
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Paso 2: Llevando a las mesas — Confirmar entrega */}
            {platillosEnEntrega.length > 0 && (
              <div className={platillosListosEnPase.length > 0 ? 'pt-3 border-t border-slate-800' : ''}>
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <span className="relative flex h-3 w-3">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-cyan-400 opacity-75"></span>
                      <span className="relative inline-flex rounded-full h-3 w-3 bg-cyan-500"></span>
                    </span>
                    <h2 className="text-sm font-black text-cyan-200 font-display flex items-center gap-1.5 uppercase tracking-wider">
                      <Icon icon="solar:walking-round-bold" className="w-4 h-4 text-cyan-400 animate-pulse" />
                      2. Llevando a las mesas ({platillosEnEntrega.length} en {gruposEnEntregaPorMesa.length} {gruposEnEntregaPorMesa.length === 1 ? 'mesa' : 'mesas'}) — Confirmar al entregar
                    </h2>
                  </div>
                  <span className="text-[11px] font-bold text-slate-400">Marca como entregado al colocar en mesa</span>
                </div>

                {/* Lista dividida por Mesa */}
                <div className="space-y-3">
                  {gruposEnEntregaPorMesa.map((grupo) => {
                    const mesaInfo = mesas.find((m) => m.numero === grupo.mesaNumero || m.id === grupo.mesaId);
                    return (
                      <div
                        key={`grupo-entrega-mesa-${grupo.mesaNumero}`}
                        className="bg-slate-900/90 border border-cyan-500/40 rounded-2xl p-3 shadow-lg shadow-cyan-950/20"
                      >
                        {/* Encabezado de la Mesa */}
                        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 mb-2.5 border-b border-cyan-500/20">
                          <div className="flex items-center gap-2.5">
                            <div className="flex items-center gap-1.5 bg-cyan-500/20 border border-cyan-500/50 px-3 py-1 rounded-xl">
                              <Icon icon="solar:chair-bold" className="w-4 h-4 text-cyan-300" />
                              <span className="text-sm font-black text-white font-display tracking-wide">
                                Mesa #{grupo.mesaNumero}
                              </span>
                              {mesaInfo?.zona && (
                                <span className="text-[10px] font-extrabold text-cyan-300 bg-cyan-950/80 border border-cyan-500/40 px-1.5 py-0.5 rounded-md flex items-center gap-1">
                                  <Icon icon="solar:map-point-linear" className="w-2.5 h-2.5 text-cyan-400" />
                                  {mesaInfo.zona}
                                </span>
                              )}
                            </div>

                            <span className="text-xs font-bold text-cyan-200 bg-cyan-950/80 border border-cyan-800/60 px-2.5 py-0.5 rounded-lg flex items-center gap-1">
                              <Icon icon="solar:walking-round-bold" className="w-3.5 h-3.5 text-cyan-400" />
                              {grupo.items.length} en camino
                            </span>

                            {user?.rol === 'administrador' && grupo.meseroNombre && (
                              <span className="text-xs text-blue-300 font-medium flex items-center gap-1 bg-blue-950/60 border border-blue-800/40 px-2 py-0.5 rounded-lg">
                                <Icon icon="solar:user-bold" className="w-3.5 h-3.5 text-blue-400" />
                                {grupo.meseroNombre}
                              </span>
                            )}
                          </div>

                          {/* Botón Entregar Todo en esta mesa */}
                          {grupo.items.length > 1 && (
                            <button
                              disabled={grupo.items.some((it) => procesandoItemIds.has(it.id))}
                              onClick={() => handleEntregarTodosMesa(grupo.items, grupo.mesaNumero)}
                              className="py-1.5 px-3 bg-linear-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-xl text-xs font-black shadow-md shadow-emerald-600/30 flex items-center gap-1.5 transition"
                              title={`Marcar todos los platillos de Mesa #${grupo.mesaNumero} como entregados`}
                            >
                              <Icon icon="solar:check-circle-bold" className="w-4 h-4" />
                              <span>Entregar todos ({grupo.items.length})</span>
                            </button>
                          )}
                        </div>

                        {/* Platillos de esta mesa en una sola línea con scroll horizontal */}
                        <div className="flex items-stretch gap-2.5 overflow-x-auto overscroll-x-contain pb-2 pt-0.5">
                          {grupo.items.map((item) => (
                            <div
                              key={`entrega-${item.pedidoId}-${item.id}`}
                              className="w-70 sm:w-[320px] shrink-0 bg-slate-950/80 border border-slate-800 hover:border-cyan-500/50 rounded-xl p-2.5 flex items-center justify-between gap-2.5 transition shadow-sm"
                            >
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-1.5 mb-0.5">
                                  <span className="text-[10px] uppercase font-black text-cyan-400 flex items-center gap-1 bg-slate-900 border border-slate-800 px-1.5 py-0.5 rounded">
                                    <Icon icon="solar:walking-round-bold" className="w-3 h-3" />
                                    En camino
                                  </span>
                                </div>
                                <p className="text-xs font-black text-white truncate" title={item.producto_nombre}>{item.cantidad}x {item.producto_nombre}</p>
                                <p className="text-[9px] text-slate-400 truncate">
                                  Responsable: {item.meseroResponsableNombre}
                                  {item.meseroAyudanteNombre && ` · Apoyo: ${item.meseroAyudanteNombre}`}
                                </p>
                                {item.observaciones && (
                                  <p className="text-[10px] text-amber-300 truncate font-medium" title={item.observaciones}>Nota: {item.observaciones}</p>
                                )}
                              </div>

                              <button
                                disabled={procesandoItemIds.has(item.id)}
                                onClick={() => handleMarcarEntregado(item.pedidoId, item.id, item.producto_nombre, item.mesaNumero)}
                                className={`shrink-0 py-1.5 px-2.5 bg-linear-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white rounded-lg text-[11px] font-black shadow-md shadow-emerald-600/30 flex items-center gap-1 transition ${procesandoItemIds.has(item.id) ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer animate-pulse'}`}
                                title="Confirmar que ya lo entregaste en la mesa"
                              >
                                <Icon icon={procesandoItemIds.has(item.id) ? 'solar:refresh-circle-bold' : 'solar:check-circle-bold'} className={`w-3.5 h-3.5 ${procesandoItemIds.has(item.id) ? 'animate-spin' : ''}`} />
                                <span>{procesandoItemIds.has(item.id) ? '...' : 'Entregar'}</span>
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Encabezado y Filtros */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-4 shrink-0">
          <div>
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
                <Icon icon="solar:table-bold" className="w-6 h-6" />
              </div>
              <div>
                <h1 className="text-2xl font-black tracking-tight text-white font-display flex items-center gap-2">
                  <span>Plano de Mesas</span>
                  <span className="text-xs bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 px-2.5 py-0.5 rounded-full font-bold">
                    Mesas: {mesas.length}
                  </span>
                </h1>
                <p className="text-xs text-slate-400 font-medium">
                  Control táctil de comandas, platillos en cocina/bar y entrega de servicio
                </p>
              </div>
            </div>
          </div>

          {/* Filtros de Estado */}
          <div className="flex flex-wrap gap-1.5 bg-slate-900/60 p-1.5 rounded-2xl border border-slate-800">
            {[
              { id: 'todos', label: 'Todas', count: contadores.todos, icon: 'solar:layers-minimalistic-bold' },
              { id: 'disponible', label: 'Libres', count: contadores.disponible, icon: 'solar:check-circle-bold' },
              { id: 'ocupada', label: 'Pedido', count: contadores.ocupada, icon: 'solar:notes-bold' },
              { id: 'en_proceso', label: 'Preparando', count: contadores.en_proceso, icon: 'solar:fire-bold' },
              { id: 'servido', label: 'Servidas', count: contadores.servido, icon: 'solar:dish-bold' },
              { id: 'esperando_pago', label: 'Cuenta', count: contadores.esperando_pago, icon: 'solar:wallet-money-bold' },
              { id: 'reservada', label: 'Reservadas', count: contadores.reservada, icon: 'solar:clock-circle-bold' },
              { id: 'fuera_de_servicio', label: 'Fuera Serv.', count: contadores.fuera_de_servicio, icon: 'solar:shield-cross-bold' },
            ].map((f) => (
              <button
                key={f.id}
                onClick={() => setFiltroEstado(f.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${filtroEstado === f.id
                  ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/30'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
                  }`}
              >
                <Icon icon={f.icon} className="w-3.5 h-3.5" />
                <span>{f.label}</span>
                <span
                  className={`px-1.5 py-0.2 rounded-full text-[10px] font-extrabold ${filtroEstado === f.id ? 'bg-emerald-800/80 text-white' : 'bg-slate-800 text-slate-400'
                    }`}
                >
                  {f.count}
                </span>
              </button>
            ))}

            {user?.rol === 'mesero' && (
              <button
                onClick={() => setSoloMisMesas(!soloMisMesas)}
                className={`px-3 py-1.5 rounded-xl text-xs font-black transition-all flex items-center gap-1.5 border ${soloMisMesas
                  ? 'bg-purple-600 text-white border-purple-500 shadow-lg shadow-purple-600/30'
                  : 'bg-purple-950/30 text-purple-300 border-purple-800/50 hover:bg-purple-900/40'
                  }`}
                title="Filtrar solo las mesas que tú estás atendiendo"
              >
                <Icon icon="solar:user-bold" className="w-3.5 h-3.5" />
                <span>Mis Mesas</span>
              </button>
            )}
          </div>
        </div>

        {/* Filtro secundario por Planta / Zona */}
        {zonasDisponibles.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 mb-4 shrink-0 bg-slate-900/50 p-2 rounded-2xl border border-slate-800/80">
            <span className="text-xs font-black text-slate-300 px-2 flex items-center gap-1.5">
              <Icon icon="solar:map-point-linear" className="w-4 h-4 text-cyan-400" />
              <span>Planta / Zona:</span>
            </span>

            <button
              onClick={() => setFiltroZona('todas')}
              className={`px-3 py-1 rounded-xl text-xs font-extrabold transition-all cursor-pointer ${filtroZona === 'todas'
                ? 'bg-cyan-600 text-white shadow-md shadow-cyan-600/30'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
                }`}
            >
              Todas ({mesas.length})
            </button>

            {zonasDisponibles.map((z) => {
              const countZ = mesas.filter((m) => (m.zona || '').trim().toLowerCase() === z.toLowerCase()).length;
              const isSelected = filtroZona.toLowerCase() === z.toLowerCase();
              return (
                <button
                  key={z}
                  onClick={() => setFiltroZona(isSelected ? 'todas' : z)}
                  className={`px-3 py-1 rounded-xl text-xs font-extrabold transition-all flex items-center gap-1.5 cursor-pointer ${isSelected
                    ? 'bg-cyan-600 text-white shadow-md shadow-cyan-600/30'
                    : 'text-slate-300 hover:text-white hover:bg-slate-800/70 border border-slate-800'
                    }`}
                >
                  <Icon icon="solar:map-point-linear" className={`w-3.5 h-3.5 ${isSelected ? 'text-white' : 'text-cyan-400'}`} />
                  <span>{z}</span>
                  <span
                    className={`px-1.5 py-0.2 rounded-full text-[10px] font-black ${isSelected ? 'bg-cyan-800 text-white' : 'bg-slate-800 text-slate-400'
                      }`}
                  >
                    {countZ}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* Grid de Mesas */}
        <div className="flex-1 overflow-y-auto min-h-0">
          {loading || pedidos === null ? (
            showSkeleton ? <MesasSkeleton /> : null
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3.5 sm:gap-4 auto-rows-min pb-4 animate-fade-slide-up">
              {mesasFiltradas.map((mesa) => {
                const estadoMesa = getEstadoEfectivoMesa(mesa);
                const config = ESTADOS_CONFIG[estadoMesa] || ESTADOS_CONFIG.disponible;
                const pedidosMesa = pedidos?.filter((p) => p.mesa_id === mesa.id && p.estado !== 'cancelado') || [];
                const pedidoMesa = pedidosMesa.length > 0 ? pedidosMesa[0] : null;
                const pedidoResponsable = pedidosMesa.length > 0
                  ? pedidosMesa.sort((a, b) => new Date(a.fecha_creacion).getTime() - new Date(b.fecha_creacion).getTime())[0]
                  : null;
                const todosItemsMesa = pedidosMesa.flatMap((p) => p.items || []);
                const itemsListosMesa = todosItemsMesa.filter((i) => i.estado_item === 'listo');
                const itemsEnEntregaMesa = todosItemsMesa.filter((i) => i.estado_item === 'en_entrega');
                const totalItemsMesa = todosItemsMesa.reduce((sum, i) => sum + i.cantidad, 0);

                const atencion = mesasAtendidas.find((a) => a.mesaId === mesa.id);
                const captura = mesasEnCaptura.find((c) => c.mesaId === mesa.id);
                const meseroNombre = atencion?.meseroNombre || pedidoMesa?.mesa_mesero_nombre || pedidoResponsable?.mesa_mesero_nombre || pedidoResponsable?.mesero_nombre || pedidoMesa?.mesero_nombre || null;
                const meseroId = atencion?.meseroId ?? pedidoMesa?.mesa_mesero_id ?? pedidoResponsable?.mesa_mesero_id ?? pedidoResponsable?.mesero_id ?? pedidoMesa?.mesero_id ?? null;
                const esMiMesa = meseroId === user?.id || (Boolean(user?.nombre) && meseroNombre?.toLowerCase() === user?.nombre.toLowerCase());
                const meseroAtendiendoNombre = captura?.meseroNombre || meseroNombre;
                const meseroAtendiendoId = captura?.meseroId ?? meseroId;
                const atiendeMesaActual = meseroAtendiendoId === user?.id;

                // Bloquear mesas fuera de servicio para meseros (no para administradores)
                const mesaFueraDeServicio = estadoMesa === 'fuera_de_servicio' && user?.rol !== 'administrador';
                const mesaReservada = estadoMesa === 'reservada' && user?.rol !== 'administrador';

                return (
                  <div
                    key={mesa.id}
                    className={`border ${captura || mesaFueraDeServicio
                      ? 'border-amber-500/60 bg-amber-950/20 shadow-amber-950/30'
                      : mesaReservada
                        ? 'border-cyan-500/60 bg-cyan-950/20 shadow-cyan-950/30'
                        : config.bg
                      } rounded-3xl p-4 shadow-lg backdrop-blur-md transition-all duration-200 flex flex-col justify-between min-h-52 min-w-0 overflow-hidden ${captura || mesaFueraDeServicio || mesaReservada ? 'cursor-not-allowed opacity-85' : 'cursor-pointer hover:-translate-y-1'
                      } relative group`}
                    onClick={() => {
                      if (captura) {
                        addToast({
                          title: `Mesa #${mesa.numero} en atención`,
                          description: `${captura.meseroNombre} está capturando un pedido en esta mesa.`,
                          type: 'warning',
                          duration: 3500,
                        });
                        return;
                      }
                      if (mesaFueraDeServicio) {
                        addToast({
                          title: `Mesa #${mesa.numero} Fuera de Servicio`,
                          description: 'Esta mesa no está disponible para atender comandas. Contacte al administrador.',
                          type: 'warning',
                          duration: 3500,
                        });
                        return;
                      }
                      if (mesaReservada) {
                        addToast({
                          title: `Mesa #${mesa.numero} Reservada`,
                          description: mesa.cliente_reserva
                            ? `Reservada a nombre de: ${mesa.cliente_reserva}. Contacte al administrador.`
                            : 'Esta mesa está reservada. Contacte al administrador.',
                          type: 'warning',
                          duration: 3500,
                        });
                        return;
                      }
                      setModalMesa(mesa);
                    }}
                  >
                    {/* Cabecera de Mesa */}
                    <div className="min-w-0">
                      <div className="flex justify-between items-start mb-2 min-w-0 gap-1.5">
                        <div className="min-w-0">
                          <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest">
                            Mesa
                          </span>
                          <p className="text-2xl font-black text-white leading-none mt-0.5 font-display">
                            #{mesa.numero}
                          </p>
                        </div>

                        {/* Badge visible con el Nombre de la Planta / Zona / Ubicación */}
                        {mesa.zona ? (
                          <span
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-xl text-[11px] font-extrabold bg-cyan-950/80 text-cyan-300 border border-cyan-500/40 max-w-[65%] truncate shrink-0 shadow-sm"
                            title={`Ubicación / Planta: ${mesa.zona}`}
                          >
                            <Icon icon="solar:map-point-linear" className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                            <span className="truncate">{mesa.zona}</span>
                          </span>
                        ) : (
                          <span
                            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-lg text-[10px] font-semibold text-slate-500 bg-slate-900/60 border border-slate-800/80 shrink-0"
                            title="Sin zona especificada"
                          >
                            <Icon icon="solar:map-bold" className="w-2.5 h-2.5 text-slate-500" />
                            <span>General</span>
                          </span>
                        )}
                      </div>

                      {/* Estado Visual y Badge de Mesero que atiende */}
                      <div className="mb-2 flex flex-col gap-1.5 min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-extrabold border ${config.badge}`}
                          >
                            <Icon icon={config.icon} className="w-3.5 h-3.5" />
                            <span>{getEstadoLabel(mesa, estadoMesa)}</span>
                          </span>
                        </div>

                        {/* El responsable permanece visible hasta liquidar la cuenta. */}
                        {meseroAtendiendoNombre && !mesaFueraDeServicio && !mesaReservada && (
                          <div
                            className={`p-1.5 rounded-xl border text-[11px] font-black flex items-center justify-between gap-1 shadow-sm min-w-0 overflow-hidden ${atiendeMesaActual && !captura
                              ? 'bg-emerald-500/20 border-emerald-500/50 text-emerald-300'
                              : 'bg-purple-950/60 border-purple-500/40 text-purple-300'
                              }`}
                          >
                            <span className="flex items-center gap-1.5 min-w-0 flex-1">
                              <Icon
                                icon={esMiMesa ? 'solar:user-check-bold' : 'solar:user-id-bold'}
                                className={`w-3.5 h-3.5 shrink-0 ${esMiMesa ? 'text-emerald-400' : 'text-purple-400'}`}
                              />
                              <span className="truncate min-w-0">
                                {meseroNombre
                                  ? `Responsable: ${meseroNombre}`
                                  : `En atención: ${meseroAtendiendoNombre}`}
                              </span>
                            </span>
                            {captura ? (
                              <span className="text-[9px] bg-amber-500/30 text-amber-200 uppercase px-1.5 py-0.5 rounded font-black tracking-wider max-w-[55%] truncate shrink-0 animate-pulse group-hover:text-yellow-300">
                                En atención: {captura.meseroNombre}
                              </span>
                            ) : atencion ? (
                              <span className="text-[9px] bg-emerald-500/30 text-emerald-200 uppercase px-1.5 py-0.5 rounded font-black tracking-wider shrink-0 animate-pulse">
                                En comanda
                              </span>
                            ) : null}
                          </div>
                        )}

                        {mesaFueraDeServicio && (
                          <div className="p-1.5 rounded-xl bg-rose-500/20 border border-rose-500/60 text-rose-300 text-[11px] font-black flex items-center justify-between gap-1 shadow-sm min-w-0 overflow-hidden">
                            <span className="flex items-center gap-1.5 min-w-0 flex-1">
                              <Icon icon="solar:shield-cross-bold" className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                              <span className="truncate">Fuera de Servicio</span>
                            </span>
                            <span className="text-[9px] bg-rose-500/30 text-rose-200 uppercase px-1.5 py-0.5 rounded font-black tracking-wider shrink-0">
                              No disponible
                            </span>
                          </div>
                        )}

                        {mesaReservada && (
                          <div className="p-1.5 rounded-xl bg-cyan-500/20 border border-cyan-500/60 text-cyan-300 text-[11px] font-black flex flex-col gap-1 shadow-sm min-w-0 overflow-hidden">
                            <div className="flex items-center justify-between gap-1 min-w-0">
                              <span className="flex items-center gap-1.5 min-w-0 flex-1">
                                <Icon icon="solar:clock-circle-bold" className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                                <span className="truncate">Reservada</span>
                              </span>
                              <span className="text-[9px] bg-cyan-500/30 text-cyan-200 uppercase px-1.5 py-0.5 rounded font-black tracking-wider shrink-0">
                                Reservada
                              </span>
                            </div>
                            {mesa.cliente_reserva && (
                              <div className="flex items-center gap-1.5 text-[10px] text-cyan-200 font-semibold min-w-0">
                                <Icon icon="solar:user-bold" className="w-3 h-3 text-cyan-400 shrink-0" />
                                <span className="truncate">{mesa.cliente_reserva}</span>
                              </div>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Alertas de Servicio para esta Mesa */}
                      {itemsListosMesa.length > 0 && (() => {
                        const listosBar = itemsListosMesa.filter((i) => isItemBar(i.area));
                        const listosCocina = itemsListosMesa.filter((i) => !isItemBar(i.area));

                        return (
                          <div className="space-y-1 mb-1.5 min-w-0">
                            {listosBar.length > 0 && (
                              <div className="p-1.5 rounded-xl bg-cyan-950/70 border border-cyan-500/50 text-cyan-300 text-[11px] font-black flex items-center gap-1.5 animate-pulse min-w-0 overflow-hidden shadow-xs">
                                <Icon icon="solar:wineglass-triangle-bold" className="w-4 h-4 text-cyan-400 shrink-0" />
                                <span className="truncate">¡{listosBar.length} {listosBar.length === 1 ? 'bebida lista en barra' : 'bebidas listas en barra'}!</span>
                              </div>
                            )}
                            {listosCocina.length > 0 && (
                              <div className="p-1.5 rounded-xl bg-purple-950/70 border border-purple-500/50 text-purple-300 text-[11px] font-black flex items-center gap-1.5 animate-pulse min-w-0 overflow-hidden shadow-xs">
                                <Icon icon="solar:bell-bing-bold" className="w-4 h-4 text-purple-400 shrink-0" />
                                <span className="truncate">¡{listosCocina.length} {listosCocina.length === 1 ? 'platillo listo en barra' : 'platillos listos en barra'}!</span>
                              </div>
                            )}
                          </div>
                        );
                      })()}
                      {itemsEnEntregaMesa.length > 0 && (
                        <div className="p-1.5 rounded-xl bg-cyan-950/60 border border-cyan-500/40 text-cyan-300 text-[11px] font-black flex items-center gap-1.5 mb-2 min-w-0 overflow-hidden">
                          <Icon icon="solar:walking-round-bold" className="w-4 h-4 text-cyan-400 animate-pulse shrink-0" />
                          <span className="truncate">¡{itemsEnEntregaMesa.length} llevando a la mesa!</span>
                        </div>
                      )}

                      {/* Desglose de qué pidieron en esta mesa */}
                      {pedidoMesa && pedidoMesa.items && pedidoMesa.items.length > 0 ? (
                        <div className="my-2 p-2.5 bg-slate-950/70 border border-slate-800/90 rounded-2xl space-y-1.5 shadow-inner min-w-0">
                          <div className="flex items-center justify-between text-[10px] font-black uppercase tracking-wider text-slate-400 pb-1 border-b border-slate-900">
                            <span className="flex items-center gap-1">
                              <Icon icon="solar:notes-bold" className="w-3 h-3 text-emerald-400" />
                              Pidieron ({totalItemsMesa})
                            </span>
                            <span className="text-emerald-400 font-mono font-bold">
                              ${pedidoMesa.items.reduce((acc, it) => acc + it.precio_unitario * it.cantidad, 0).toFixed(2)}
                            </span>
                          </div>

                          <div className="space-y-1 max-h-28 overflow-y-auto scrollbar-thin pr-0.5">
                            {pedidoMesa.items.map((it) => (
                              <div key={it.id} className="text-[11px] grid grid-cols-[2.75rem_minmax(0,1fr)_auto] items-center gap-2.5 text-slate-300">
                                <span className="w-11 text-center text-[10px] font-black text-white bg-slate-800 px-1 py-0.5 rounded font-display">
                                  {it.cantidad}x
                                </span>
                                <span className="truncate text-slate-200 font-semibold">{it.producto_nombre}</span>
                                <span
                                  className={`text-[9px] font-black shrink-0 px-1.5 py-0.5 rounded-md ${it.estado_item === 'listo'
                                    ? isItemBar(it.area)
                                      ? 'bg-cyan-900/80 text-cyan-200 border border-cyan-500 animate-pulse'
                                      : 'bg-purple-900/80 text-purple-200 border border-purple-500 animate-pulse'
                                    : it.estado_item === 'en_entrega'
                                      ? 'bg-cyan-950/80 text-cyan-200 border border-cyan-500/60 animate-pulse'
                                      : it.estado_item === 'entregado'
                                        ? 'bg-emerald-950/60 text-emerald-300 border border-emerald-800/40'
                                        : it.estado_item === 'servido'
                                          ? 'bg-violet-950/80 text-violet-200 border border-violet-500/60 animate-pulse'
                                          : it.estado_item === 'en_preparacion'
                                            ? 'bg-amber-950/60 text-amber-300 border border-amber-800/40'
                                            : 'bg-blue-950/60 text-blue-300 border border-blue-800/40'
                                    }`}
                                >
                                  {it.estado_item === 'listo'
                                    ? (isItemBar(it.area) ? '🍸 En barra' : '🔔 En barra')
                                    : it.estado_item === 'en_entrega'
                                      ? '🚶 Llevando'
                                      : it.estado_item === 'entregado'
                                        ? '✓ Entregado'
                                        : it.estado_item === 'servido'
                                          ? '🍽️ Sirviendo'
                                          : it.estado_item === 'en_preparacion'
                                            ? '🔥 Preparando'
                                            : '📝 Pedido'}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      ) : (
                        <div className="my-2 py-3 text-center text-slate-500 text-[11px] font-medium border border-dashed border-slate-800/60 rounded-2xl">
                          Sin orden activa
                        </div>
                      )}
                    </div>

                    {/* Botones de Acción Rápida con Iconify */}
                    <div className="mt-auto flex min-w-0 flex-col items-stretch gap-1.5 border-t border-slate-800/80 pt-2 sm:flex-row sm:items-center sm:justify-between">
                      {captura || mesaFueraDeServicio || mesaReservada ? (
                        <button
                          disabled={Boolean(captura || mesaFueraDeServicio || mesaReservada)}
                          onClick={(e) => {
                            e.stopPropagation();
                            if (captura) {
                              addToast({
                                title: `Mesa #${mesa.numero} en atención`,
                                description: `${captura.meseroNombre} está capturando un pedido en esta mesa.`,
                                type: 'warning',
                                duration: 3500,
                              });
                            } else if (mesaFueraDeServicio) {
                              addToast({
                                title: `Mesa #${mesa.numero} Fuera de Servicio`,
                                description: 'Esta mesa no está disponible para atender comandas.',
                                type: 'warning',
                                duration: 3500,
                              });
                            } else if (mesaReservada) {
                              addToast({
                                title: `Mesa #${mesa.numero} Reservada`,
                                description: 'Esta mesa está reservada.',
                                type: 'warning',
                                duration: 3500,
                              });
                            }
                          }}
                          className={`flex w-full min-w-0 flex-1 items-center justify-center gap-1 overflow-hidden rounded-xl border px-2 py-1.5 text-xs font-bold opacity-80 cursor-not-allowed sm:w-auto ${mesaFueraDeServicio
                            ? 'border-rose-800 bg-rose-950/30 text-rose-400'
                            : mesaReservada
                              ? 'border-cyan-800 bg-cyan-950/30 text-cyan-400'
                              : 'border-slate-800 bg-slate-900 text-slate-500 hover:text-yellow-300'
                            }`}
                          title={
                            captura
                              ? `En atención: ${captura.meseroNombre}`
                              : mesaFueraDeServicio
                                ? 'Mesa fuera de servicio'
                                : 'Mesa reservada'
                          }
                        >
                          <Icon
                            icon={captura ? 'solar:lock-keyhole-bold' : mesaFueraDeServicio ? 'solar:shield-cross-bold' : 'solar:clock-circle-bold'}
                            className={`w-3.5 h-3.5 shrink-0 ${captura
                              ? 'text-amber-400 group-hover:text-yellow-300'
                              : mesaFueraDeServicio
                                ? 'text-rose-400'
                                : 'text-cyan-400'
                              }`}
                          />
                          <span className="truncate min-w-0">
                            {captura
                              ? `En atención: ${captura.meseroNombre}`
                              : mesaFueraDeServicio
                                ? 'Fuera Servicio'
                                : 'Reservada'}
                          </span>
                        </button>
                      ) : (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            router.push(`/comanda/${mesa.id}`);
                          }}
                          className="flex w-full min-w-0 flex-1 items-center justify-center gap-1 overflow-hidden rounded-xl bg-emerald-600/90 px-2 py-1.5 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-500 cursor-pointer sm:w-auto"
                          title="Tomar comanda"
                        >
                          <Icon icon="solar:pen-new-square-bold" className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate min-w-0">Comanda</span>
                        </button>
                      )}

                      {Boolean(pedidoMesa && pedidoMesa.items && pedidoMesa.items.length > 0) && (() => {
                        const tieneEntregadosMesa = (pedidoMesa?.items || []).some((i) => i.estado_item === 'entregado');
                        const puedeCobrarTarjeta = (user?.rol !== 'mesero' || esMiMesa) && tieneEntregadosMesa;

                        return (
                          <button
                            onClick={async (e) => {
                              e.stopPropagation();
                              if (user?.rol === 'mesero' && !esMiMesa && meseroNombre) {
                                addToast({
                                  title: `Mesa #${mesa.numero} de ${meseroNombre}`,
                                  description: `Esta mesa está siendo atendida por ${meseroNombre}. Solo él o un cajero/administrador puede cobrar esta cuenta.`,
                                  type: 'warning',
                                  duration: 4000,
                                });
                                return;
                              }
                              if (!tieneEntregadosMesa) {
                                addToast({
                                  title: `Mesa #${mesa.numero}`,
                                  description: 'No se puede cobrar aún: los platillos y bebidas deben estar entregados a la mesa.',
                                  type: 'warning',
                                  duration: 4000,
                                });
                                return;
                              }
                              if (mesa.estado !== 'esperando_pago') {
                                try {
                                  await api.updateEstadoMesa(mesa.id, 'esperando_pago');
                                  updateMesaLocal(mesa.id, 'esperando_pago');
                                } catch (err) {
                                  console.error('Error al actualizar estado de mesa:', err);
                                  addToast({
                                    title: 'Error',
                                    description: 'No se pudo actualizar el estado de la mesa. Intente nuevamente.',
                                    type: 'warning',
                                    duration: 3000,
                                  });
                                }
                              }
                              router.push(`/caja?mesaId=${mesa.id}`);
                            }}
                            className={`flex w-full min-w-0 items-center justify-center gap-1 overflow-hidden rounded-xl px-2.5 py-1.5 text-xs font-extrabold shadow-sm transition sm:w-auto ${puedeCobrarTarjeta
                              ? 'bg-yellow-500/90 text-slate-950 hover:bg-yellow-400 cursor-pointer'
                              : 'bg-slate-800/80 text-slate-500 border border-slate-700/50 opacity-60 cursor-not-allowed'
                              }`}
                            title={
                              !puedeCobrarTarjeta
                                ? !tieneEntregadosMesa
                                  ? 'Falta entregar platillos o bebidas a la mesa antes de cobrar'
                                  : `Mesa a cargo de ${meseroNombre || 'otro mesero'}`
                                : 'Ir a Caja para Cobrar'
                            }
                          >
                            <Icon icon={puedeCobrarTarjeta ? 'solar:bill-list-bold' : 'solar:lock-keyhole-bold'} className="w-3.5 h-3.5 shrink-0" />
                            <span className="truncate min-w-0">Cobrar</span>
                          </button>
                        );
                      })()}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </main>

      <Footer />

      {/* MODAL DETALLADO DE MESA: MUESTRA QUÉ PIDIERON Y PERMITE SERVIR */}
      {modalMesa && (() => {
        const atencionModal = mesasAtendidas.find((a) => a.mesaId === modalMesa.id);
        const modalAtendidaPorOtro = atencionModal && atencionModal.meseroId !== user?.id && user?.rol === 'mesero';
        const capturaModal = mesasEnCaptura.find((c) => c.mesaId === modalMesa.id);
        const modalEnCaptura = Boolean(capturaModal);

        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4 animate-fade-in">
            <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-lg w-full p-6 shadow-2xl relative text-white max-h-[90vh] flex flex-col">
              {/* Cabecera del Modal */}
              <div className="flex justify-between items-start mb-4 pb-3 border-b border-slate-800">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-2xl bg-linear-to-tr from-emerald-600 to-teal-400 flex items-center justify-center text-white font-black text-xl font-display">
                    #{modalMesa.numero}
                  </div>
                  <div>
                    <h3 className="text-lg font-black font-display text-white flex items-center gap-2">
                      <span>Mesa #{modalMesa.numero}</span>
                      {modalMesa.zona && (
                        <span className="text-xs font-extrabold text-cyan-300 bg-cyan-950/80 border border-cyan-500/40 px-2 py-0.5 rounded-lg flex items-center gap-1">
                          <Icon icon="solar:map-point-linear" className="w-3 h-3 text-cyan-400" />
                          <span>{modalMesa.zona}</span>
                        </span>
                      )}
                    </h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Capacidad: {modalMesa.capacidad} personas • Estado: {ESTADOS_CONFIG[modalMesa.estado]?.label}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setModalMesa(null)}
                  className="w-8 h-8 rounded-xl bg-slate-800 text-slate-400 hover:text-white flex items-center justify-center transition"
                >
                  <Icon icon="solar:close-circle-bold" className="w-5 h-5" />
                </button>
              </div>

              {/* Banner de Mesa Atendida en Modal */}
              {modalEnCaptura ? (
                <div className="mb-3 p-3 rounded-2xl bg-amber-500/15 border border-amber-500/40 text-amber-300 flex items-center gap-2.5 text-xs font-bold">
                  <Icon icon="solar:lock-keyhole-bold" className="w-5 h-5 text-amber-400 shrink-0" />
                  <span>
                    Esta mesa está en atención por <strong>{capturaModal?.meseroNombre}</strong>, quien está capturando el pedido.
                  </span>
                </div>
              ) : modalAtendidaPorOtro && (
                <div className="mb-3 p-3 rounded-2xl bg-amber-500/15 border border-amber-500/40 text-amber-300 flex items-center gap-2.5 text-xs font-bold">
                  <Icon icon="solar:info-circle-bold" className="w-5 h-5 text-amber-400 shrink-0" />
                  <span>
                    <strong className="animate-red-breathe font-bold">
                      {atencionModal.meseroNombre}
                    </strong>{' '}
                    sigue siendo el responsable de esta mesa. Al enviar una orden, aparecerás en cocina como apoyo con prioridad.
                  </span>
                </div>
              )}

              {/* SECCIÓN QUÉ PIDIERON (COMANDA ACTIVA) */}
              <div className="flex-1 overflow-y-auto pr-1 space-y-3 mb-4 scrollbar-thin">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-black uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
                    <Icon icon="solar:dish-bold" className="w-4 h-4" />
                    ¿Qué pidieron en esta mesa?
                  </span>
                  {pedidoActivoModal && (
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] text-slate-400 font-mono">
                        Comanda #{pedidoActivoModal.id}
                      </span>
                      {user?.rol === 'administrador' && pedidoActivoModal.mesero_nombre && (
                        <span className="text-[10px] text-blue-400 font-medium">
                          Mesero: {pedidoActivoModal.mesero_nombre}
                        </span>
                      )}
                    </div>
                  )}
                </div>

                {!pedidoActivoModal || !pedidoActivoModal.items || pedidoActivoModal.items.length === 0 ? (
                  <div className="p-4 bg-slate-950/60 border border-slate-800 rounded-2xl text-center text-slate-500">
                    <Icon icon="solar:notes-bold" className="w-8 h-8 mx-auto mb-1.5 opacity-40 text-slate-400" />
                    <p className="text-xs font-bold text-slate-400">No hay comanda activa</p>
                    <p className="text-[11px] text-slate-600 mt-0.5">La mesa está disponible para tomar una nueva orden.</p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {pedidoActivoModal.items.map((item) => (
                      <div
                        key={item.id}
                        className={`p-3 rounded-2xl border flex items-center justify-between gap-3 ${item.estado_item === 'listo'
                          ? isItemBar(item.area)
                            ? 'bg-cyan-950/40 border-cyan-500/50 shadow-md shadow-cyan-950/50'
                            : 'bg-purple-950/40 border-purple-500/50 shadow-md shadow-purple-950/50'
                          : item.estado_item === 'servido'
                            ? 'bg-slate-950/40 border-slate-800/80 opacity-80'
                            : 'bg-slate-950/80 border-slate-800'
                          }`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="w-6 h-6 rounded-lg bg-slate-800 text-white font-black text-xs flex items-center justify-center font-display">
                              {item.cantidad}X
                            </span>
                            <span className="text-xs font-black text-white truncate">
                              {item.producto_nombre}
                            </span>
                          </div>
                          {item.observaciones && (
                            <p className="text-[10px] text-amber-300 mt-1 truncate font-medium pl-8">
                              Nota: {item.observaciones}
                            </p>
                          )}
                          {/* === INDICADORES DE TIEMPO - Historial de estados === */}
                          {(() => {
                            const espera = getTimeBetween(pedidoActivoModal.fecha_creacion, item.fecha_inicio_preparacion);
                            const prep = getTimeBetween(item.fecha_inicio_preparacion, item.fecha_servido);
                            const sirviendo = getTimeBetween(item.fecha_servido, item.fecha_listo);
                            const enBarra = getTimeSince(item.fecha_listo ?? item.fecha_servido ?? item.fecha_inicio_preparacion);

                            // Determinar el estado actual y su tiempo
                            let estadoActual = '';
                            let tiempoActual: { label: string; seconds: number } | null = null;
                            let iconoActual = '';

                            if (item.estado_item === 'pendiente') {
                              estadoActual = 'Pendiente';
                              tiempoActual = getTimeSince(pedidoActivoModal.fecha_creacion);
                              iconoActual = 'solar:clock-circle-bold';
                            } else if (item.estado_item === 'en_preparacion') {
                              estadoActual = 'En preparación';
                              tiempoActual = getTimeSince(item.fecha_inicio_preparacion);
                              iconoActual = 'solar:fire-bold';
                            } else if (item.estado_item === 'servido') {
                              estadoActual = 'Sirviendo';
                              tiempoActual = getTimeSince(item.fecha_servido);
                              iconoActual = 'solar:dish-bold';
                            } else if (item.estado_item === 'listo') {
                              estadoActual = 'En barra';
                              tiempoActual = getTimeSince(item.fecha_listo);
                              iconoActual = 'solar:bell-bing-bold';
                            } else if (item.estado_item === 'en_entrega') {
                              estadoActual = 'Llevando';
                              tiempoActual = getTimeSince(item.fecha_listo);
                              iconoActual = 'solar:walking-round-bold';
                            } else if (item.estado_item === 'entregado') {
                              estadoActual = 'Entregado';
                              tiempoActual = getTimeSince(item.fecha_listo);
                              iconoActual = 'solar:check-read-bold';
                            }

                            return (
                              <div className="mt-2 flex flex-wrap gap-x-2 gap-y-1">
                                {/* Tiempo del estado actual */}
                                {tiempoActual && (
                                  <span className={`text-[11px] font-bold flex items-center gap-1 ${getTimeColor(tiempoActual.seconds)}`}>
                                    <Icon icon={iconoActual} className="w-3 h-3" />
                                    {estadoActual} hace {tiempoActual.label}
                                  </span>
                                )}

                                {/* Historial de tiempos pasados */}
                                {espera && item.estado_item !== 'pendiente' && (
                                  <span className="text-[10px] font-semibold flex items-center gap-0.5 text-slate-400">
                                    <Icon icon="solar:clock-circle-bold" className="w-3 h-3" />
                                    Esperó {espera.label}
                                  </span>
                                )}
                                {prep && item.estado_item !== 'en_preparacion' && item.estado_item !== 'pendiente' && (
                                  <span className="text-[10px] font-semibold flex items-center gap-0.5 text-slate-400">
                                    <Icon icon="solar:fire-bold" className="w-3 h-3" />
                                    Preparó en {prep.label}
                                  </span>
                                )}
                                {sirviendo && item.estado_item !== 'servido' && item.estado_item !== 'en_preparacion' && item.estado_item !== 'pendiente' && (
                                  <span className="text-[10px] font-semibold flex items-center gap-0.5 text-slate-400">
                                    <Icon icon="solar:dish-bold" className="w-3 h-3" />
                                    Sirvió en {sirviendo.label}
                                  </span>
                                )}
                              </div>
                            );
                          })()}
                          <div className="flex items-center gap-2 mt-1 pl-8">
                            <span className={`text-[10px] uppercase font-bold flex items-center gap-1 ${isItemBar(item.area) ? 'text-cyan-400' : 'text-slate-500'}`}>
                              <Icon icon={isItemBar(item.area) ? 'solar:wineglass-triangle-bold' : 'solar:chef-hat-bold'} className="w-3 h-3" />
                              {item.area}
                            </span>
                            <span className="text-[11px] text-emerald-400 font-bold font-mono">
                              ${(item.precio_unitario * item.cantidad).toFixed(2)}
                              {item.cantidad > 1 && (
                                <span className="text-slate-500 font-normal ml-1 text-[10px]">
                                  (${Number(item.precio_unitario).toFixed(2)} c/u)
                                </span>
                              )}
                            </span>
                          </div>
                        </div>

                        {/* Estado del Platillo & Acciones de Entrega */}
                        <div className="shrink-0 flex flex-col items-end gap-1">
                          {item.estado_item === 'listo' ? (
                            <div className="flex flex-col items-end gap-1">
                              <span
                                className={`text-[9px] font-black uppercase px-2 py-0.5 rounded-md animate-pulse flex items-center gap-1 ${isItemBar(item.area)
                                  ? 'text-cyan-300 bg-cyan-950/80 border border-cyan-500/50'
                                  : 'text-purple-300 bg-purple-950/80 border border-purple-500/50'
                                  }`}
                              >
                                <Icon
                                  icon={isItemBar(item.area) ? 'solar:wineglass-triangle-bold' : 'solar:bell-bing-bold'}
                                  className={`w-3 h-3 ${isItemBar(item.area) ? 'text-cyan-400' : 'text-purple-400'}`}
                                />
                                {isItemBar(item.area) ? 'Bebida en barra' : 'Listo en barra'}
                              </span>
                              <button
                                onClick={() => handleLlevarAMesa(pedidoActivoModal.id, item.id, item.producto_nombre, pedidoActivoModal.mesa_numero)}
                                className="py-1.5 px-3 bg-linear-to-r from-blue-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500 text-white font-black text-xs rounded-xl shadow-lg shadow-blue-600/30 flex items-center gap-1.5 transition cursor-pointer"
                              >
                                <Icon icon="solar:walking-round-bold" className="w-4 h-4" />
                                <span>Llevar a Mesa</span>
                              </button>
                            </div>
                          ) : item.estado_item === 'en_entrega' ? (
                            <div className="flex flex-col items-end gap-1">
                              <span className="text-[9px] font-black text-cyan-300 uppercase bg-cyan-950/80 border border-cyan-500/50 px-2 py-0.5 rounded-md flex items-center gap-1 animate-pulse">
                                <Icon icon="solar:walking-round-bold" className="w-3 h-3 text-cyan-400" />
                                Llevando a mesa
                              </span>
                              <button
                                onClick={() => handleMarcarEntregado(pedidoActivoModal.id, item.id, item.producto_nombre, pedidoActivoModal.mesa_numero)}
                                className="py-1.5 px-3 bg-linear-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-black text-xs rounded-xl shadow-lg shadow-emerald-600/30 flex items-center gap-1.5 transition cursor-pointer animate-pulse"
                              >
                                <Icon icon="solar:check-circle-bold" className="w-4 h-4" />
                                <span>Marcar Entregado</span>
                              </button>
                            </div>
                          ) : item.estado_item === 'entregado' ? (
                            <span className="px-2 py-0.5 rounded-lg bg-emerald-950/60 text-emerald-300 border border-emerald-800/60 text-[10px] font-extrabold flex items-center gap-1">
                              <Icon icon="solar:check-read-bold" className="w-3 h-3" />
                              Entregado
                            </span>
                          ) : item.estado_item === 'servido' ? (
                            <div className="flex flex-col items-end gap-1">
                              <span className="px-2 py-0.5 rounded-lg bg-violet-950/70 text-violet-200 border border-violet-500/50 text-[10px] font-extrabold flex items-center gap-1 animate-pulse">
                                <Icon icon="solar:dish-bold" className="w-3 h-3 text-violet-400" />
                                Sirviendo en cocina
                              </span>
                              <span className="text-[9px] text-slate-400 font-bold">
                                Próximo a salir a barra
                              </span>
                            </div>
                          ) : item.estado_item === 'en_preparacion' ? (
                            <div className="flex flex-col items-end gap-1">
                              <span className="px-2 py-0.5 rounded-lg bg-amber-950/60 text-amber-300 border border-amber-800/60 text-[10px] font-extrabold flex items-center gap-1">
                                <Icon icon="solar:fire-bold" className="w-3 h-3" />
                                Preparando
                              </span>
                              <span className="text-[9px] text-slate-500 font-bold flex items-center gap-0.5" title="No se puede eliminar porque ya está en preparación en cocina/bar">
                                <Icon icon="solar:lock-keyhole-bold" className="w-3 h-3 text-slate-500" />
                                En cocina
                              </span>
                            </div>
                          ) : (
                            <div className="flex flex-col items-end gap-1.5">
                              <span className="text-[9px] font-black text-blue-300 uppercase bg-blue-950/80 border border-blue-500/50 px-2 py-0.5 rounded-md flex items-center gap-1">
                                <Icon icon="solar:notes-bold" className="w-3 h-3 text-blue-400" />
                                Pendiente
                              </span>
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() =>
                                    pedidoActivoModal &&
                                    handleAbrirModalCambiarItem(
                                      pedidoActivoModal.id,
                                      item.id,
                                      item.producto_nombre,
                                      item.cantidad,
                                      item.precio_unitario,
                                      item.observaciones
                                    )
                                  }
                                  className="h-7 px-2.5 bg-cyan-500/10 hover:bg-cyan-500/25 border border-cyan-500/40 hover:border-cyan-400 text-cyan-300 hover:text-white font-bold text-[10px] rounded-lg flex items-center gap-1.5 transition cursor-pointer shadow-xs active:scale-95"
                                  title="Cambiar este platillo por otro antes de su preparación"
                                >
                                  <Icon icon="solar:refresh-circle-bold" className="w-3.5 h-3.5 text-cyan-400" />
                                  <span>Cambiar</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    pedidoActivoModal &&
                                    handleEliminarItem(
                                      pedidoActivoModal.id,
                                      item.id,
                                      item.producto_nombre,
                                      item.cantidad
                                    )
                                  }
                                  className="h-7 px-2.5 bg-rose-500/10 hover:bg-rose-500/25 border border-rose-500/40 hover:border-rose-400 text-rose-300 hover:text-white font-bold text-[10px] rounded-lg flex items-center gap-1.5 transition cursor-pointer shadow-xs active:scale-95"
                                  title="Eliminar platillo antes de que comience su preparación"
                                >
                                  <Icon icon="solar:trash-bin-trash-bold" className="w-3.5 h-3.5 text-rose-400" />
                                  <span>Eliminar</span>
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Resumen de cuenta acumulada en el modal */}
                {pedidoActivoModal && pedidoActivoModal.items && pedidoActivoModal.items.length > 0 && (
                  <div className="p-3 bg-slate-950/90 border border-slate-800 hover:border-emerald-500/40 rounded-2xl flex justify-between items-center mt-3 shadow-inner transition-colors duration-200 group/cuenta">
                    <div className="min-w-0">
                      <span className="text-[10px] uppercase font-black text-slate-400 block tracking-wider">
                        Cuenta Acumulada
                      </span>
                      <span className="text-xs text-slate-400">
                        {pedidoActivoModal.items.reduce((s, i) => s + i.cantidad, 0)} productos consumidos
                      </span>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="text-xl font-black text-emerald-400 group-hover/cuenta:text-emerald-300 font-display font-mono transition-colors duration-200">
                        ${pedidoActivoModal.items.reduce((s, i) => s + (i.precio_unitario * i.cantidad), 0).toFixed(2)}
                      </span>
                    </div>
                  </div>
                )}

              </div>

              {/* Acciones Rápidas */}
              <div className="space-y-2 pt-3 border-t border-slate-800">
                <button
                  disabled={modalEnCaptura}
                  onClick={() => {
                    if (modalEnCaptura) {
                      addToast({
                        title: `Mesa #${modalMesa.numero} en atención`,
                        description: `${capturaModal?.meseroNombre} está capturando un pedido en esta mesa.`,
                        type: 'warning',
                        duration: 3500,
                      });
                      return;
                    }
                    router.push(`/comanda/${modalMesa.id}`);
                  }}
                  className={`w-full py-2.5 px-4 font-black rounded-xl text-xs flex items-center justify-center gap-2 shadow-lg transition ${modalEnCaptura
                    ? 'bg-slate-800 text-slate-500 border border-slate-700/60 cursor-not-allowed'
                    : 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-emerald-600/20 cursor-pointer'
                    }`}
                >
                  <Icon icon={modalEnCaptura ? 'solar:lock-keyhole-bold' : 'solar:pen-new-square-bold'} className="w-4 h-4" />
                  <span>{modalEnCaptura ? 'Mesa en atención' : modalAtendidaPorOtro ? 'Tomar pedido' : 'Abrir / Agregar a Comanda'}</span>
                </button>

                {(() => {
                  const tieneItems = Boolean(pedidoActivoModal?.items && pedidoActivoModal.items.length > 0);
                  const tieneItemsEntregados = Boolean(
                    pedidoActivoModal?.items?.some((i) => i.estado_item === 'entregado')
                  );

                  const meseroAsignadoNombre = atencionModal?.meseroNombre || pedidoActivoModal?.mesa_mesero_nombre || pedidoActivoModal?.mesero_nombre;
                  const meseroAsignadoId = atencionModal?.meseroId ?? pedidoActivoModal?.mesa_mesero_id ?? pedidoActivoModal?.mesero_id;
                  const esMiMesaModal = !meseroAsignadoId || meseroAsignadoId === user?.id || (Boolean(user?.nombre) && meseroAsignadoNombre?.toLowerCase() === user?.nombre?.toLowerCase());
                  const tienePermisoMesero = user?.rol !== 'mesero' || esMiMesaModal;

                  const puedeCobrarMesa = tieneItems && tieneItemsEntregados && tienePermisoMesero;

                  let motivoDeshabilitado = 'Esta mesa aún no tiene cuenta activa por cobrar';
                  let textoBoton = 'Cobrar / Liquidar Cuenta';

                  if (!tieneItems) {
                    motivoDeshabilitado = 'Esta mesa no tiene consumos registrados';
                    textoBoton = 'Sin consumos registrados';
                  } else if (!tienePermisoMesero) {
                    motivoDeshabilitado = `Mesa a cargo de ${meseroAsignadoNombre || 'otro mesero'}. Solo el mesero responsable, cajero o administrador puede cobrarla.`;
                    textoBoton = `Atendida por ${meseroAsignadoNombre || 'otro mesero'}`;
                  } else if (!tieneItemsEntregados) {
                    motivoDeshabilitado = 'Los platillos o bebidas deben entregarse a la mesa antes de poder cobrar la cuenta en caja';
                    textoBoton = 'Falta entregar a la mesa';
                  }

                  return (
                    <button
                      disabled={!puedeCobrarMesa}
                      onClick={async () => {
                        if (!puedeCobrarMesa) return;
                        if (modalMesa.estado !== 'esperando_pago' && pedidoActivoModal) {
                          try {
                            await api.updateEstadoMesa(modalMesa.id, 'esperando_pago');
                            updateMesaLocal(modalMesa.id, 'esperando_pago');
                          } catch (err) {
                            console.error('Error al actualizar estado de mesa:', err);
                            addToast({
                              title: 'Error',
                              description: 'No se pudo actualizar el estado de la mesa. Intente nuevamente.',
                              type: 'warning',
                              duration: 3000,
                            });
                          }
                        }
                        router.push(`/caja?mesaId=${modalMesa.id}`);
                      }}
                      className={`w-full py-2.5 px-4 font-black rounded-xl text-xs flex items-center justify-center gap-2 shadow-lg transition ${puedeCobrarMesa
                        ? 'bg-yellow-500 hover:bg-yellow-400 text-slate-950 shadow-yellow-500/20 cursor-pointer active:scale-98'
                        : 'bg-slate-800/80 text-slate-500 border border-slate-700/60 cursor-not-allowed opacity-60 shadow-none'
                        }`}
                      title={puedeCobrarMesa ? 'Cobrar / Liquidar Cuenta en Caja' : motivoDeshabilitado}
                    >
                      <Icon icon={puedeCobrarMesa ? 'solar:wallet-money-bold' : 'solar:lock-keyhole-bold'} className="w-4 h-4" />
                      <span>{textoBoton}</span>
                    </button>
                  );
                })()}
              </div>

              {/* Cambio Manual de Estado */}
              <div className="pt-3 mt-3 border-t border-slate-800">
                <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 block mb-1.5">
                  Estado Forzado de Mesa
                </span>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      'disponible',
                      'ocupada',
                      'en_proceso',
                      'servido',
                      'esperando_pago',
                      'pagada',
                    ] as Mesa['estado'][]
                  ).map((st) => {
                    const cfg = ESTADOS_CONFIG[st];
                    const isCurrent = modalMesa.estado === st;
                    return (
                      <button
                        key={st}
                        onClick={() => cambiarEstado(modalMesa.id, st)}
                        className={`p-1.5 text-center rounded-xl border text-[11px] font-bold transition flex items-center justify-center gap-1 ${isCurrent
                          ? 'bg-slate-800 border-emerald-500 text-emerald-300 ring-1 ring-emerald-500'
                          : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:text-white'
                          }`}
                      >
                        <Icon icon={cfg.icon} className="w-3 h-3" />
                        <span className="truncate">{cfg.label.split(' ')[0]}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* MODAL DE CONFIRMACIÓN PARA ELIMINAR PLATILLO */}
      {itemAEliminar && (
        <ModalPortal>
          <div
            className="fixed inset-0 z-120 flex items-center justify-center bg-black/80 backdrop-blur-md p-4 animate-fade-in"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget && !eliminandoItem) setItemAEliminar(null);
            }}
          >
            <div
              className="bg-slate-900 border border-slate-800 rounded-3xl max-w-md w-full p-6 shadow-2xl relative text-white space-y-4"
              role="dialog"
              aria-modal="true"
              aria-labelledby="modal-eliminar-item-title"
            >
              {/* Encabezado */}
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 rounded-2xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center shrink-0 text-rose-400">
                  <Icon icon="solar:trash-bin-trash-bold" className="w-6 h-6" />
                </div>
                <div className="flex-1 min-w-0">
                  <span className="text-[10px] uppercase font-black text-rose-400 tracking-wider">
                    Confirmar eliminación
                  </span>
                  <h3 id="modal-eliminar-item-title" className="text-base sm:text-lg font-black font-display text-white mt-0.5">
                    ¿Eliminar de la comanda?
                  </h3>
                </div>
                <button
                  type="button"
                  disabled={eliminandoItem}
                  onClick={() => setItemAEliminar(null)}
                  className="w-8 h-8 rounded-xl bg-slate-800/80 hover:bg-slate-800 text-slate-400 hover:text-white flex items-center justify-center transition disabled:opacity-50 cursor-pointer"
                  aria-label="Cerrar modal"
                >
                  <Icon icon="solar:close-circle-bold" className="w-5 h-5" />
                </button>
              </div>

              {/* Detalle del platillo */}
              <div className="p-3.5 bg-slate-950/70 border border-slate-800/80 rounded-2xl flex items-center gap-3">
                <span className="w-8 h-8 rounded-lg bg-slate-800 text-rose-300 border border-rose-500/20 font-black text-xs flex items-center justify-center font-display shrink-0">
                  {itemAEliminar.cantidad}X
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-black text-white truncate">
                    {itemAEliminar.nombreProducto}
                  </p>
                  <p className="text-[11px] text-slate-400">
                    Estado: <span className="text-blue-400 font-bold">Pendiente</span> (aún no en cocina)
                  </p>
                </div>
              </div>

              {/* Advertencia informativa */}
              <div className="p-3 bg-amber-500/10 border border-amber-500/30 rounded-xl text-amber-300 text-xs flex items-start gap-2.5">
                <Icon icon="solar:info-circle-bold" className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <p className="text-[11px] text-amber-200/90 leading-relaxed">
                  Esta acción quitará el platillo de la comanda de la mesa. Solo es posible cancelar platillos que aún no hayan comenzado su preparación en cocina o barra.
                </p>
              </div>

              {/* Botones de acción */}
              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  disabled={eliminandoItem}
                  onClick={() => setItemAEliminar(null)}
                  className="px-4 py-2.5 rounded-xl border border-slate-700 bg-slate-800/50 hover:bg-slate-800 text-slate-300 text-xs font-bold transition cursor-pointer disabled:opacity-50"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={eliminandoItem}
                  onClick={handleConfirmarEliminarItem}
                  className="px-4 py-2.5 rounded-xl bg-linear-to-r from-rose-600 to-red-600 hover:from-rose-500 hover:to-red-500 text-white text-xs font-black transition cursor-pointer shadow-lg shadow-rose-950/50 flex items-center gap-2 disabled:opacity-50"
                >
                  {eliminandoItem ? (
                    <>
                      <Icon icon="solar:restart-bold" className="w-4 h-4 animate-spin" />
                      <span>Eliminando...</span>
                    </>
                  ) : (
                    <>
                      <Icon icon="solar:trash-bin-trash-bold" className="w-4 h-4" />
                      <span>Sí, eliminar platillo</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </ModalPortal>
      )}
      {/* MODAL PARA CAMBIAR PLATILLO POR OTRO */}
      {itemACambiar && (() => {
        const prodSeleccionado = menuProductos.find((p) => p.id === productoSeleccionadoId);
        const subtotalActual = itemACambiar.precioUnitario * itemACambiar.cantidad;
        const subtotalNuevo = prodSeleccionado ? prodSeleccionado.precio * nuevaCantidadCambio : 0;
        const diferencia = subtotalNuevo - subtotalActual;

        // Categorías únicas
        const categoriasUnicas = Array.from(
          new Set(menuProductos.map((p) => p.categoria_nombre).filter(Boolean))
        ) as string[];

        // Filtrar productos
        const productosFiltrados = menuProductos.filter((p) => {
          const coincideBusqueda =
            !busquedaProductoCambio ||
            p.nombre.toLowerCase().includes(busquedaProductoCambio.toLowerCase()) ||
            (p.categoria_nombre && p.categoria_nombre.toLowerCase().includes(busquedaProductoCambio.toLowerCase()));
          const coincideCat =
            filtroCategoriaCambio === 'todos' || p.categoria_nombre === filtroCategoriaCambio;
          return coincideBusqueda && coincideCat;
        });

        return (
          <ModalPortal>
            <div
              className="fixed inset-0 z-120 flex items-center justify-center bg-black/80 backdrop-blur-md p-2 sm:p-4 animate-fade-in overflow-y-auto"
              onMouseDown={(e) => {
                if (e.target === e.currentTarget && !cambiandoItem) setItemACambiar(null);
              }}
            >
              <div
                className="bg-slate-900 border border-slate-800 rounded-3xl max-w-xl w-full p-4 sm:p-6 shadow-2xl relative text-white flex flex-col max-h-[92vh] overflow-hidden"
                role="dialog"
                aria-modal="true"
                aria-labelledby="modal-cambiar-item-title"
              >
                {/* Encabezado fijo superior */}
                <div className="flex items-start gap-3.5 pb-3 border-b border-slate-800 shrink-0">
                  <div className="w-12 h-12 rounded-2xl bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center shrink-0 text-cyan-400">
                    <Icon icon="solar:refresh-square-bold" className="w-6 h-6" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <span className="text-[10px] uppercase font-black text-cyan-400 tracking-wider">
                      Modificar Comanda
                    </span>
                    <h3 id="modal-cambiar-item-title" className="text-base sm:text-lg font-black font-display text-white mt-0.5">
                      Cambiar platillo por otro
                    </h3>
                    <p className="text-[11px] text-slate-400 truncate">
                      Selecciona un nuevo producto del menú para reemplazar el actual.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={cambiandoItem}
                    onClick={() => setItemACambiar(null)}
                    className="w-8 h-8 rounded-xl bg-slate-800/80 hover:bg-slate-800 text-slate-400 hover:text-white flex items-center justify-center transition disabled:opacity-50 cursor-pointer shrink-0"
                    aria-label="Cerrar modal"
                  >
                    <Icon icon="solar:close-circle-bold" className="w-5 h-5" />
                  </button>
                </div>

                {/* Contenido con scroll independiente */}
                <div className="flex-1 overflow-y-auto min-h-0 space-y-3.5 pr-1 py-2 scrollbar-thin">
                  {/* Platillo Actual a cambiar */}
                  <div className="p-3 bg-slate-950/80 border border-slate-800 rounded-2xl flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <span className="text-[9px] uppercase font-bold text-slate-500 block">
                        Platillo actual a sustituir
                      </span>
                      <div className="flex items-center gap-2 mt-0.5">
                        <span className="w-6 h-6 rounded-lg bg-slate-800 text-white font-black text-xs flex items-center justify-center font-display shrink-0">
                          {itemACambiar.cantidad}X
                        </span>
                        <p className="text-xs font-bold text-white truncate">
                          {itemACambiar.nombreProducto}
                        </p>
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="text-[10px] text-slate-400 block font-mono">
                        ${itemACambiar.precioUnitario.toFixed(2)} c/u
                      </span>
                      <span className="text-xs font-black text-slate-300 font-mono">
                        Total: ${subtotalActual.toFixed(2)}
                      </span>
                    </div>
                  </div>

                  {/* Buscador y Filtros de Categorías */}
                  <div className="space-y-2">
                    <div className="relative">
                      <Icon icon="solar:magnifer-bold" className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        value={busquedaProductoCambio}
                        onChange={(e) => setBusquedaProductoCambio(e.target.value)}
                        placeholder="Buscar nuevo platillo o bebida..."
                        className="w-full pl-9 pr-3 py-2 bg-slate-950 border rounded-xl text-xs placeholder:text-slate-500 outline-none focus:border-cyan-500"
                      />
                    </div>

                    {categoriasUnicas.length > 0 && (
                      <div className="flex gap-1 overflow-x-auto pb-1 scrollbar-none">
                        <button
                          type="button"
                          onClick={() => setFiltroCategoriaCambio('todos')}
                          className={`px-2.5 py-1 rounded-lg text-[10px] font-bold whitespace-nowrap transition cursor-pointer ${filtroCategoriaCambio === 'todos'
                            ? 'bg-cyan-600 text-white shadow-sm'
                            : 'bg-slate-800/80 text-slate-400 hover:text-white'
                            }`}
                        >
                          Todos ({menuProductos.length})
                        </button>
                        {categoriasUnicas.map((cat) => (
                          <button
                            key={cat}
                            type="button"
                            onClick={() => setFiltroCategoriaCambio(cat)}
                            className={`px-2.5 py-1 rounded-lg text-[10px] font-bold whitespace-nowrap transition cursor-pointer ${filtroCategoriaCambio === cat
                              ? 'bg-cyan-600 text-white shadow-sm'
                              : 'bg-slate-800/80 text-slate-400 hover:text-white'
                              }`}
                          >
                            {cat}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Lista de selección de nuevo producto */}
                  <div className="space-y-1.5 min-h-35 max-h-55 overflow-y-auto pr-1 border border-slate-800/50 rounded-2xl p-1 bg-slate-950/40 scrollbar-thin">
                    {cargandoMenuProductos ? (
                      <div className="py-8 text-center text-slate-400">
                        <Icon icon="solar:restart-bold" className="w-6 h-6 mx-auto animate-spin mb-1 text-cyan-400" />
                        <p className="text-xs">Cargando menú...</p>
                      </div>
                    ) : productosFiltrados.length === 0 ? (
                      <div className="py-8 text-center text-slate-500">
                        <p className="text-xs">No se encontraron productos disponibles</p>
                      </div>
                    ) : (
                      productosFiltrados.map((prod) => {
                        const isSelected = productoSeleccionadoId === prod.id;
                        return (
                          <div
                            key={prod.id}
                            onClick={() => setProductoSeleccionadoId(prod.id)}
                            className={`p-2.5 rounded-2xl border transition cursor-pointer flex items-center justify-between gap-3 ${isSelected
                              ? 'bg-cyan-950/60 border-cyan-500 ring-1 ring-cyan-500 text-white shadow-md'
                              : 'bg-slate-950/60 border-slate-800/80 hover:border-slate-700 text-slate-300'
                              }`}
                          >
                            <div className="min-w-0 flex items-center gap-2.5">
                              <span
                                className={`w-7 h-7 rounded-xl flex items-center justify-center shrink-0 ${isSelected ? 'bg-cyan-500 text-slate-950' : 'bg-slate-800 text-slate-400'
                                  }`}
                              >
                                <Icon icon={isItemBar(prod.area) ? 'solar:wineglass-triangle-bold' : 'solar:chef-hat-bold'} className="w-4 h-4" />
                              </span>
                              <div className="min-w-0">
                                <p className={`text-xs font-black truncate ${isSelected ? 'text-cyan-200' : 'text-white'}`}>
                                  {prod.nombre}
                                </p>
                                <span className="text-[10px] text-slate-500">
                                  {prod.categoria_nombre || prod.area}
                                </span>
                              </div>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              <span className="text-xs font-black font-mono text-emerald-400">
                                ${Number(prod.precio).toFixed(2)}
                              </span>
                              <div
                                className={`w-5 h-5 rounded-lg border flex items-center justify-center transition ${isSelected ? 'bg-cyan-500 border-cyan-500 text-slate-950' : 'border-slate-700'
                                  }`}
                              >
                                {isSelected && <Icon icon="solar:check-read-bold" className="w-3.5 h-3.5" />}
                              </div>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>

                  {/* Cantidad y Observaciones */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <div>
                      <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                        Cantidad a ordenar
                      </label>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setNuevaCantidadCambio((c) => Math.max(1, c - 1))}
                          disabled={nuevaCantidadCambio <= 1}
                          className="w-9 h-9 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold flex items-center justify-center transition disabled:opacity-40 cursor-pointer"
                        >
                          -
                        </button>
                        <span className="w-10 text-center font-black font-mono text-base text-white">
                          {nuevaCantidadCambio}
                        </span>
                        <button
                          type="button"
                          onClick={() => setNuevaCantidadCambio((c) => c + 1)}
                          className="w-9 h-9 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold flex items-center justify-center transition cursor-pointer"
                        >
                          +
                        </button>
                      </div>
                    </div>

                    <div>
                      <label className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                        Notas / Modificaciones
                      </label>
                      <input
                        type="text"
                        value={nuevasObservacionesCambio}
                        onChange={(e) => setNuevasObservacionesCambio(e.target.value)}
                        placeholder="Ej. Sin cebolla, término medio..."
                        className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-xs placeholder:text-slate-500 outline-none"
                      />
                    </div>
                  </div>

                  {/* Comparador de Cuentas */}
                  {prodSeleccionado && (
                    <div className="p-3 bg-slate-950/90 border border-slate-800 rounded-2xl flex items-center justify-between">
                      <div>
                        <span className="text-[9px] uppercase font-bold text-slate-400 block">
                          Impacto en la cuenta
                        </span>
                        <div className="text-xs text-slate-300 mt-0.5">
                          Nuevo total: <strong className="font-mono text-cyan-300 font-bold">${subtotalNuevo.toFixed(2)}</strong>
                        </div>
                      </div>
                      <div className="text-right">
                        <span
                          className={`text-xs font-black font-mono px-2 py-0.5 rounded-lg border ${diferencia > 0
                            ? 'bg-amber-950/60 border-amber-500/40 text-amber-300'
                            : diferencia < 0
                              ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-300'
                              : 'bg-slate-800 border-slate-700 text-slate-300'
                            }`}
                        >
                          {diferencia > 0
                            ? `+ $${diferencia.toFixed(2)}`
                            : diferencia < 0
                              ? `- $${Math.abs(diferencia).toFixed(2)}`
                              : 'Mismo precio'}
                        </span>
                      </div>
                    </div>
                  )}
                </div>

                {/* Acciones (SIEMPRE VISIBLE FIJO AL FONDO DEL MODAL) */}
                <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-slate-800 shrink-0 bg-slate-900 mt-auto">
                  <button
                    type="button"
                    disabled={cambiandoItem}
                    onClick={() => setItemACambiar(null)}
                    className="px-4 py-2.5 rounded-xl border border-slate-700 bg-slate-800/50 hover:bg-slate-800 text-slate-300 text-xs font-bold transition cursor-pointer disabled:opacity-50"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    disabled={!productoSeleccionadoId || cambiandoItem}
                    onClick={handleConfirmarCambioItem}
                    className={`px-4 py-2.5 rounded-xl text-xs font-black transition flex items-center gap-2 shadow-lg ${!productoSeleccionadoId
                      ? 'bg-slate-800 text-slate-500 border border-slate-700/60 cursor-not-allowed shadow-none'
                      : 'bg-linear-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-white cursor-pointer shadow-cyan-950/50'
                      }`}
                  >
                    {cambiandoItem ? (
                      <>
                        <Icon icon="solar:restart-bold" className="w-4 h-4 animate-spin" />
                        <span>Cambiando platillo...</span>
                      </>
                    ) : (
                      <>
                        <Icon icon="solar:refresh-square-bold" className="w-4 h-4" />
                        <span>
                          {prodSeleccionado
                            ? `Confirmar Cambio (${prodSeleccionado.nombre})`
                            : 'Confirmar Cambio (Elige un platillo)'}
                        </span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>
          </ModalPortal>
        );
      })()}
    </div>
  );
}
