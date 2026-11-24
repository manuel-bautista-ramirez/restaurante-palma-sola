import { useEffect, useState, useCallback, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
import { type MesaAtendida, useTableStore } from '@/stores/tableStore';
import { useToastStore } from '@/stores/toastStore';
import { useAuthStore } from '@/stores/authStore';
import { socketService } from '@/services/socket';
import { api, type Mesa, type Pedido, type Producto } from '@/services/api';
import Icon from '@/components/ui/Icon';
import ModalPortal from '@/components/ui/ModalPortal';
import { getEstadoEfectivoMesa as deriveEstadoEfectivo, getEstadoMesaLabel as deriveEstadoLabel } from '@/lib/mesaState';
import { ITEM_STATES, MESA_STATES, PEDIDO_STATES, PRODUCT_AREAS, SOCKET_EVENTS, USER_ROLES } from '@/constants/domain';
const ESTADOS_CONFIG: Record<Mesa['estado'],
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
  return a === PRODUCT_AREAS.BAR || a === 'barra' || a === 'bebida' || a === 'bebidas';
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
  const [mesaAEntregar, setMesaAEntregar] = useState<Mesa | null>(null);
  const [entregandoMesa, setEntregandoMesa] = useState(false);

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
      // Actualización local: el estado efectivo de la mesa se deriva de los
      // pedidos, así que no hace falta recargar la grilla completa.
      updateMesaLocal(data.mesaId, data.estado);
    };

    const handlePagoProcesado = (data: { mesaId: number }) => {
      if (data?.mesaId) {
        updateMesaLocal(data.mesaId, MESA_STATES.AVAILABLE);
      }
      loadMesas();
      cargarPedidos();
    };

    const handleItemActualizado = () => {
      // Solo refrescar pedidos: el estado de la mesa se deriva de ellos.
      // No llamar loadMesas() para evitar que la grilla se recargue
      // visualmente en cada cambio de estado de un item.
      cargarPedidos();
    };

    const handleComandaCreada = () => {
      cargarPedidos();
      loadMesas();
    };

    const handleMesasAtendidas = (list: MesaAtendida[]) => {
      if (Array.isArray(list)) {
        setMesasAtendidas(list);
      }
    };

    const handleMesasEnCaptura = (list: MesaAtendida[]) => {
      if (Array.isArray(list)) {
        setMesasEnCaptura(list);
      }
    };

    socketService.emit(SOCKET_EVENTS.OBTENER_MESAS_ATENDIDAS);
    socketService.emit(SOCKET_EVENTS.OBTENER_MESAS_EN_CAPTURA);
    socketService.on(SOCKET_EVENTS.ESTADO_MESA_ACTUALIZADO, handleMesaActualizada);
    socketService.on(SOCKET_EVENTS.PAGO_PROCESADO, handlePagoProcesado);
    socketService.on(SOCKET_EVENTS.ITEM_ESTADO_ACTUALIZADO, handleItemActualizado);
    socketService.on(SOCKET_EVENTS.COMANDA_CREADA, handleComandaCreada);
    socketService.on(SOCKET_EVENTS.MESAS_ATENDIDAS_ACTUALIZADAS, handleMesasAtendidas);
    socketService.on(SOCKET_EVENTS.MESAS_EN_CAPTURA_ACTUALIZADAS, handleMesasEnCaptura);

    return () => {
      clearInterval(timerInterval);
      socketService.off(SOCKET_EVENTS.ESTADO_MESA_ACTUALIZADO, handleMesaActualizada);
      socketService.off(SOCKET_EVENTS.PAGO_PROCESADO, handlePagoProcesado);
      socketService.off(SOCKET_EVENTS.ITEM_ESTADO_ACTUALIZADO, handleItemActualizado);
      socketService.off(SOCKET_EVENTS.COMANDA_CREADA, handleComandaCreada);
      socketService.off(SOCKET_EVENTS.MESAS_ATENDIDAS_ACTUALIZADAS, handleMesasAtendidas);
      socketService.off(SOCKET_EVENTS.MESAS_EN_CAPTURA_ACTUALIZADAS, handleMesasEnCaptura);
    };
  }, [loadMesas, updateMesaLocal, cargarPedidos, setMesasAtendidas, setMesasEnCaptura]);

  // Label dinámico del estado según el ciclo de vida de los items (lógica en lib/mesaState)
  const getEstadoLabel = useCallback((mesa: Mesa, estadoEfectivo: Mesa['estado']): string => {
    return deriveEstadoLabel(mesa, estadoEfectivo, pedidos, ESTADOS_CONFIG[estadoEfectivo]?.label);
  }, [pedidos]);

  // El estado global de la mesa se calcula dinámicamente según el ciclo de vida de sus comandas
  const getEstadoEfectivoMesa = useCallback((mesa: Mesa): Mesa['estado'] => {
    return deriveEstadoEfectivo(mesa, pedidos);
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

    if (soloMisMesas && user?.rol === USER_ROLES.WAITER) {
      const atencion = mesasAtendidas.find((a) => a.mesaId === m.id);
      const captura = mesasEnCaptura.find((c) => c.mesaId === m.id);
      const pedidosMesa = (pedidos ?? []).filter(
        (p) => p.mesa_id === m.id && p.estado !== PEDIDO_STATES.CANCELLED
      );
      const nombreUsuario = user.nombre?.toLowerCase();
      const esMia = Number(atencion?.meseroId) === Number(user.id) ||
        Number(captura?.meseroId) === Number(user.id) ||
        pedidosMesa.some((p) =>
          Number(p.mesa_mesero_id) === Number(user.id) ||
          Number(p.mesero_id) === Number(user.id) ||
          (Boolean(nombreUsuario) && (
            p.mesa_mesero_nombre?.toLowerCase() === nombreUsuario ||
            p.mesero_nombre?.toLowerCase() === nombreUsuario
          ))
        ) ||
        (Boolean(nombreUsuario) && (
          atencion?.meseroNombre?.toLowerCase() === nombreUsuario ||
          captura?.meseroNombre?.toLowerCase() === nombreUsuario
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
      addToast({
        title: 'Error',
        description: err.message || 'Error al cambiar estado',
        type: 'warning',
        duration: 5000,
      });
    }
  };

  const handleLlevarAMesa = async (pedidoId: number, itemId: number, nombreProducto?: string, mesaNumero?: number) => {
    if (procesandoItemIds.has(itemId)) return;
    setProcesandoItemIds((prev) => new Set(prev).add(itemId));

    try {
      await api.updateItemEstado(pedidoId, itemId, ITEM_STATES.IN_DELIVERY);
      addToast({
        title: `🚶 En camino a la mesa`,
        description: `${nombreProducto || 'Platillo'} retirado de barra. Llevando a Mesa #${mesaNumero || ''}`,
        type: 'info',
        duration: 3500,
      });
      await cargarPedidos();
      await loadMesas();
    } catch (err: any) {
      if (err?.message?.includes(ITEM_STATES.IN_DELIVERY)) {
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
      if (err?.message?.includes(ITEM_STATES.DELIVERED)) {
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

  const handleEntregarMesaReservada = async () => {
    if (!mesaAEntregar || entregandoMesa) return;
    setEntregandoMesa(true);
    try {
      // Liberar la reservación: la mesa vuelve a 'disponible' y se borra el nombre del cliente
      await api.updateEstadoMesa(mesaAEntregar.id, MESA_STATES.AVAILABLE);
      updateMesaLocal(mesaAEntregar.id, MESA_STATES.AVAILABLE);
      addToast({
        title: `Mesa #${mesaAEntregar.numero} liberada`,
        description: 'La reservación fue entregada. La mesa ya está disponible para tomar pedidos.',
        type: 'success',
        duration: 4000,
      });
      setMesaAEntregar(null);
    } catch (err: any) {
      addToast({
        title: 'Error al entregar mesa',
        description: err.message || 'No se pudo cambiar el estado de la mesa',
        type: 'warning',
        duration: 4000,
      });
    } finally {
      setEntregandoMesa(false);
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

  const contadores = {
    todos: mesas.length,
    disponible: mesas.filter((m) => getEstadoEfectivoMesa(m) === MESA_STATES.AVAILABLE).length,
    ocupada: mesas.filter((m) => getEstadoEfectivoMesa(m) === MESA_STATES.OCCUPIED).length,
    en_proceso: mesas.filter((m) => getEstadoEfectivoMesa(m) === MESA_STATES.IN_PROGRESS).length,
    servido: mesas.filter((m) => getEstadoEfectivoMesa(m) === MESA_STATES.SERVED).length,
    esperando_pago: mesas.filter((m) => getEstadoEfectivoMesa(m) === MESA_STATES.WAITING_PAYMENT).length,
    reservada: mesas.filter((m) => getEstadoEfectivoMesa(m) === MESA_STATES.RESERVED).length,
    fuera_de_servicio: mesas.filter((m) => getEstadoEfectivoMesa(m) === MESA_STATES.OUT_OF_SERVICE).length,
  };

  // Pedido activo de la mesa seleccionada en modal (sólo si no está disponible/libre)
  const pedidoActivoModal = modalMesa && modalMesa.estado !== MESA_STATES.AVAILABLE
    ? pedidos?.find((p) => p.mesa_id === modalMesa.id && p.estado !== PEDIDO_STATES.CANCELLED)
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

      <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 lg:px-8 py-3 sm:py-4 flex flex-col h-full min-h-0">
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
              { id: MESA_STATES.AVAILABLE, label: 'Libres', count: contadores.disponible, icon: 'solar:check-circle-bold' },
              { id: MESA_STATES.OCCUPIED, label: 'Pedido', count: contadores.ocupada, icon: 'solar:notes-bold' },
              { id: MESA_STATES.IN_PROGRESS, label: 'Preparando', count: contadores.en_proceso, icon: 'solar:fire-bold' },
              { id: MESA_STATES.SERVED, label: 'Servidas', count: contadores.servido, icon: 'solar:dish-bold' },
              { id: MESA_STATES.WAITING_PAYMENT, label: 'Cuenta', count: contadores.esperando_pago, icon: 'solar:wallet-money-bold' },
              { id: MESA_STATES.RESERVED, label: 'Reservadas', count: contadores.reservada, icon: 'solar:clock-circle-bold' },
              { id: MESA_STATES.OUT_OF_SERVICE, label: 'Fuera Serv.', count: contadores.fuera_de_servicio, icon: 'solar:shield-cross-bold' },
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

            {user?.rol === USER_ROLES.WAITER && (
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
            <div className="text-center py-24">
              <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-emerald-500"></div>
              <p className="mt-4 text-sm font-semibold text-slate-400">Cargando plano de salón...</p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3.5 sm:gap-4 auto-rows-min pb-4">
              {mesasFiltradas.map((mesa) => {
                const estadoMesa = getEstadoEfectivoMesa(mesa);
                const config = ESTADOS_CONFIG[estadoMesa] || ESTADOS_CONFIG.disponible;
                const pedidosMesa = pedidos?.filter((p) => p.mesa_id === mesa.id && p.estado !== PEDIDO_STATES.CANCELLED) || [];
                const pedidoMesa = pedidosMesa.length > 0 ? pedidosMesa[0] : null;
                const pedidoResponsable = pedidosMesa.length > 0
                  ? pedidosMesa.sort((a, b) => new Date(a.fecha_creacion).getTime() - new Date(b.fecha_creacion).getTime())[0]
                  : null;
                const todosItemsMesa = pedidosMesa.flatMap((p) => p.items || []);
                const itemsListosMesa = todosItemsMesa.filter((i) => i.estado_item === ITEM_STATES.READY);
                const itemsEnEntregaMesa = todosItemsMesa.filter((i) => i.estado_item === ITEM_STATES.IN_DELIVERY);
                const totalItemsMesa = todosItemsMesa.reduce((sum, i) => sum + i.cantidad, 0);

                const atencion = mesasAtendidas.find((a) => a.mesaId === mesa.id);
                const captura = mesasEnCaptura.find((c) => c.mesaId === mesa.id);
                const meseroNombre = atencion?.meseroNombre || pedidoMesa?.mesa_mesero_nombre || pedidoResponsable?.mesa_mesero_nombre || pedidoResponsable?.mesero_nombre || pedidoMesa?.mesero_nombre || null;
                const meseroId = atencion?.meseroId ?? pedidoMesa?.mesa_mesero_id ?? pedidoResponsable?.mesa_mesero_id ?? pedidoResponsable?.mesero_id ?? pedidoMesa?.mesero_id ?? null;
                const esMiMesa = meseroId === user?.id || (Boolean(user?.nombre) && meseroNombre?.toLowerCase() === user?.nombre.toLowerCase());
                const meseroAtendiendoNombre = captura?.meseroNombre || meseroNombre;
                const meseroAtendiendoId = captura?.meseroId ?? meseroId;
                const atiendeMesaActual = meseroAtendiendoId === user?.id;

                // Indicadores visuales visibles para todos; el bloqueo de clic/comanda solo aplica a meseros
                const esFueraServicio = estadoMesa === MESA_STATES.OUT_OF_SERVICE;
                const mesaFueraDeServicio = esFueraServicio && user?.rol !== USER_ROLES.ADMIN;
                const esReservada = estadoMesa === MESA_STATES.RESERVED;

                return (
                  <div
                    key={mesa.id}
                    className={`border ${captura || esFueraServicio
                      ? 'border-amber-500/60 bg-amber-950/20 shadow-amber-950/30'
                      : esReservada
                        ? 'border-cyan-500/60 bg-cyan-950/20 shadow-cyan-950/30'
                        : config.bg
                      } rounded-3xl p-4 shadow-lg backdrop-blur-md transition-all duration-200 flex flex-col justify-between min-h-52 min-w-0 overflow-hidden ${captura || mesaFueraDeServicio ? 'cursor-not-allowed opacity-85' : 'cursor-pointer hover:-translate-y-1'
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
                      if (esReservada) {
                        setMesaAEntregar(mesa);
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
                        {meseroAtendiendoNombre && !esFueraServicio && !esReservada && (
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

                        {esFueraServicio && (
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

                        {esReservada && (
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

                        {/* Nombre de quien reservó, visible también después de liberar la mesa */}
                        {mesa.cliente_reserva && estadoMesa !== MESA_STATES.RESERVED && (
                          <div className="p-1.5 rounded-xl bg-slate-800/60 border border-slate-700/60 text-slate-300 text-[10px] font-bold flex items-center gap-1.5 min-w-0 overflow-hidden">
                            <Icon icon="solar:bookmark-bold" className="w-3 h-3 text-cyan-400 shrink-0" />
                            <span className="truncate">Reserva: {mesa.cliente_reserva}</span>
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
                                  className={`text-[9px] font-black shrink-0 px-1.5 py-0.5 rounded-md ${it.estado_item === ITEM_STATES.READY
                                    ? isItemBar(it.area)
                                      ? 'bg-cyan-900/80 text-cyan-200 border border-cyan-500 animate-pulse'
                                      : 'bg-purple-900/80 text-purple-200 border border-purple-500 animate-pulse'
                                    : it.estado_item === ITEM_STATES.IN_DELIVERY
                                      ? 'bg-cyan-950/80 text-cyan-200 border border-cyan-500/60 animate-pulse'
                                      : it.estado_item === ITEM_STATES.DELIVERED
                                        ? 'bg-emerald-950/60 text-emerald-300 border border-emerald-800/40'
                                        : it.estado_item === ITEM_STATES.SERVED
                                          ? 'bg-violet-950/80 text-violet-200 border border-violet-500/60 animate-pulse'
                                          : it.estado_item === ITEM_STATES.IN_PREPARATION
                                            ? 'bg-amber-950/60 text-amber-300 border border-amber-800/40'
                                            : 'bg-blue-950/60 text-blue-300 border border-blue-800/40'
                                    }`}
                                >
                                  {it.estado_item === ITEM_STATES.READY
                                    ? (isItemBar(it.area) ? '🍸 En barra' : '🔔 En barra')
                                    : it.estado_item === ITEM_STATES.IN_DELIVERY
                                      ? '🚶 Llevando'
                                      : it.estado_item === ITEM_STATES.DELIVERED
                                        ? '✓ Entregado'
                                        : it.estado_item === ITEM_STATES.SERVED
                                          ? '🍽️ Sirviendo'
                                          : it.estado_item === ITEM_STATES.IN_PREPARATION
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
                      {esReservada ? null : captura || esFueraServicio ? (
                        <button
                          disabled={Boolean(captura || esFueraServicio)}
                          onClick={(e) => {
                            e.stopPropagation();
                            if (captura) {
                              addToast({
                                title: `Mesa #${mesa.numero} en atención`,
                                description: `${captura.meseroNombre} está capturando un pedido en esta mesa.`,
                                type: 'warning',
                                duration: 3500,
                              });
                            } else if (esFueraServicio) {
                              addToast({
                                title: `Mesa #${mesa.numero} Fuera de Servicio`,
                                description: 'Esta mesa no está disponible para atender comandas.',
                                type: 'warning',
                                duration: 3500,
                              });
                            }
                          }}
                          className={`flex w-full min-w-0 flex-1 items-center justify-center gap-1 overflow-hidden rounded-xl border px-2 py-1.5 text-xs font-bold opacity-80 cursor-not-allowed sm:w-auto ${esFueraServicio
                            ? 'border-rose-800 bg-rose-950/30 text-rose-400'
                            : 'border-slate-800 bg-slate-900 text-slate-500 hover:text-yellow-300'
                            }`}
                          title={
                            captura
                              ? `En atención: ${captura.meseroNombre}`
                              : 'Mesa fuera de servicio'
                          }
                        >
                          <Icon
                            icon={captura ? 'solar:lock-keyhole-bold' : 'solar:shield-cross-bold'}
                            className={`w-3.5 h-3.5 shrink-0 ${captura
                              ? 'text-amber-400 group-hover:text-yellow-300'
                              : 'text-rose-400'
                              }`}
                          />
                          <span className="truncate min-w-0">
                            {captura ? `En atención: ${captura.meseroNombre}` : 'Fuera Servicio'}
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
                        const tieneEntregadosMesa = (pedidoMesa?.items || []).some((i) => i.estado_item === ITEM_STATES.DELIVERED);
                        const puedeCobrarTarjeta = (user?.rol !== USER_ROLES.WAITER || esMiMesa) && tieneEntregadosMesa;

                        return (
                          <button
                            onClick={async (e) => {
                              e.stopPropagation();
                              if (user?.rol === USER_ROLES.WAITER && !esMiMesa && meseroNombre) {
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
                              if (mesa.estado !== MESA_STATES.WAITING_PAYMENT) {
                                try {
                                  await api.updateEstadoMesa(mesa.id, MESA_STATES.WAITING_PAYMENT);
                                  updateMesaLocal(mesa.id, MESA_STATES.WAITING_PAYMENT);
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
        const modalAtendidaPorOtro = atencionModal && atencionModal.meseroId !== user?.id && user?.rol === USER_ROLES.WAITER;
        const capturaModal = mesasEnCaptura.find((c) => c.mesaId === modalMesa.id);
        const modalEnCaptura = Boolean(capturaModal);
        const modalReservada = modalMesa.estado === MESA_STATES.RESERVED;
        const modalFueraServicio = modalMesa.estado === MESA_STATES.OUT_OF_SERVICE;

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
                      {user?.rol === USER_ROLES.ADMIN && pedidoActivoModal.mesero_nombre && (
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
                    <p className="text-[11px] text-slate-600 mt-0.5">
                      {modalReservada
                        ? `Mesa reservada${modalMesa.cliente_reserva ? ` a nombre de ${modalMesa.cliente_reserva}` : ''}. Libere la reservación para tomar pedidos.`
                        : modalFueraServicio
                          ? 'La mesa está fuera de servicio. Solo el administrador puede habilitarla.'
                          : 'La mesa está disponible para tomar una nueva orden.'}
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {pedidoActivoModal.items.map((item) => (
                      <div
                        key={item.id}
                        className={`p-3 rounded-2xl border flex items-center justify-between gap-3 ${item.estado_item === ITEM_STATES.READY
                          ? isItemBar(item.area)
                            ? 'bg-cyan-950/40 border-cyan-500/50 shadow-md shadow-cyan-950/50'
                            : 'bg-purple-950/40 border-purple-500/50 shadow-md shadow-purple-950/50'
                          : item.estado_item === ITEM_STATES.SERVED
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

                            if (item.estado_item === ITEM_STATES.PENDING) {
                              estadoActual = 'Pendiente';
                              tiempoActual = getTimeSince(pedidoActivoModal.fecha_creacion);
                              iconoActual = 'solar:clock-circle-bold';
                            } else if (item.estado_item === ITEM_STATES.IN_PREPARATION) {
                              estadoActual = 'En preparación';
                              tiempoActual = getTimeSince(item.fecha_inicio_preparacion);
                              iconoActual = 'solar:fire-bold';
                            } else if (item.estado_item === ITEM_STATES.SERVED) {
                              estadoActual = 'Sirviendo';
                              tiempoActual = getTimeSince(item.fecha_servido);
                              iconoActual = 'solar:dish-bold';
                            } else if (item.estado_item === ITEM_STATES.READY) {
                              estadoActual = 'En barra';
                              tiempoActual = getTimeSince(item.fecha_listo);
                              iconoActual = 'solar:bell-bing-bold';
                            } else if (item.estado_item === ITEM_STATES.IN_DELIVERY) {
                              estadoActual = 'Llevando';
                              tiempoActual = getTimeSince(item.fecha_listo);
                              iconoActual = 'solar:walking-round-bold';
                            } else if (item.estado_item === ITEM_STATES.DELIVERED) {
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
                                {espera && item.estado_item !== ITEM_STATES.PENDING && (
                                  <span className="text-[10px] font-semibold flex items-center gap-0.5 text-slate-400">
                                    <Icon icon="solar:clock-circle-bold" className="w-3 h-3" />
                                    Esperó {espera.label}
                                  </span>
                                )}
                                {prep && item.estado_item !== ITEM_STATES.IN_PREPARATION && item.estado_item !== ITEM_STATES.PENDING && (
                                  <span className="text-[10px] font-semibold flex items-center gap-0.5 text-slate-400">
                                    <Icon icon="solar:fire-bold" className="w-3 h-3" />
                                    Preparó en {prep.label}
                                  </span>
                                )}
                                {sirviendo && item.estado_item !== ITEM_STATES.SERVED && item.estado_item !== ITEM_STATES.IN_PREPARATION && item.estado_item !== ITEM_STATES.PENDING && (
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
                          {item.estado_item === ITEM_STATES.READY ? (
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
                          ) : item.estado_item === ITEM_STATES.IN_DELIVERY ? (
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
                          ) : item.estado_item === ITEM_STATES.DELIVERED ? (
                            <span className="px-2 py-0.5 rounded-lg bg-emerald-950/60 text-emerald-300 border border-emerald-800/60 text-[10px] font-extrabold flex items-center gap-1">
                              <Icon icon="solar:check-read-bold" className="w-3 h-3" />
                              Entregado
                            </span>
                          ) : item.estado_item === ITEM_STATES.SERVED ? (
                            <div className="flex flex-col items-end gap-1">
                              <span className="px-2 py-0.5 rounded-lg bg-violet-950/70 text-violet-200 border border-violet-500/50 text-[10px] font-extrabold flex items-center gap-1 animate-pulse">
                                <Icon icon="solar:dish-bold" className="w-3 h-3 text-violet-400" />
                                Sirviendo en cocina
                              </span>
                              <span className="text-[9px] text-slate-400 font-bold">
                                Próximo a salir a barra
                              </span>
                            </div>
                          ) : item.estado_item === ITEM_STATES.IN_PREPARATION ? (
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
                  disabled={modalEnCaptura || modalFueraServicio}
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
                    if (modalReservada) {
                      setMesaAEntregar(modalMesa);
                      setModalMesa(null);
                      return;
                    }
                    if (modalFueraServicio) {
                      addToast({
                        title: `Mesa #${modalMesa.numero} Fuera de Servicio`,
                        description: 'Esta mesa no está disponible para comandas. Contacte al administrador.',
                        type: 'warning',
                        duration: 3500,
                      });
                      return;
                    }
                    router.push(`/comanda/${modalMesa.id}`);
                  }}
                  className={`w-full py-2.5 px-4 font-black rounded-xl text-xs flex items-center justify-center gap-2 shadow-lg transition ${modalEnCaptura || modalFueraServicio
                    ? 'bg-slate-800 text-slate-500 border border-slate-700/60 cursor-not-allowed'
                    : modalReservada
                      ? 'bg-cyan-600 hover:bg-cyan-500 text-white shadow-cyan-600/20 cursor-pointer'
                      : 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-emerald-600/20 cursor-pointer'
                    }`}
                >
                  <Icon icon={modalEnCaptura || modalFueraServicio ? 'solar:lock-keyhole-bold' : modalReservada ? 'solar:hand-shake-bold' : 'solar:pen-new-square-bold'} className="w-4 h-4" />
                  <span>
                    {modalEnCaptura
                      ? 'Mesa en atención'
                      : modalReservada
                        ? 'Entregar reservación'
                        : modalFueraServicio
                          ? 'Fuera de servicio'
                          : modalAtendidaPorOtro ? 'Tomar pedido' : 'Abrir / Agregar a Comanda'}
                  </span>
                </button>

                {(() => {
                  const tieneItems = Boolean(pedidoActivoModal?.items && pedidoActivoModal.items.length > 0);
                  const tieneItemsEntregados = Boolean(
                    pedidoActivoModal?.items?.some((i) => i.estado_item === ITEM_STATES.DELIVERED)
                  );

                  const meseroAsignadoNombre = atencionModal?.meseroNombre || pedidoActivoModal?.mesa_mesero_nombre || pedidoActivoModal?.mesero_nombre;
                  const meseroAsignadoId = atencionModal?.meseroId ?? pedidoActivoModal?.mesa_mesero_id ?? pedidoActivoModal?.mesero_id;
                  const esMiMesaModal = !meseroAsignadoId || meseroAsignadoId === user?.id || (Boolean(user?.nombre) && meseroAsignadoNombre?.toLowerCase() === user?.nombre?.toLowerCase());
                  const tienePermisoMesero = user?.rol !== USER_ROLES.WAITER || esMiMesaModal;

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
                        if (modalMesa.estado !== MESA_STATES.WAITING_PAYMENT && pedidoActivoModal) {
                          try {
                            await api.updateEstadoMesa(modalMesa.id, MESA_STATES.WAITING_PAYMENT);
                            updateMesaLocal(modalMesa.id, MESA_STATES.WAITING_PAYMENT);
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
                      MESA_STATES.AVAILABLE,
                      MESA_STATES.OCCUPIED,
                      MESA_STATES.IN_PROGRESS,
                      MESA_STATES.SERVED,
                      MESA_STATES.WAITING_PAYMENT,
                      MESA_STATES.PAID,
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
      {mesaAEntregar && (
        <ModalPortal>
          <div
            className="fixed inset-0 z-120 flex items-center justify-center bg-black/80 backdrop-blur-md p-4 animate-fade-in"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget && !entregandoMesa) setMesaAEntregar(null);
            }}
          >
            <div
              className="bg-slate-900 border border-slate-800 rounded-3xl max-w-md w-full p-6 shadow-2xl relative text-white space-y-4"
              role="dialog"
              aria-modal="true"
              aria-labelledby="modal-entregar-mesa-title"
            >
              {/* Encabezado */}
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 rounded-2xl bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center shrink-0 text-cyan-400">
                  <Icon icon="solar:hand-shake-bold" className="w-6 h-6" />
                </div>
                <div className="flex-1 min-w-0">
                  <span className="text-[10px] uppercase font-black text-cyan-400 tracking-wider">
                    Mesa reservada
                  </span>
                  <h3 id="modal-entregar-mesa-title" className="text-base sm:text-lg font-black font-display text-white mt-0.5">
                    ¿Estás seguro que deseas entregar la reservación?
                  </h3>
                </div>
                <button
                  type="button"
                  disabled={entregandoMesa}
                  onClick={() => setMesaAEntregar(null)}
                  className="w-8 h-8 rounded-xl bg-slate-800/80 hover:bg-slate-800 text-slate-400 hover:text-white flex items-center justify-center transition disabled:opacity-50 cursor-pointer"
                  aria-label="Cerrar modal"
                >
                  <Icon icon="solar:close-circle-bold" className="w-5 h-5" />
                </button>
              </div>

              {/* Detalle de la reserva */}
              <div className="p-3.5 bg-slate-950/70 border border-slate-800/80 rounded-2xl flex items-center gap-3">
                <span className="w-10 h-10 rounded-xl bg-cyan-500/15 border border-cyan-500/30 text-cyan-300 font-black text-sm flex items-center justify-center font-display shrink-0">
                  #{mesaAEntregar.numero}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[10px] uppercase font-black text-slate-500 tracking-wider">Reservada a nombre de</p>
                  <p className="text-sm font-black text-white truncate">
                    {mesaAEntregar.cliente_reserva || 'Cliente'}
                  </p>
                </div>
              </div>

              {/* Confirmación */}
              <div className="p-3 bg-cyan-500/10 border border-cyan-500/30 rounded-xl text-cyan-300 text-xs flex items-start gap-2.5">
                <Icon icon="solar:info-circle-bold" className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
                <p className="text-[11px] text-cyan-200/90 leading-relaxed">
                  Se liberará la reservación de <span className="font-bold">{mesaAEntregar.cliente_reserva || 'este cliente'}</span>, el nombre del cliente dejará de aparecer y la Mesa #{mesaAEntregar.numero} quedará <span className="font-bold">disponible</span> para levantar pedidos.
                </p>
              </div>

              {/* Botones de acción */}
              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  disabled={entregandoMesa}
                  onClick={() => setMesaAEntregar(null)}
                  className="px-4 py-2.5 rounded-xl border border-slate-700 bg-slate-800/50 hover:bg-slate-800 text-slate-300 text-xs font-bold transition cursor-pointer disabled:opacity-50"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={entregandoMesa}
                  onClick={handleEntregarMesaReservada}
                  className="px-4 py-2.5 rounded-xl bg-linear-to-r from-cyan-600 to-teal-600 hover:from-cyan-500 hover:to-teal-500 text-white text-xs font-black transition cursor-pointer shadow-lg shadow-cyan-950/50 flex items-center gap-2 disabled:opacity-50"
                >
                  {entregandoMesa ? (
                    <>
                      <Icon icon="solar:restart-bold" className="w-4 h-4 animate-spin" />
                      <span>Liberando...</span>
                    </>
                  ) : (
                    <>
                      <Icon icon="solar:hand-shake-bold" className="w-4 h-4" />
                      <span>Sí, liberar mesa</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </ModalPortal>
      )}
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
