'use client';

import { useEffect, useState, useCallback } from 'react';
import { usePathname } from 'next/navigation';
import Navbar from '@/components/layout/Navbar';
import { api, type Pedido } from '@/services/api';
import { socketService } from '@/services/socket';
import { useToastStore } from '@/stores/toastStore';
import { Icon } from '@iconify/react';

interface KdsPageProps {
  areaOverride?: 'cocina' | 'bar';
}

export default function KdsPage({ areaOverride }: KdsPageProps) {
  const pathname = usePathname();
  const area = areaOverride || (pathname?.includes('/bar') ? 'bar' : 'cocina');

  const [pedidos, setPedidos] = useState<Pedido[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentTime, setCurrentTime] = useState(Date.now());
  const [tabKds, setTabKds] = useState<'preparacion' | 'pase'>('preparacion');

  const { addToast } = useToastStore();

  const reproducirAlertaSonora = useCallback(() => {
    try {
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(587.33, audioCtx.currentTime);
      osc.frequency.setValueAtTime(880, audioCtx.currentTime + 0.15);
      gain.gain.setValueAtTime(0.3, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.4);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.4);
    } catch {
      // Ignorar si el navegador bloquea audio antes de interacción
    }
  }, []);

  const cargarComandas = useCallback(async () => {
    try {
      const data = await api.getPedidos(area);
      setPedidos(data);
    } catch (err) {
      console.error('Error al cargar comandas KDS:', err);
    } finally {
      setLoading(false);
    }
  }, [area]);

  useEffect(() => {
    cargarComandas();

    const timerInterval = setInterval(() => setCurrentTime(Date.now()), 15000);
    const eventName = area === 'cocina' ? 'comanda_cocina' : 'comanda_bar';

    const handleNuevaComanda = () => {
      reproducirAlertaSonora();
      cargarComandas();
    };

    const handleItemActualizado = () => {
      cargarComandas();
    };

    socketService.on(eventName, handleNuevaComanda);
    socketService.on('item_estado_actualizado', handleItemActualizado);

    return () => {
      clearInterval(timerInterval);
      socketService.off(eventName, handleNuevaComanda);
      socketService.off('item_estado_actualizado', handleItemActualizado);
    };
  }, [area, cargarComandas, reproducirAlertaSonora]);

  const handleMarcarListo = async (pedidoId: number, itemId: number) => {
    try {
      await api.updateItemEstado(pedidoId, itemId, 'listo');
      addToast({
        title: '¡Platillo Listo para Servir! 🔔',
        description: 'Se notificó al mesero en el salón',
        type: 'ready',
        duration: 4000,
      });
      await cargarComandas();
    } catch (err: any) {
      alert(err.message || 'Error al marcar ítem');
    }
  };

  const handleRevertirPreparacion = async (pedidoId: number, itemId: number) => {
    try {
      await api.updateItemEstado(pedidoId, itemId, 'en_preparacion');
      addToast({
        title: 'Platillo regresado a Preparación',
        description: 'Se quitó de la barra de pase',
        type: 'info',
        duration: 3500,
      });
      await cargarComandas();
    } catch (err: any) {
      alert(err.message || 'Error al revertir estado');
    }
  };

  const getTiempoTranscurrido = (fechaCreacion?: string) => {
    if (!fechaCreacion) return { minutos: 0, color: 'text-emerald-400 border-emerald-500/40 bg-emerald-950/40' };
    const diffMs = currentTime - new Date(fechaCreacion).getTime();
    const minutos = Math.max(0, Math.floor(diffMs / 60000));

    if (minutos < 10) {
      return { minutos, color: 'text-emerald-400 border-emerald-500/40 bg-emerald-950/40' };
    } else if (minutos < 20) {
      return { minutos, color: 'text-amber-400 border-amber-500/40 bg-amber-950/40' };
    } else {
      return { minutos, color: 'text-rose-400 border-rose-500/40 bg-rose-950/40 animate-pulse' };
    }
  };

  const isCocina = area === 'cocina';

  // Comandas en preparación
  const comandasEnPreparacion = pedidos.filter((p) =>
    (p.items || []).some((i) => i.estado_item === 'pendiente' || i.estado_item === 'en_preparacion')
  );

  // Comandas con items listos esperando retiro
  const comandasEnPase = pedidos.filter((p) =>
    (p.items || []).some((i) => i.estado_item === 'listo')
  );

  const totalItemsEnPase = pedidos.reduce(
    (sum, p) => sum + (p.items || []).filter((i) => i.estado_item === 'listo').length,
    0
  );

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      <Navbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {/* Cabecera del KDS */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6">
          <div className="flex items-center gap-3">
            <div
              className={`w-12 h-12 rounded-2xl border flex items-center justify-center ${isCocina
                  ? 'bg-amber-500/10 border-amber-500/30 text-amber-400'
                  : 'bg-cyan-500/10 border-cyan-500/30 text-cyan-400'
                }`}
            >
              <Icon icon={isCocina ? 'solar:chef-hat-bold' : 'solar:cup-hot-bold'} className="w-8 h-8" />
            </div>
            <div>
              <h1 className="text-2xl font-black tracking-tight text-white font-display flex items-center gap-2">
                <span>{isCocina ? 'KDS Pantalla de Cocina' : 'BDS Pantalla de Bar'}</span>
                <span
                  className={`text-xs px-2.5 py-0.5 rounded-full font-extrabold border ${isCocina
                      ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                      : 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40'
                    }`}
                >
+                   Por marchar: {comandasEnPreparacion.length} • En pase: {totalItemsEnPase}
                </span>
              </h1>
              <p className="text-xs text-slate-400 font-medium">
                Despacho en tiempo real, barra de pase y control de entrega
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Selector de Pestañas: Preparación vs Pase */}
            <div className="flex bg-slate-900 border border-slate-800 p-1 rounded-2xl">
              <button
                onClick={() => setTabKds('preparacion')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-black transition cursor-pointer ${tabKds === 'preparacion'
                    ? 'bg-amber-600 text-white shadow-md shadow-amber-600/30'
                    : 'text-slate-400 hover:text-white'
                  }`}
              >
                <Icon icon="solar:fire-bold" className="w-4 h-4" />
                <span>En preparación: {comandasEnPreparacion.length}</span>
              </button>

              <button
                onClick={() => setTabKds('pase')}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-black transition cursor-pointer ${tabKds === 'pase'
                    ? 'bg-purple-600 text-white shadow-md shadow-purple-600/30'
                    : 'text-slate-400 hover:text-white'
                  }`}
              >
                <Icon icon="solar:bell-bing-bold" className="w-4 h-4" />
                <span>En pase / barra: {totalItemsEnPase}</span>
              </button>
            </div>

            <button
              onClick={reproducirAlertaSonora}
              className="p-2.5 rounded-xl bg-slate-900 border border-slate-800 text-slate-300 hover:text-white hover:bg-slate-800 transition shadow-sm cursor-pointer"
              title="Probar sonido de notificación"
            >
              <Icon icon="solar:volume-loud-bold" className="w-4 h-4 text-emerald-400" />
            </button>
          </div>
        </div>

        {/* CONTENIDO SEGÚN PESTAÑA */}
        {loading ? (
          <div className="text-center py-24">
            <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-emerald-500"></div>
            <p className="mt-4 text-sm font-semibold text-slate-400">Conectando a la línea de cocina...</p>
          </div>
        ) : tabKds === 'preparacion' ? (
          /* PESTAÑA 1: EN PREPARACIÓN */
          comandasEnPreparacion.length === 0 ? (
            <div className="h-96 flex flex-col items-center justify-center text-center p-8 bg-slate-900/40 border border-slate-800/80 rounded-3xl backdrop-blur-sm">
              <div className="w-16 h-16 rounded-3xl bg-slate-800/60 flex items-center justify-center mb-4 text-slate-500">
                <Icon icon="solar:check-read-bold" className="w-8 h-8 text-emerald-400/60" />
              </div>
              <h3 className="text-xl font-bold text-white font-display">Línea despejada</h3>
              <p className="text-xs text-slate-400 mt-1 max-w-sm">
                No hay comandas pendientes de cocción. Puedes revisar la pestaña <strong>"En Pase / Barra"</strong> para ver los platillos listos.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 items-start">
              {comandasEnPreparacion.map((pedido) => {
                const tiempo = getTiempoTranscurrido(pedido.fecha_creacion);
                const itemsPorCocinar = (pedido.items || []).filter(
                  (i) => i.estado_item === 'pendiente' || i.estado_item === 'en_preparacion'
                );

                return (
                  <div
                    key={pedido.id}
                    className="bg-slate-900/90 border border-slate-800 rounded-3xl shadow-xl flex flex-col overflow-hidden backdrop-blur-md"
                  >
                    <div className="bg-slate-950/80 px-4 py-3 border-b border-slate-800 flex justify-between items-center">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-xl font-black text-white font-display">
                            Mesa #{pedido.mesa_numero}
                          </span>
                          <span className="text-[10px] text-slate-400 font-bold bg-slate-800 px-2 py-0.5 rounded-md">
                            #{pedido.id}
                          </span>
                        </div>
                        <p className="text-[10px] text-slate-400 font-semibold flex items-center gap-1 mt-0.5">
                          <Icon icon="solar:user-bold" className="w-3 h-3 text-slate-500" />
                          <span>{pedido.mesero_nombre || 'Mesero'}</span>
                        </p>
                      </div>

                      <div
                        className={`flex items-center gap-1 px-2.5 py-1 rounded-xl border text-xs font-black ${tiempo.color}`}
                      >
                        <Icon icon="solar:clock-circle-bold" className="w-3.5 h-3.5" />
                        <span>{tiempo.minutos} min</span>
                      </div>
                    </div>

                    <div className="p-3.5 space-y-2.5 flex-1">
                      {itemsPorCocinar.map((item) => (
                        <div
                          key={item.id}
                          className="bg-slate-950/60 border border-slate-800/80 rounded-2xl p-3 flex flex-col gap-2"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-start gap-2.5">
                              <span className={`shrink-0 w-12 h-12 rounded-xl border font-black text-xl flex items-center justify-center gap-0.5 font-display ${isCocina
                                  ? 'bg-amber-500/10 border-amber-500/30 text-amber-300'
                                  : 'bg-cyan-500/10 border-cyan-500/30 text-cyan-300'
                                }`}>
                                {item.cantidad}x
                              </span>
                              <div>
                                <p className="text-sm font-extrabold text-white leading-tight flex items-center gap-1.5">
                                  <Icon
                                    icon={isCocina ? 'solar:chef-hat-bold' : 'solar:cup-hot-bold'}
                                    className={`w-5 h-5 shrink-0 ${isCocina ? 'text-amber-400' : 'text-cyan-400'}`}
                                  />
                                  {item.producto_nombre}
                                </p>
                                {item.codigo && (
                                  <span className="text-[9px] text-slate-500 font-mono">
                                    {item.codigo}
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>

                          {item.observaciones && (
                            <div className="p-2 bg-amber-950/40 border border-amber-800/50 rounded-xl text-[11px] text-amber-300 font-semibold flex items-start gap-1.5">
                              <Icon icon="solar:notes-bold" className="w-3.5 h-3.5 shrink-0 text-amber-400 mt-0.5" />
                              <span>{item.observaciones}</span>
                            </div>
                          )}

                          <button
                            onClick={() => handleMarcarListo(pedido.id, item.id)}
                            className="w-full mt-1 py-2 px-3 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-extrabold text-xs rounded-xl shadow-md shadow-emerald-600/20 flex items-center justify-center gap-1.5 transition cursor-pointer"
                          >
                            <Icon icon="solar:check-circle-bold" className="w-4 h-4" />
                            <span>Listo para Servir (Pase)</span>
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )
        ) : (
          /* PESTAÑA 2: EN EL PASE (LISTOS ESPERANDO AL MESERO) */
          comandasEnPase.length === 0 ? (
            <div className="h-96 flex flex-col items-center justify-center text-center p-8 bg-slate-900/40 border border-slate-800/80 rounded-3xl backdrop-blur-sm">
              <div className="w-16 h-16 rounded-3xl bg-slate-800/60 flex items-center justify-center mb-4 text-slate-500">
                <Icon icon="solar:bell-bing-bold" className="w-8 h-8 text-purple-400/60" />
              </div>
              <h3 className="text-xl font-bold text-white font-display">No hay platillos en mostrador</h3>
              <p className="text-xs text-slate-400 mt-1 max-w-sm">
                Los meseros han retirado y entregado todos los platillos terminados a las mesas.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 items-start">
              {comandasEnPase.map((pedido) => {
                const itemsEnPase = (pedido.items || []).filter((i) => i.estado_item === 'listo');

                return (
                  <div
                    key={pedido.id}
                    className="bg-purple-950/20 border-2 border-purple-500/40 rounded-3xl shadow-xl flex flex-col overflow-hidden backdrop-blur-md"
                  >
                    <div className="bg-slate-950/80 px-4 py-3 border-b border-purple-500/30 flex justify-between items-center">
                      <div>
                        <span className="text-xl font-black text-white font-display">
                          Mesa #{pedido.mesa_numero}
                        </span>
                        <p className="text-[10px] text-purple-300 font-bold flex items-center gap-1">
                          <Icon icon="solar:user-bold" className="w-3 h-3" />
                          <span>Mesero: {pedido.mesero_nombre || 'Mesero'}</span>
                        </p>
                      </div>

                      <span className="px-2.5 py-1 rounded-xl bg-purple-500/20 text-purple-300 border border-purple-500/40 text-[10px] font-black uppercase tracking-wider flex items-center gap-1">
                        <Icon icon="solar:bell-bing-bold" className="w-3.5 h-3.5 animate-pulse" />
                        Esperando Retiro
                      </span>
                    </div>

                    <div className="p-3.5 space-y-2.5 flex-1">
                      {itemsEnPase.map((item) => (
                        <div
                          key={item.id}
                          className="bg-slate-950/70 border border-purple-500/30 rounded-2xl p-3 flex flex-col gap-2"
                        >
                          <div className="flex items-start justify-between">
                            <div className="flex items-start gap-2">
                              <span className="w-12 h-12 rounded-xl bg-purple-500/20 border border-purple-500/40 text-purple-300 font-black text-xl flex items-center justify-center font-display">
                                {item.cantidad}x
                              </span>
                              <div>
                                <p className="text-sm font-black text-white leading-tight flex items-center gap-1.5">
                                  <Icon
                                    icon={isCocina ? 'solar:chef-hat-bold' : 'solar:cup-hot-bold'}
                                    className={`w-5 h-5 shrink-0 ${isCocina ? 'text-amber-400' : 'text-cyan-400'}`}
                                  />
                                  {item.producto_nombre}
                                </p>
                                {item.observaciones && (
                                  <p className="text-[10px] text-amber-300 mt-0.5 font-medium">
                                    Nota: {item.observaciones}
                                  </p>
                                )}
                              </div>
                            </div>
                          </div>

                          {/* Botón Revertir si hubo error en cocina */}
                          <button
                            onClick={() => handleRevertirPreparacion(pedido.id, item.id)}
                            className="w-full mt-1 py-1.5 px-2 bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white font-bold text-[11px] rounded-xl flex items-center justify-center gap-1 transition cursor-pointer"
                            title="Regresar platillo a preparación si necesita más tiempo"
                          >
                            <Icon icon="solar:undo-left-bold" className="w-3.5 h-3.5" />
                            <span>Regresar a Preparación</span>
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>
          )
        )}
      </main>
    </div>
  );
}
