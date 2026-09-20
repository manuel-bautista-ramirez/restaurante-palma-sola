'use client';

import { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import Navbar from '@/components/layout/Navbar';
import { useTableStore } from '@/stores/tableStore';
import { useToastStore } from '@/stores/toastStore';
import { socketService } from '@/services/socket';
import { api, type Mesa, type Pedido } from '@/services/api';
import { Icon } from '@iconify/react';
import { ObservacionesTags } from '@/components/ui/ObservacionesTags';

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
    label: 'Ocupada',
    bg: 'bg-blue-950/20 hover:bg-blue-900/30 border-blue-500/40 hover:border-blue-400',
    border: 'border-blue-500',
    badge: 'bg-blue-500/20 text-blue-300 border-blue-500/40',
    text: 'text-blue-400',
    icon: 'solar:user-bold',
  },
  en_proceso: {
    label: 'En Preparación',
    bg: 'bg-amber-950/20 hover:bg-amber-900/30 border-amber-500/40 hover:border-amber-400',
    border: 'border-amber-500',
    badge: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
    text: 'text-amber-400',
    icon: 'solar:fire-bold',
  },
  servido: {
    label: 'Servido',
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
};

export default function MesasPage() {
  const { mesas, loading, loadMesas, updateMesaLocal, filtroEstado, setFiltroEstado } = useTableStore();
  const { addToast } = useToastStore();
  const router = useRouter();

  const [pedidos, setPedidos] = useState<Pedido[]>([]);
  const [modalMesa, setModalMesa] = useState<Mesa | null>(null);

  const cargarPedidos = useCallback(async () => {
    try {
      const data = await api.getPedidos();
      setPedidos(data);
    } catch (err) {
      console.error('Error al cargar pedidos:', err);
    }
  }, []);

  useEffect(() => {
    loadMesas();
    cargarPedidos();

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
      cargarPedidos();
      loadMesas();
    };

    const handleComandaCreada = () => {
      cargarPedidos();
      loadMesas();
    };

    socketService.on('estado_mesa_actualizado', handleMesaActualizada);
    socketService.on('pago_procesado', handlePagoProcesado);
    socketService.on('item_estado_actualizado', handleItemActualizado);
    socketService.on('comanda_creada', handleComandaCreada);

    return () => {
      socketService.off('estado_mesa_actualizado', handleMesaActualizada);
      socketService.off('pago_procesado', handlePagoProcesado);
      socketService.off('item_estado_actualizado', handleItemActualizado);
      socketService.off('comanda_creada', handleComandaCreada);
    };
  }, [loadMesas, updateMesaLocal, cargarPedidos]);

  const mesasFiltradas = mesas.filter((m) => {
    if (filtroEstado === 'todos') return true;
    return m.estado === filtroEstado;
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

  const handleMarcarServido = async (pedidoId: number, itemId: number, nombreProducto?: string) => {
    try {
      await api.updateItemEstado(pedidoId, itemId, 'servido');
      addToast({
        title: `¡Platillo Servido! 🍽️`,
        description: `${nombreProducto || 'Platillo'} entregado a los comensales`,
        type: 'success',
        duration: 4000,
      });
      await cargarPedidos();
      await loadMesas();
    } catch (err: any) {
      alert(err.message || 'Error al marcar como servido');
    }
  };

  // Platillos listos en barra o pase esperando que el mesero los recoja
  const platillosListosEnPase = pedidos.flatMap((p) => {
    const mesaAsociada = mesas.find((m) => m.id === p.mesa_id);
    if (!mesaAsociada || mesaAsociada.estado === 'disponible') return [];
    return (p.items || [])
      .filter((i) => i.estado_item === 'listo')
      .map((i) => ({
        ...i,
        pedidoId: p.id,
        mesaNumero: p.mesa_numero,
        mesaId: p.mesa_id,
      }));
  });

  const contadores = {
    todos: mesas.length,
    disponible: mesas.filter((m) => m.estado === 'disponible').length,
    en_proceso: mesas.filter((m) => m.estado === 'en_proceso').length,
    servido: mesas.filter((m) => m.estado === 'servido').length,
    esperando_pago: mesas.filter((m) => m.estado === 'esperando_pago').length,
  };

  // Pedido activo de la mesa seleccionada en modal (sólo si no está disponible/libre)
  const pedidoActivoModal = modalMesa && modalMesa.estado !== 'disponible'
    ? pedidos.find((p) => p.mesa_id === modalMesa.id && p.estado !== 'cancelado')
    : null;

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      <Navbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {/* BANDEJA DE DESPACHO / PASE DE COCINA & BAR */}
        {platillosListosEnPase.length > 0 && (
          <div className="mb-6 bg-gradient-to-r from-purple-950/60 via-slate-900/80 to-emerald-950/60 border-2 border-purple-500/50 rounded-3xl p-4 shadow-2xl backdrop-blur-xl animate-toast-slide-in">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <span className="relative flex h-3 w-3">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-purple-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-3 w-3 bg-purple-500"></span>
                </span>
                <h2 className="text-sm font-black text-white font-display flex items-center gap-1.5 uppercase tracking-wider">
                  <Icon icon="solar:bell-bing-bold" className="w-4 h-4 text-purple-400 animate-pulse" />
                  Pase de Servicio: {platillosListosEnPase.length} {platillosListosEnPase.length === 1 ? 'platillo listo' : 'platillos listos'} en barra
                </h2>
              </div>
              <span className="text-[11px] font-bold text-slate-400">Listos para llevar a las mesas</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {platillosListosEnPase.map((item) => (
                <div
                  key={`${item.pedidoId}-${item.id}`}
                  className="bg-slate-950/80 border border-purple-500/30 rounded-2xl p-3 flex items-center justify-between gap-3 shadow-md"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 mb-0.5">
                      <span className="text-xs font-black text-white bg-purple-500/20 border border-purple-500/40 px-2 py-0.5 rounded-lg font-display">
                        Mesa #{item.mesaNumero}
                      </span>
                      <span className="text-[10px] uppercase font-extrabold text-slate-400 flex items-center gap-1">
                        <Icon icon={item.area === 'cocina' ? 'solar:chef-hat-bold' : 'solar:cocktail-bold'} className="w-3 h-3" />
                        {item.area}
                      </span>
                    </div>
                    <p className="text-xs font-black text-white truncate">{item.cantidad}x {item.producto_nombre}</p>
                    {item.observaciones && (
                      <div className="mt-0.5">
                        <ObservacionesTags observaciones={item.observaciones} size="xs" />
                      </div>
                    )}
                  </div>

                  <button
                    onClick={() => handleMarcarServido(item.pedidoId, item.id, item.producto_nombre)}
                    className="shrink-0 py-2 px-3 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white rounded-xl text-xs font-black shadow-lg shadow-emerald-600/30 flex items-center gap-1.5 transition cursor-pointer"
                  >
                    <Icon icon="solar:check-circle-bold" className="w-4 h-4" />
                    <span>Servir</span>
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Encabezado y Filtros */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
          <div>
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
                <Icon icon="solar:table-bold" className="w-6 h-6" />
              </div>
              <div>
                <h1 className="text-2xl font-black tracking-tight text-white font-display flex items-center gap-2">
                  <span>Plano de Mesas</span>
                  <span className="text-xs bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 px-2.5 py-0.5 rounded-full font-bold">
                    {mesas.length} Mesas
                  </span>
                </h1>
                <p className="text-xs text-slate-400 font-medium">
                  Control táctil de comandas, platillos en cocina/bar y entrega de servicio
                </p>
              </div>
            </div>
          </div>

          {/* Controles: Filtros de Estado y Acceso Rápido a Historial */}
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/caja?tab=historial"
              className="px-3.5 py-2 rounded-2xl text-xs font-bold transition-all flex items-center gap-2 bg-slate-900/90 hover:bg-slate-800 text-slate-300 hover:text-white border border-slate-800 shadow-md cursor-pointer group"
            >
              <Icon icon="solar:history-bold" className="w-4 h-4 text-emerald-400 group-hover:scale-110 transition-transform" />
              <span>Historial y Aclaraciones</span>
            </Link>

            {/* Filtros de Estado */}
            <div className="flex flex-wrap gap-1.5 bg-slate-900/60 p-1.5 rounded-2xl border border-slate-800">
            {[
              { id: 'todos', label: 'Todas', count: contadores.todos, icon: 'solar:layers-minimalistic-bold' },
              { id: 'disponible', label: 'Libres', count: contadores.disponible, icon: 'solar:check-circle-bold' },
              { id: 'en_proceso', label: 'En Cocina/Bar', count: contadores.en_proceso, icon: 'solar:fire-bold' },
              { id: 'servido', label: 'Servidas', count: contadores.servido, icon: 'solar:dish-bold' },
              { id: 'esperando_pago', label: 'Cuenta', count: contadores.esperando_pago, icon: 'solar:wallet-money-bold' },
            ].map((f) => (
              <button
                key={f.id}
                onClick={() => setFiltroEstado(f.id)}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                  filtroEstado === f.id
                    ? 'bg-emerald-600 text-white shadow-lg shadow-emerald-600/30'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
                }`}
              >
                <Icon icon={f.icon} className="w-3.5 h-3.5" />
                <span>{f.label}</span>
                <span
                  className={`px-1.5 py-0.2 rounded-full text-[10px] font-extrabold ${
                    filtroEstado === f.id ? 'bg-emerald-800/80 text-white' : 'bg-slate-800 text-slate-400'
                  }`}
                >
                  {f.count}
                </span>
              </button>
            ))}
            </div>
          </div>
        </div>

        {/* Grid de Mesas */}
        {loading ? (
          <div className="text-center py-24">
            <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-emerald-500"></div>
            <p className="mt-4 text-sm font-semibold text-slate-400">Cargando plano de salón...</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
            {mesasFiltradas.map((mesa) => {
              const config = ESTADOS_CONFIG[mesa.estado] || ESTADOS_CONFIG.disponible;
              const pedidoMesa = mesa.estado === 'disponible'
                ? null
                : pedidos.find((p) => p.mesa_id === mesa.id && p.estado !== 'cancelado');
              const itemsListosMesa = (pedidoMesa?.items || []).filter((i) => i.estado_item === 'listo');
              const totalItemsMesa = (pedidoMesa?.items || []).reduce((sum, i) => sum + i.cantidad, 0);

              return (
                <div
                  key={mesa.id}
                  className={`border ${config.bg} rounded-3xl p-4 shadow-lg backdrop-blur-md transition-all duration-200 flex flex-col justify-between min-h-52 cursor-pointer relative group hover:-translate-y-1`}
                  onClick={() => setModalMesa(mesa)}
                >
                  {/* Cabecera de Mesa */}
                  <div>
                    <div className="flex justify-between items-start mb-2">
                      <div>
                        <span className="text-[10px] font-extrabold text-slate-400 uppercase tracking-widest">
                          Mesa
                        </span>
                        <p className="text-3xl font-black text-white leading-none mt-0.5 font-display">
                          #{mesa.numero}
                        </p>
                      </div>
                      <div className="flex items-center gap-1 text-slate-300 text-xs font-bold bg-slate-900/80 border border-slate-800 px-2 py-1 rounded-xl">
                        <Icon icon="solar:users-group-rounded-bold" className="w-3.5 h-3.5 text-slate-400" />
                        <span>{mesa.capacidad}</span>
                      </div>
                    </div>

                    {/* Estado Visual */}
                    <div className="mb-2">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-extrabold border ${config.badge}`}
                      >
                        <Icon icon={config.icon} className="w-3.5 h-3.5" />
                        <span>{config.label}</span>
                      </span>
                    </div>

                    {/* Alerta de Platillos Listos en Barra para esta Mesa */}
                    {itemsListosMesa.length > 0 && (
                      <div className="p-1.5 rounded-xl bg-purple-950/60 border border-purple-500/40 text-purple-300 text-[11px] font-black flex items-center gap-1.5 animate-pulse mb-2">
                        <Icon icon="solar:bell-bing-bold" className="w-4 h-4 text-purple-400" />
                        <span>¡{itemsListosMesa.length} {itemsListosMesa.length === 1 ? 'platillo listo!' : 'platillos listos!'}</span>
                      </div>
                    )}

                    {/* Desglose de qué pidieron en esta mesa */}
                    {pedidoMesa && pedidoMesa.items && pedidoMesa.items.length > 0 ? (
                      <div className="my-2 p-2.5 bg-slate-950/70 border border-slate-800/90 rounded-2xl space-y-1.5 shadow-inner">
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
                            <div key={it.id} className="text-[11px] flex items-center justify-between gap-1 text-slate-300">
                              <span className="truncate flex items-center gap-1 font-semibold">
                                <span className="text-[10px] font-black text-white bg-slate-800 px-1 rounded font-display">
                                  {it.cantidad}x
                                </span>
                                <span className="truncate text-slate-200">{it.producto_nombre}</span>
                              </span>
                              <span
                                className={`text-[9px] font-black shrink-0 px-1.5 py-0.5 rounded-md ${
                                  it.estado_item === 'listo'
                                    ? 'bg-purple-900/80 text-purple-200 border border-purple-500 animate-pulse'
                                    : it.estado_item === 'servido'
                                    ? 'bg-slate-800/80 text-slate-400'
                                    : 'bg-amber-950/60 text-amber-300 border border-amber-800/40'
                                }`}
                              >
                                {it.estado_item === 'listo'
                                  ? '🔔 Listo'
                                  : it.estado_item === 'servido'
                                  ? '✓ Servido'
                                  : '⏳ Cocina'}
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
                  <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between gap-1.5 mt-auto">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        router.push(`/comanda/${mesa.id}`);
                      }}
                      className="flex-1 py-1.5 px-2 bg-emerald-600/90 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold transition flex items-center justify-center gap-1 shadow-sm cursor-pointer"
                      title="Tomar comanda"
                    >
                      <Icon icon="solar:pen-new-square-bold" className="w-3.5 h-3.5" />
                      <span>Comanda</span>
                    </button>

                    {(mesa.estado === 'esperando_pago' || (pedidoMesa && pedidoMesa.items && pedidoMesa.items.length > 0)) && (
                      <button
                        onClick={async (e) => {
                          e.stopPropagation();
                          if (mesa.estado !== 'esperando_pago') {
                            try {
                              await api.updateEstadoMesa(mesa.id, 'esperando_pago');
                              updateMesaLocal(mesa.id, 'esperando_pago');
                            } catch (_) {}
                          }
                          router.push(`/caja?mesaId=${mesa.id}`);
                        }}
                        className="py-1.5 px-2.5 bg-yellow-500/90 hover:bg-yellow-400 text-slate-950 rounded-xl text-xs font-extrabold transition flex items-center justify-center gap-1 cursor-pointer shadow-sm"
                        title="Ir a Caja para Cobrar"
                      >
                        <Icon icon="solar:bill-list-bold" className="w-3.5 h-3.5" />
                        <span>Cobrar</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      {/* MODAL DETALLADO DE MESA: MUESTRA QUÉ PIDIERON Y PERMITE SERVIR */}
      {modalMesa && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4 animate-fade-in">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-lg w-full p-6 shadow-2xl relative text-white max-h-[90vh] flex flex-col">
            {/* Cabecera del Modal */}
            <div className="flex justify-between items-start mb-4 pb-3 border-b border-slate-800">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-emerald-600 to-teal-400 flex items-center justify-center text-white font-black text-xl font-display">
                  #{modalMesa.numero}
                </div>
                <div>
                  <h3 className="text-lg font-black font-display text-white">
                    Mesa #{modalMesa.numero}
                  </h3>
                  <p className="text-xs text-slate-400">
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

            {/* SECCIÓN QUÉ PIDIERON (COMANDA ACTIVA) */}
            <div className="flex-1 overflow-y-auto pr-1 space-y-3 mb-4 scrollbar-thin">
              <div className="flex items-center justify-between">
                <span className="text-xs font-black uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
                  <Icon icon="solar:dish-bold" className="w-4 h-4" />
                  ¿Qué pidieron en esta mesa?
                </span>
                {pedidoActivoModal && (
                  <span className="text-[10px] text-slate-400 font-mono">
                    Comanda #{pedidoActivoModal.id}
                  </span>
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
                      className={`p-3 rounded-2xl border flex items-center justify-between gap-3 ${
                        item.estado_item === 'listo'
                          ? 'bg-purple-950/40 border-purple-500/50 shadow-md shadow-purple-950/50'
                          : item.estado_item === 'servido'
                          ? 'bg-slate-950/40 border-slate-800/80 opacity-80'
                          : 'bg-slate-950/80 border-slate-800'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="w-6 h-6 rounded-lg bg-slate-800 text-white font-black text-xs flex items-center justify-center font-display">
                            {item.cantidad}x
                          </span>
                          <span className="text-xs font-black text-white truncate">
                            {item.producto_nombre}
                          </span>
                        </div>
                        {item.observaciones && (
                          <div className="mt-1 pl-8">
                            <ObservacionesTags observaciones={item.observaciones} size="xs" />
                          </div>
                        )}
                        <div className="flex items-center gap-2 mt-1 pl-8">
                          <span className="text-[10px] text-slate-500 uppercase font-bold flex items-center gap-1">
                            <Icon icon={item.area === 'cocina' ? 'solar:chef-hat-bold' : 'solar:cocktail-bold'} className="w-3 h-3" />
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

                      {/* Estado del Platillo & Botón para Servir */}
                      <div className="shrink-0 flex flex-col items-end gap-1">
                        {item.estado_item === 'listo' ? (
                          <button
                            onClick={() => handleMarcarServido(pedidoActivoModal.id, item.id, item.producto_nombre)}
                            className="py-1.5 px-3 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-black text-xs rounded-xl shadow-lg shadow-emerald-600/30 flex items-center gap-1.5 transition cursor-pointer"
                          >
                            <Icon icon="solar:check-circle-bold" className="w-4 h-4" />
                            <span>Entregar</span>
                          </button>
                        ) : item.estado_item === 'servido' ? (
                          <span className="px-2 py-0.5 rounded-lg bg-purple-950/60 text-purple-300 border border-purple-800/60 text-[10px] font-extrabold flex items-center gap-1">
                            <Icon icon="solar:dish-bold" className="w-3 h-3" />
                            Servido
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-lg bg-amber-950/60 text-amber-300 border border-amber-800/60 text-[10px] font-extrabold flex items-center gap-1">
                            <Icon icon="solar:fire-bold" className="w-3 h-3" />
                            En Cocina
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {/* Resumen de cuenta acumulada en el modal */}
              {pedidoActivoModal && pedidoActivoModal.items && pedidoActivoModal.items.length > 0 && (
                <div className="p-3 bg-slate-950/90 border border-slate-800 rounded-2xl flex justify-between items-center mt-3 shadow-inner">
                  <div>
                    <span className="text-[10px] uppercase font-black text-slate-400 block tracking-wider">
                      Cuenta Acumulada
                    </span>
                    <span className="text-xs text-slate-400">
                      {pedidoActivoModal.items.reduce((s, i) => s + i.cantidad, 0)} productos consumidos
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="text-xl font-black text-emerald-400 font-display font-mono">
                      ${pedidoActivoModal.items.reduce((s, i) => s + (i.precio_unitario * i.cantidad), 0).toFixed(2)}
                    </span>
                  </div>
                </div>
              )}
            </div>

            {/* Acciones Rápidas */}
            <div className="space-y-2 pt-3 border-t border-slate-800">
              <button
                onClick={() => {
                  router.push(`/comanda/${modalMesa.id}`);
                }}
                className="w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-500 text-white font-black rounded-xl text-xs flex items-center justify-center gap-2 shadow-lg shadow-emerald-600/20 transition cursor-pointer"
              >
                <Icon icon="solar:pen-new-square-bold" className="w-4 h-4" />
                Abrir / Agregar a Comanda
              </button>

              <button
                onClick={async () => {
                  if (modalMesa.estado !== 'esperando_pago' && pedidoActivoModal) {
                    try {
                      await api.updateEstadoMesa(modalMesa.id, 'esperando_pago');
                      updateMesaLocal(modalMesa.id, 'esperando_pago');
                    } catch (_) {}
                  }
                  router.push(`/caja?mesaId=${modalMesa.id}`);
                }}
                className="w-full py-2.5 px-4 bg-yellow-500 hover:bg-yellow-400 text-slate-950 font-black rounded-xl text-xs flex items-center justify-center gap-2 shadow-lg shadow-yellow-500/20 transition cursor-pointer"
              >
                <Icon icon="solar:wallet-money-bold" className="w-4 h-4" />
                Cobrar / Liquidar Cuenta
              </button>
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
                      className={`p-1.5 text-center rounded-xl border text-[11px] font-bold transition flex items-center justify-center gap-1 ${
                        isCurrent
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
      )}
    </div>
  );
}
