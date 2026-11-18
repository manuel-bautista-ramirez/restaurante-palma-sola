"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { usePathname } from "next/navigation";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import { api, type Pedido } from "@/services/api";
import { socketService } from "@/services/socket";
import { useToastStore } from "@/stores/toastStore";
import { PRODUCT_AREAS, SOCKET_EVENTS } from "@/constants/domain";
import type { SocketItemEstadoPayload } from "@/services/socketTypes";
import Icon from "@/components/ui/Icon";
import EmptyState from "@/components/ui/EmptyState";
import { ITEM_STATES } from '@/constants/domain';

interface KdsPageProps {
  areaOverride?: "cocina" | "bar";
}

export default function KdsPage({ areaOverride }: KdsPageProps) {
  const pathname = usePathname();
  const area = areaOverride || (pathname?.includes("/bar") ? "bar" : "cocina");

  const [pedidos, setPedidos] = useState<Pedido[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [currentTime, setCurrentTime] = useState(Date.now());
  const [tabKds, setTabKds] = useState<"preparacion" | "pase">("preparacion");

  const scrollContainersRef = useRef<Record<number, HTMLDivElement | null>>({});

  const resetScrollPedido = (pedidoId: number) => {
    if (
      typeof document !== "undefined" &&
      document.activeElement instanceof HTMLElement
    ) {
      document.activeElement.blur();
    }
    const el = scrollContainersRef.current[pedidoId];
    if (el) {
      el.scrollLeft = 0;
    }
    requestAnimationFrame(() => {
      const elAfter = scrollContainersRef.current[pedidoId];
      if (elAfter) elAfter.scrollLeft = 0;
    });
  };

  const { addToast } = useToastStore();

  const reproducirAlertaSonora = useCallback(() => {
    try {
      const audioCtx = new (
        window.AudioContext || (window as any).webkitAudioContext
      )();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = "sine";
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
      console.log('DEBUG KDS - cargarComandas:', { area, dataLength: data.length, data });
      setPedidos(data);
    } catch (err) {
      console.error("Error al cargar comandas KDS:", err);
      addToast({
        title: "Error de conexión",
        description:
          "No se pudieron cargar las comandas. Verifique su conexión.",
        type: "warning",
        duration: 3000,
      });
    } finally {
      setLoading(false);
    }
  }, [area, addToast]);

  useEffect(() => {
    cargarComandas();

    const timerInterval = setInterval(() => setCurrentTime(Date.now()), 1000);
    const eventName = area === PRODUCT_AREAS.KITCHEN ? SOCKET_EVENTS.COMANDA_COCINA : SOCKET_EVENTS.COMANDA_BAR;

    const handleNuevaComanda = () => {
      reproducirAlertaSonora();
      cargarComandas();
    };

    const handleItemActualizado = (data: SocketItemEstadoPayload) => {
      console.log("📡 Cliente cocina recibió item_estado_cambiado_area:", data);
      // Cocina siempre recibe notificaciones para mantener su vista actualizada
      cargarComandas();
    };

    socketService.on(eventName, handleNuevaComanda);
    socketService.on(SOCKET_EVENTS.COMANDA_CREADA, handleNuevaComanda);
    socketService.on(SOCKET_EVENTS.ITEM_ESTADO_CAMBIADO_AREA, handleItemActualizado);
    socketService.on(SOCKET_EVENTS.ITEM_ELIMINADO, handleItemActualizado);

    return () => {
      clearInterval(timerInterval);
      socketService.off(eventName, handleNuevaComanda);
      socketService.off(SOCKET_EVENTS.COMANDA_CREADA, handleNuevaComanda);
      socketService.off(SOCKET_EVENTS.ITEM_ESTADO_CAMBIADO_AREA, handleItemActualizado);
      socketService.off(SOCKET_EVENTS.ITEM_ELIMINADO, handleItemActualizado);
    };
  }, [area, cargarComandas, reproducirAlertaSonora]);

  const handleIniciarPreparacion = async (pedidoId: number, itemId: number) => {
    resetScrollPedido(pedidoId);
    try {
      await api.updateItemEstado(pedidoId, itemId, ITEM_STATES.IN_PREPARATION);
      // Notificación viene del WebSocket via useSocketToasts
      await cargarComandas();
      resetScrollPedido(pedidoId);
    } catch (err: any) {
      addToast({ title: 'Error', description: err.message || "Error al iniciar preparación", type: 'warning', duration: 6000 });
    }
  };

  // Paso 3: Cocinero termina y marca como Servido (sin notificar aún)
  const handleServirOrden = async (pedidoId: number, itemId: number) => {
    resetScrollPedido(pedidoId);
    try {
      // Marcar este cambio como reciente para evitar notificación duplicada
      if (typeof window !== "undefined" && (window as any).markRecentChange) {
        (window as any).markRecentChange(pedidoId, itemId);
      }

      await api.updateItemEstado(pedidoId, itemId, ITEM_STATES.SERVED);
      // Notificación viene del WebSocket via useSocketToasts
      await cargarComandas();
      resetScrollPedido(pedidoId);
    } catch (err: any) {
      addToast({ title: 'Error', description: err.message || "Error al marcar como servido", type: 'warning', duration: 6000 });
    }
  };

  // Paso 4: Notificar al mesero (servido → listo, dispara notificación)
  const handleNotificarMesero = async (pedidoId: number, itemId: number) => {
    resetScrollPedido(pedidoId);
    try {
      // Marcar este cambio como reciente para evitar notificación duplicada
      if (typeof window !== "undefined" && (window as any).markRecentChange) {
        (window as any).markRecentChange(pedidoId, itemId);
      }

      await api.updateItemEstado(pedidoId, itemId, ITEM_STATES.READY);
      // La notificación viene del WebSocket via useSocketToasts
      await cargarComandas();
      resetScrollPedido(pedidoId);
    } catch (err: any) {
      addToast({ title: 'Error', description: err.message || "Error al notificar al mesero", type: 'warning', duration: 6000 });
    }
  };

  const handleRevertirPreparacion = async (
    pedidoId: number,
    itemId: number,
  ) => {
    resetScrollPedido(pedidoId);
    try {
      // Marcar este cambio como reciente para evitar notificación duplicada
      if (typeof window !== "undefined" && (window as any).markRecentChange) {
        (window as any).markRecentChange(pedidoId, itemId);
      }

      await api.updateItemEstado(pedidoId, itemId, ITEM_STATES.IN_PREPARATION);
      addToast({
        title: "Platillo regresado a Preparación",
        description: "Se quitó de la barra de pase",
        type: "info",
        duration: 3500,
      });
      await cargarComandas();
      resetScrollPedido(pedidoId);
    } catch (err: any) {
      addToast({ title: 'Error', description: err.message || "Error al revertir estado", type: 'warning', duration: 6000 });
    }
  };

  // Exportar función para marcar cambios recientes (para uso externo)
  if (typeof window !== "undefined") {
    (window as any).markRecentChange = (pedidoId: number, itemId: number) => {
      // Esta función es definida en useSocketToasts
      // Aquí solo la registramos si no existe
      if (!(window as any).markRecentChange) {
        console.warn(
          "markRecentChange no está disponible. Asegúrate de usar useSocketToasts en esta página.",
        );
      }
    };
  }

  const getTiempoTranscurrido = (fechaCreacion?: string) => {
    if (!fechaCreacion)
      return {
        minutos: 0,
        color: "text-emerald-400 border-emerald-500/40 bg-emerald-950/40",
      };
    const diffMs = currentTime - parseDate(fechaCreacion);
    const minutos = Math.max(0, Math.floor(diffMs / 60000));

    if (minutos < 10) {
      return {
        minutos,
        color: "text-emerald-400 border-emerald-500/40 bg-emerald-950/40",
      };
    } else if (minutos < 20) {
      return {
        minutos,
        color: "text-amber-400 border-amber-500/40 bg-amber-950/40",
      };
    } else {
      return {
        minutos,
        color: "text-rose-400 border-rose-500/40 bg-rose-950/40 animate-pulse",
      };
    }
  };

  const isCocina = area === "cocina";

  // Normaliza fechas de la DB (convierte "YYYY-MM-DD HH:mm:ss" de SQLite a ISO UTC)
  const parseDate = (fechaStr: string): number => {
    if (!fechaStr) return 0;
    let safeStr = fechaStr;
    if (
      fechaStr.length === 19 &&
      fechaStr.includes(" ") &&
      !fechaStr.includes("T")
    ) {
      safeStr = fechaStr.replace(" ", "T") + "Z";
    }
    return new Date(safeStr).getTime();
  };

  // Helper para calcular tiempo formateado desde un timestamp
  const getTimeSince = (
    fecha?: string | null,
  ): { label: string; seconds: number } => {
    if (!fecha) return { label: "0 seg", seconds: 0 };
    const diffMs = Math.max(0, currentTime - parseDate(fecha));
    const totalSeg = Math.floor(diffMs / 1000);
    if (totalSeg < 60) return { label: `${totalSeg} seg`, seconds: totalSeg };
    const min = Math.floor(totalSeg / 60);
    if (min < 60) return { label: `${min} min`, seconds: totalSeg };
    const hrs = Math.floor(min / 60);
    const remMin = min % 60;
    return { label: `${hrs}h ${remMin}m`, seconds: totalSeg };
  };

  // Formato para diferencia entre 2 timestamps
  const getTimeBetween = (
    from?: string | null,
    to?: string | null,
  ): { label: string; seconds: number } | null => {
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

  // Color de alerta según segundos
  const getTimeColor = (seconds: number) => {
    if (seconds < 600) return "text-emerald-400"; // < 10 min
    if (seconds < 1200) return "text-amber-400"; // < 20 min
    return "text-rose-400"; // > 20 min
  };

  // Comandas activas en cocina: solo lo que el cocinero tiene pendiente
  const comandasEnPreparacion = pedidos?.filter((p) =>
    (p.items || []).some(
      (i) =>
        i.estado_item === ITEM_STATES.PENDING ||
        i.estado_item === ITEM_STATES.IN_PREPARATION ||
        i.estado_item === ITEM_STATES.SERVED,
    ),
  ) || [];

  // Comandas con items listos esperando retiro (para pestaña de pase)
  const comandasEnPase = pedidos?.filter((p) =>
    (p.items || []).some((i) => i.estado_item === ITEM_STATES.READY),
  ) || [];

  const totalItemsEnPase = pedidos?.reduce(
    (sum, p) =>
      sum + (p.items || []).filter((i) => i.estado_item === ITEM_STATES.READY).length,
    0,
  ) || 0;

  console.log('DEBUG KDS - Render:', { loading, pedidos, pedidosLength: pedidos?.length, comandasEnPreparacionLength: comandasEnPreparacion.length });

  return (
    <div className="h-screen bg-slate-950 text-slate-100 flex flex-col overflow-hidden kds-text-normalize">
      <Navbar />

      <main className="flex-1 w-full min-w-0 mx-auto px-3 sm:px-4 md:px-6 lg:px-8 py-3 sm:py-4 md:py-6 pb-24 sm:pb-28 lg:pb-32 overflow-y-auto relative">
        {/* Cabecera del KDS */}
        {!loading &&
        comandasEnPreparacion.length === 0 &&
        tabKds === "preparacion" ? null : (
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 sm:gap-4 mb-3 sm:mb-6">
            <div className="flex items-center gap-2 sm:gap-3">
              <div
                className={`w-10 h-10 sm:w-12 sm:h-12 rounded-2xl border flex items-center justify-center ${
                  isCocina
                    ? "bg-amber-500/10 border-amber-500/30 text-amber-400"
                    : "bg-cyan-500/10 border-cyan-500/30 text-cyan-400"
                }`}
              >
                <Icon
                  icon={isCocina ? "solar:chef-hat-bold" : "solar:cup-hot-bold"}
                  className="w-6 h-6 sm:w-8 sm:h-8"
                />
              </div>
              <div>
                <h1 className="text-lg sm:text-xl md:text-2xl font-black tracking-tight text-white font-display flex items-center gap-1 sm:gap-2">
                  <span>{isCocina ? "KDS Cocina" : "BDS Bar"}</span>
                  <span
                    className={`text-[10px] sm:text-xs px-2 py-0.5 sm:px-2.5 rounded-full font-extrabold border ${
                      isCocina
                        ? "bg-amber-500/20 text-amber-300 border-amber-500/40"
                        : "bg-cyan-500/20 text-cyan-300 border-cyan-500/40"
                    }`}
                  >
                    Prep: {comandasEnPreparacion.length} • Listos:{" "}
                    {totalItemsEnPase}
                  </span>
                </h1>
                <p className="text-[10px] sm:text-xs text-slate-400 font-medium">
                  Despacho en tiempo real
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              {/* Selector de Pestañas: Preparación vs Pase */}
              <div className="flex bg-slate-900 border border-slate-800 p-1 rounded-2xl">
                <button
                  onClick={() => setTabKds("preparacion")}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-black transition cursor-pointer ${
                    tabKds === "preparacion"
                      ? "bg-amber-600 text-white shadow-md shadow-amber-600/30"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  <Icon icon="solar:fire-bold" className="w-4 h-4" />
                  <span>Comandas activas: {comandasEnPreparacion.length}</span>
                </button>

                <button
                  onClick={() => setTabKds("pase")}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-black transition cursor-pointer ${
                    tabKds === "pase"
                      ? "bg-purple-600 text-white shadow-md shadow-purple-600/30"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  <Icon icon="solar:bell-bing-bold" className="w-4 h-4" />
                  <span>Pendientes a entregar: {totalItemsEnPase}</span>
                </button>
              </div>

              <button
                onClick={reproducirAlertaSonora}
                className="p-2.5 rounded-xl bg-slate-900 border border-slate-800 text-slate-300 hover:text-white hover:bg-slate-800 transition shadow-sm cursor-pointer"
                title="Probar sonido de notificación"
              >
                <Icon
                  icon="solar:volume-loud-bold"
                  className="w-4 h-4 text-emerald-400"
                />
              </button>
            </div>
          </div>
        )}

        {/* CONTENIDO SEGÚN PESTAÑA */}
        {loading || pedidos === null ? (
          <div className="text-center py-28">
            <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-emerald-500"></div>
            <p className="mt-4 text-sm font-semibold text-slate-400">
              Conectando a la línea de cocina...
            </p>
          </div>
        ) : tabKds === "preparacion" ? (
          /* PESTAÑA 1: EN PREPARACIÓN */
          comandasEnPreparacion.length === 0 ? (
            <EmptyState
              title="Línea despejada"
              description='No hay comandas pendientes de cocción. Puedes revisar la pestaña "En Pase / Barra" para ver los platillos listos.'
              actionText="Ver platillos en pase"
              onAction={() => setTabKds("pase")}
              actionIcon="solar:bell-bing-bold"
            />
          ) : (
            <div className="flex w-full min-w-0 flex-col gap-4 pb-3">
              {comandasEnPreparacion.map((pedido) => {
                const tiempo = getTiempoTranscurrido(pedido.fecha_creacion);
                const responsableId = pedido.mesa_mesero_id ?? pedido.mesero_id;
                const responsableNombre =
                  pedido.mesa_mesero_nombre || pedido.mesero_nombre || "Mesero";
                const meseroAyudante =
                  pedido.mesero_id !== responsableId
                    ? pedido.mesero_nombre
                    : null;

                // Prioridad de estados para que cada acción mueva la tarjeta a la derecha sin desplazar la vista:
                // 1: Pendiente (🔥 Preparar) -> a la izquierda
                // 2: En Preparación (🍽️ Servir) -> a la derecha de los pendientes
                // 3: Servido (🔔 Notificar Mesero) -> a la derecha de los que se están preparando
                // 4: Listo (✓ Mesero Avisado) -> al extremo derecho
                const prioridadEstado: Record<string, number> = {
                  pendiente: 1,
                  en_preparacion: 2,
                  servido: 3,
                  listo: 4,
                };

                const itemsPorCocinar = (pedido.items || [])
                  .filter(
                    (i) =>
                      i.estado_item === ITEM_STATES.PENDING ||
                      i.estado_item === ITEM_STATES.IN_PREPARATION ||
                      i.estado_item === ITEM_STATES.SERVED,
                  )
                  .sort((a, b) => {
                    const pA = prioridadEstado[a.estado_item] ?? 99;
                    const pB = prioridadEstado[b.estado_item] ?? 99;
                    if (pA !== pB) return pA - pB;
                    return a.id - b.id;
                  });

                return (
                  <div
                    key={pedido.id}
                    className="w-full min-w-0 bg-slate-900/90 border border-slate-800 rounded-3xl shadow-xl flex flex-col overflow-hidden backdrop-blur-md"
                  >
                    <div className="bg-slate-950/80 px-4 py-3 border-b border-slate-800 flex justify-between items-center">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-xl font-black text-white font-display">
                            Mesa #{pedido.mesa_numero}
                          </span>
                          {pedido.mesa_zona && (
                            <span className="text-[10px] text-cyan-300 font-extrabold bg-cyan-950/80 border border-cyan-500/40 px-2 py-0.5 rounded-md flex items-center gap-1 shadow-xs">
                              <Icon icon="solar:map-point-linear" className="w-2.5 h-2.5 text-cyan-400" />
                              {pedido.mesa_zona}
                            </span>
                          )}
                          <span className="text-[10px] text-slate-400 font-bold bg-slate-800 px-2 py-0.5 rounded-md">
                            #{pedido.id}
                          </span>
                        </div>
                        <p className="text-[10px] text-slate-400 font-semibold flex items-center gap-1 mt-0.5">
                          <Icon
                            icon="solar:user-bold"
                            className="w-3 h-3 text-slate-500"
                          />
                          <span>Responsable: {responsableNombre}</span>
                        </p>
                        {meseroAyudante && (
                          <p className="text-[10px] text-cyan-300 font-semibold flex items-center gap-1 mt-0.5">
                            <Icon
                              icon="solar:user-plus-bold"
                              className="w-3 h-3"
                            />
                            <span>Apoyo en pedido: {meseroAyudante}</span>
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-1 px-2.5 py-1 rounded-xl border text-xs font-black text-rose-400 border-rose-500/40 bg-rose-950/40 animate-pulse">
                        <Icon
                          icon="solar:clock-circle-bold"
                          className="w-3.5 h-3.5"
                        />
                        <span>{tiempo.minutos} min</span>
                      </div>
                    </div>

                    <div
                      ref={(el) => {
                        scrollContainersRef.current[pedido.id] = el;
                      }}
                      className="kds-scroll-container flex items-stretch gap-2.5 overflow-x-auto overscroll-x-contain p-3.5 pb-4"
                    >
                      {itemsPorCocinar.map((item) => {
                        const esPendiente = item.estado_item === ITEM_STATES.PENDING;
                        const esPreparando =
                          item.estado_item === ITEM_STATES.IN_PREPARATION;
                        const esServido = item.estado_item === ITEM_STATES.SERVED;

                        // Colores de tarjeta por estado
                        const cardClass = esServido
                          ? "bg-violet-950/30 border-violet-500/50 shadow-lg shadow-violet-900/20"
                          : esPreparando
                            ? "bg-amber-950/30 border-amber-500/50 shadow-lg shadow-amber-900/20"
                            : "bg-slate-950/60 border-slate-800/80";

                        const cantBadgeClass = esServido
                          ? "bg-violet-500/25 border-violet-400/70 text-violet-100"
                          : esPreparando
                            ? "bg-amber-500/25 border-amber-400/70 text-amber-100"
                            : isCocina
                              ? "bg-blue-500/10 border-blue-500/30 text-blue-300"
                              : "bg-cyan-500/10 border-cyan-500/30 text-cyan-300";

                        const iconClass = esServido
                          ? "text-violet-400"
                          : esPreparando
                            ? "text-amber-400"
                            : "text-slate-400";

                        return (
                          <div
                            key={item.id}
                            className={`w-[min(76vw,340px)] shrink-0 rounded-2xl p-3 flex flex-col justify-between border transition-all duration-300 self-stretch ${cardClass}`}
                          >
                            <div className="flex-1 flex flex-col min-w-0">
                              <div className="flex items-start justify-between gap-2">
                                <div className="flex items-start gap-2.5 min-w-0 flex-1">
                                  <span
                                    className={`shrink-0 w-12 h-12 rounded-xl border font-black text-xl flex items-center justify-center font-display ${cantBadgeClass}`}
                                  >
                                    {item.cantidad}x
                                  </span>
                                  <div className="min-w-0 flex-1">
                                    <div className="min-h-[2.6rem] flex items-start gap-1.5">
                                      <Icon
                                        icon={
                                          isCocina
                                            ? "solar:chef-hat-bold"
                                            : "solar:cup-hot-bold"
                                        }
                                        className={`w-5 h-5 shrink-0 mt-0.5 ${iconClass}`}
                                      />
                                      <p
                                        className="text-sm font-extrabold text-white leading-tight line-clamp-2"
                                        title={item.producto_nombre}
                                      >
                                        {item.producto_nombre}
                                      </p>
                                    </div>

                                    {/* === BADGE DE ESTADO (3 pasos) === */}
                                    {esPendiente && (
                                      <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase px-2 py-0.5 rounded-md mt-0.5 bg-blue-900/50 text-blue-300 border border-blue-700/50">
                                        <Icon
                                          icon="solar:notes-bold"
                                          className="w-3 h-3"
                                        />{" "}
                                        Pedido...
                                      </span>
                                    )}
                                    {esPreparando && (
                                      <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase px-2 py-0.5 rounded-md mt-0.5 bg-amber-500/30 text-amber-200 border border-amber-400/60 animate-pulse">
                                        <Icon
                                          icon="solar:fire-bold"
                                          className="w-3 h-3"
                                        />{" "}
                                        Preparando...
                                      </span>
                                    )}
                                    {esServido && (
                                      <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase px-2 py-0.5 rounded-md mt-0.5 bg-violet-500/30 text-violet-200 border border-violet-400/60 animate-pulse">
                                        <Icon
                                          icon="solar:dish-bold"
                                          className="w-3 h-3"
                                        />{" "}
                                        Sirviendo...
                                      </span>
                                    )}

                                    {item.codigo && (
                                      <span className="text-[9px] text-slate-500 font-mono block mt-0.5">
                                        {item.codigo}
                                      </span>
                                    )}

                                    {/* === INDICADORES DE TIEMPO === */}
                                    <div className="flex flex-wrap gap-x-3 gap-y-0.5 mt-1">
                                      {/* Tiempo esperando desde que llegó el pedido */}
                                      {esPendiente &&
                                        pedido.fecha_creacion &&
                                        (() => {
                                          const t = getTimeSince(
                                            pedido.fecha_creacion,
                                          );
                                          return (
                                            <span
                                              className={`text-[9px] font-semibold flex items-center gap-0.5 ${getTimeColor(t.seconds)}`}
                                            >
                                              <Icon
                                                icon="solar:clock-circle-bold"
                                                className="w-2.5 h-2.5"
                                              />
                                              Recibido hace {t.label}
                                            </span>
                                          );
                                        })()}

                                      {/* Tiempo en preparación */}
                                      {esPreparando &&
                                        item.fecha_inicio_preparacion &&
                                        (() => {
                                          const t = getTimeSince(
                                            item.fecha_inicio_preparacion,
                                          );
                                          return (
                                            <span
                                              className={`text-[9px] font-semibold flex items-center gap-0.5 ${getTimeColor(t.seconds)}`}
                                            >
                                              <Icon
                                                icon="solar:fire-bold"
                                                className="w-2.5 h-2.5"
                                              />
                                              En preparación hace {t.label}
                                            </span>
                                          );
                                        })()}

                                      {/* Tiempo sirviendo (estado servido) */}
                                      {esServido &&
                                        item.fecha_servido &&
                                        (() => {
                                          const t = getTimeSince(
                                            item.fecha_servido,
                                          );
                                          const espera = getTimeBetween(
                                            pedido.fecha_creacion,
                                            item.fecha_inicio_preparacion,
                                          );
                                          const prep = getTimeBetween(
                                            item.fecha_inicio_preparacion,
                                            item.fecha_servido,
                                          );
                                          return (
                                            <>
                                              <span
                                                className={`text-[9px] font-semibold flex items-center gap-0.5 ${getTimeColor(t.seconds)}`}
                                              >
                                                <Icon
                                                  icon="solar:dish-bold"
                                                  className="w-2.5 h-2.5"
                                                />
                                                Sirviendo hace {t.label}
                                              </span>
                                              {espera && (
                                                <span className="text-[9px] font-semibold flex items-center gap-0.5 text-slate-400">
                                                  <Icon
                                                    icon="solar:clock-circle-bold"
                                                    className="w-2.5 h-2.5"
                                                  />
                                                  Esperó {espera.label}
                                                </span>
                                              )}
                                              {prep && (
                                                <span className="text-[9px] font-semibold flex items-center gap-0.5 text-slate-400">
                                                  <Icon
                                                    icon="solar:fire-bold"
                                                    className="w-2.5 h-2.5"
                                                  />
                                                  Preparó en {prep.label}
                                                </span>
                                              )}
                                            </>
                                          );
                                        })()}
                                    </div>
                                  </div>
                                </div>
                              </div>

                              {item.observaciones && (
                                <div className="mt-2 p-2 bg-amber-950/40 border border-amber-800/50 rounded-xl text-[11px] text-amber-300 font-semibold flex items-start gap-1.5">
                                  <Icon
                                    icon="solar:notes-bold"
                                    className="w-3.5 h-3.5 shrink-0 text-amber-400 mt-0.5"
                                  />
                                  <span>{item.observaciones}</span>
                                </div>
                              )}
                            </div>

                            {/* === BOTONES DE ACCIÓN (3 pasos) === */}
                            <div className="mt-auto pt-2">
                              {esPendiente && (
                                <button
                                  onClick={(e) => {
                                    e.currentTarget.blur();
                                    handleIniciarPreparacion(
                                      pedido.id,
                                      item.id,
                                    );
                                  }}
                                  className="w-full py-2.5 px-3 bg-linear-to-r from-amber-600 to-orange-600 hover:from-amber-500 hover:to-orange-500 text-white font-extrabold text-sm rounded-xl shadow-md shadow-amber-600/20 flex items-center justify-center gap-2 transition cursor-pointer"
                                >
                                  <Icon
                                    icon="solar:fire-bold"
                                    className="w-4 h-4"
                                  />
                                  Preparar
                                </button>
                              )}

                              {esPreparando && (
                                <button
                                  onClick={(e) => {
                                    e.currentTarget.blur();
                                    handleServirOrden(pedido.id, item.id);
                                  }}
                                  className="w-full py-2.5 px-3 bg-linear-to-r from-violet-600 to-purple-600 hover:from-violet-500 hover:to-purple-500 text-white font-extrabold text-sm rounded-xl shadow-md shadow-violet-600/20 flex items-center justify-center gap-2 transition cursor-pointer"
                                >
                                  <Icon
                                    icon="solar:dish-bold"
                                    className="w-4 h-4"
                                  />
                                  Servir
                                </button>
                              )}

                              {esServido && (
                                <button
                                  onClick={(e) => {
                                    e.currentTarget.blur();
                                    handleNotificarMesero(pedido.id, item.id);
                                  }}
                                  className="w-full py-2.5 px-3 bg-linear-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-extrabold text-sm rounded-xl shadow-lg shadow-emerald-700/30 flex items-center justify-center gap-2 transition cursor-pointer animate-pulse"
                                >
                                  <Icon
                                    icon="solar:bell-bing-bold"
                                    className="w-4 h-4"
                                  />
                                  Notificar Mesero
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )
        ) : /* PESTAÑA 2: EN EL PASE (LISTOS ESPERANDO AL MESERO) */
        comandasEnPase.length === 0 ? (
          <EmptyState
            title="No hay platillos en mostrador"
            description="Los meseros han retirado y entregado todos los platillos terminados a las mesas."
            icon="solar:bell-bing-bold"
            onClose={() => setTabKds("preparacion")}
            actionText="Volver a comandas activas"
            actionIcon="solar:fire-bold"
          />
        ) : (
          <div className="flex w-full min-w-0 flex-col gap-4 pb-3">
            {comandasEnPase.map((pedido) => {
              const responsableId = pedido.mesa_mesero_id ?? pedido.mesero_id;
              const responsableNombre =
                pedido.mesa_mesero_nombre || pedido.mesero_nombre || "Mesero";
              const meseroAyudante =
                pedido.mesero_id !== responsableId
                  ? pedido.mesero_nombre
                  : null;
              const itemsEnPase = (pedido.items || []).filter(
                (i) => i.estado_item === ITEM_STATES.READY,
              );

              return (
                <div
                  key={pedido.id}
                  className="w-full min-w-0 bg-purple-950/20 border-2 border-purple-500/40 rounded-3xl shadow-xl flex flex-col overflow-hidden backdrop-blur-md"
                >
                  <div className="bg-slate-950/80 px-4 py-3 border-b border-purple-500/30 flex justify-between items-center">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-xl font-black text-white font-display">
                          Mesa #{pedido.mesa_numero}
                        </span>
                        {pedido.mesa_zona && (
                          <span className="text-[10px] text-cyan-300 font-extrabold bg-cyan-950/80 border border-cyan-500/40 px-2 py-0.5 rounded-md flex items-center gap-1 shadow-xs">
                            <Icon icon="solar:map-point-linear" className="w-2.5 h-2.5 text-cyan-400" />
                            {pedido.mesa_zona}
                          </span>
                        )}
                      </div>
                      <p className="text-[10px] text-purple-300 font-bold flex items-center gap-1">
                        <Icon icon="solar:user-bold" className="w-3 h-3" />
                        <span>Responsable: {responsableNombre}</span>
                      </p>
                      {meseroAyudante && (
                        <p className="text-[10px] text-cyan-300 font-semibold flex items-center gap-1 mt-0.5">
                          <Icon
                            icon="solar:user-plus-bold"
                            className="w-3 h-3"
                          />
                          <span>Apoyo en pedido: {meseroAyudante}</span>
                        </p>
                      )}
                    </div>

                    <span className="px-2.5 py-1 rounded-xl bg-purple-500/20 text-purple-300 border border-purple-500/40 text-[10px] font-black uppercase tracking-wider flex items-center gap-1">
                      <Icon
                        icon="solar:bell-bing-bold"
                        className="w-3.5 h-3.5 animate-pulse"
                      />
                      Pendiente a entregar
                    </span>
                  </div>

                  <div
                    ref={(el) => {
                      scrollContainersRef.current[pedido.id] = el;
                    }}
                    className="kds-scroll-container flex items-stretch gap-2.5 overflow-x-auto overscroll-x-contain p-3.5 pb-4"
                  >
                    {itemsEnPase.map((item) => (
                      <div
                        key={item.id}
                        className="w-[min(76vw,340px)] shrink-0 bg-slate-950/70 border border-purple-500/30 rounded-2xl p-3 flex flex-col justify-between self-stretch"
                      >
                        <div className="flex-1 flex flex-col min-w-0">
                          <div className="flex items-start justify-between">
                            <div className="flex items-start gap-2.5 min-w-0 flex-1">
                              <span className="shrink-0 w-12 h-12 rounded-xl bg-purple-500/20 border border-purple-500/40 text-purple-300 font-black text-xl flex items-center justify-center font-display">
                                {item.cantidad}x
                              </span>
                              <div className="min-w-0 flex-1">
                                <div className="min-h-[2.6rem] flex items-start gap-1.5">
                                  <Icon
                                    icon={
                                      isCocina
                                        ? "solar:chef-hat-bold"
                                        : "solar:cup-hot-bold"
                                    }
                                    className={`w-5 h-5 shrink-0 mt-0.5 ${isCocina ? "text-amber-400" : "text-cyan-400"}`}
                                  />
                                  <p
                                    className="text-sm font-black text-white leading-tight line-clamp-2"
                                    title={item.producto_nombre}
                                  >
                                    {item.producto_nombre}
                                  </p>
                                </div>
                                {item.observaciones && (
                                  <p className="text-[10px] text-amber-300 mt-0.5 font-medium">
                                    Nota: {item.observaciones}
                                  </p>
                                )}

                                {/* === INDICADORES DE TIEMPO - Historial de estados === */}
                                {(() => {
                                  const espera = getTimeBetween(
                                    pedido.fecha_creacion,
                                    item.fecha_inicio_preparacion,
                                  );
                                  const prep = getTimeBetween(
                                    item.fecha_inicio_preparacion,
                                    item.fecha_servido,
                                  );
                                  const sirviendo = getTimeBetween(
                                    item.fecha_servido,
                                    item.fecha_listo,
                                  );

                                  // Determinar el estado actual y su tiempo
                                  let estadoActual = "";
                                  let tiempoActual: {
                                    label: string;
                                    seconds: number;
                                  } | null = null;
                                  let iconoActual = "";

                                  if (item.estado_item === ITEM_STATES.PENDING) {
                                    estadoActual = "Pendiente";
                                    tiempoActual = getTimeSince(
                                      pedido.fecha_creacion,
                                    );
                                    iconoActual = "solar:clock-circle-bold";
                                  } else if (
                                    item.estado_item === ITEM_STATES.IN_PREPARATION
                                  ) {
                                    estadoActual = "En preparación";
                                    tiempoActual = getTimeSince(
                                      item.fecha_inicio_preparacion,
                                    );
                                    iconoActual = "solar:fire-bold";
                                  } else if (item.estado_item === ITEM_STATES.SERVED) {
                                    estadoActual = "Sirviendo";
                                    tiempoActual = getTimeSince(
                                      item.fecha_servido,
                                    );
                                    iconoActual = "solar:dish-bold";
                                  } else if (item.estado_item === ITEM_STATES.READY) {
                                    estadoActual = "Sirviendo";
                                    tiempoActual = getTimeSince(
                                      item.fecha_listo,
                                    );
                                    iconoActual = "solar:dish-bold";
                                  }

                                  return (
                                    <>
                                      {/* === BADGE DE ESTADO - Sirviendo === */}
                                      {(item.estado_item === ITEM_STATES.SERVED ||
                                        item.estado_item === ITEM_STATES.READY) && (
                                        <span className="inline-flex items-center gap-1 text-[10px] font-black uppercase px-2 py-0.5 rounded-md mt-0.5 bg-violet-500/30 text-violet-200 border border-violet-400/60 animate-pulse">
                                          <Icon
                                            icon="solar:dish-bold"
                                            className="w-3 h-3"
                                          />{" "}
                                          Sirviendo...
                                        </span>
                                      )}

                                      <div className="mt-1 flex flex-wrap gap-x-2 gap-y-1">
                                        {/* Tiempo del estado actual */}
                                        {tiempoActual && (
                                          <span
                                            className={`text-[11px] font-bold flex items-center gap-1 ${getTimeColor(tiempoActual.seconds)}`}
                                          >
                                            <Icon
                                              icon={iconoActual}
                                              className="w-3 h-3"
                                            />
                                            {estadoActual} hace{" "}
                                            {tiempoActual.label}
                                          </span>
                                        )}

                                        {/* Historial de tiempos pasados */}
                                        {espera &&
                                          item.estado_item !== ITEM_STATES.PENDING && (
                                            <span className="text-[10px] font-semibold flex items-center gap-0.5 text-slate-400">
                                              <Icon
                                                icon="solar:clock-circle-bold"
                                                className="w-3 h-3"
                                              />
                                              Esperó {espera.label}
                                            </span>
                                          )}
                                        {prep &&
                                          item.estado_item !==
                                            ITEM_STATES.IN_PREPARATION &&
                                          item.estado_item !== ITEM_STATES.PENDING && (
                                            <span className="text-[10px] font-semibold flex items-center gap-0.5 text-slate-400">
                                              <Icon
                                                icon="solar:fire-bold"
                                                className="w-3 h-3"
                                              />
                                              Preparó en {prep.label}
                                            </span>
                                          )}
                                        {sirviendo &&
                                          item.estado_item !== ITEM_STATES.SERVED &&
                                          item.estado_item !==
                                            ITEM_STATES.IN_PREPARATION &&
                                          item.estado_item !== ITEM_STATES.PENDING && (
                                            <span className="text-[10px] font-semibold flex items-center gap-0.5 text-slate-400">
                                              <Icon
                                                icon="solar:dish-bold"
                                                className="w-3 h-3"
                                              />
                                              Sirvió en {sirviendo.label}
                                            </span>
                                          )}
                                      </div>
                                    </>
                                  );
                                })()}
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* Botón Revertir si hubo error en cocina */}
                        <div className="mt-auto pt-2">
                          <button
                            onClick={(e) => {
                              e.currentTarget.blur();
                              handleRevertirPreparacion(pedido.id, item.id);
                            }}
                            className="w-full py-1.5 px-2 bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white font-bold text-[11px] rounded-xl flex items-center justify-center gap-1 transition cursor-pointer"
                            title="Regresar platillo a preparación si necesita más tiempo"
                          >
                            <Icon
                              icon="solar:undo-left-bold"
                              className="w-3.5 h-3.5"
                            />
                            <span>Regresar a Preparación</span>
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}

      </main>

      <Footer />
    </div>
  );
}
