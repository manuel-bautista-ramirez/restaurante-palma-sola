'use client';

import { useEffect, useState, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
import { api, type Producto, type Pedido } from '@/services/api';
import { socketService } from '@/services/socket';
import { useAuthStore } from '@/stores/authStore';
import { useTableStore } from '@/stores/tableStore';
import { useCartStore } from '@/stores/cartStore';
import { useToastStore } from '@/stores/toastStore';
import { Icon } from '@iconify/react';

const CATEGORIA_INFO: Record<string, { label: string; icon: string }> = {
  todos: { label: 'Todo el Menú', icon: 'solar:layers-minimalistic-bold' },
  '1': { label: 'Entradas', icon: 'solar:leaf-bold' },
  '2': { label: 'Platos Fuertes', icon: 'solar:fire-bold' },
  '3': { label: 'Mariscos & Pescados', icon: 'solar:fish-bold' },
  '4': { label: 'Bebidas & Aguas', icon: 'solar:cup-hot-bold' },
  '5': { label: 'Coctelería & Bar', icon: 'solar:cocktail-bold' },
  '6': { label: 'Postres', icon: 'solar:cupcake-bold' },
};

export default function ComanderoPage() {
  const params = useParams();
  const mesaId = params?.mesaId as string;
  const router = useRouter();

  const [productos, setProductos] = useState<Producto[]>([]);
  const [categoriaActiva, setCategoriaActiva] = useState<string>('todos');
  const [loading, setLoading] = useState(true);
  const [enviando, setEnviando] = useState(false);
  const [errorEnvio, setErrorEnvio] = useState<string | null>(null);

  // Pedido activo previo de la mesa y pestaña lateral ('nuevo' vs 'ordenado')
  const [pedidoActivo, setPedidoActivo] = useState<Pedido | null>(null);
  const [tabLateral, setTabLateral] = useState<'nuevo' | 'ordenado'>('nuevo');

  // Estados visuales táctiles para feedback inmediato al mesero
  const [recentlyAddedId, setRecentlyAddedId] = useState<number | null>(null);
  const [bumpCart, setBumpCart] = useState(false);

  // Modal de notas/observaciones
  const [productoNota, setProductoNota] = useState<Producto | null>(null);
  const [notaTexto, setNotaTexto] = useState('');
  const [editandoItem, setEditandoItem] = useState<number | null>(null);

  // Usuario actual y estado de mesas atendidas
  const { user } = useAuthStore();
  const { mesasAtendidas, setMesasAtendidas } = useTableStore();

  const {
    items,
    setMesaId,
    addItem,
    removeItem,
    updateCantidad,
    updateObservaciones,
    clearCart,
    getTotal,
    getItemCount,
  } = useCartStore();

  const { addToast } = useToastStore();

  const cargarPedidoActivo = useCallback(async () => {
    if (!mesaId) return;
    try {
      const mesas = await api.getMesas();
      const mesaActual = mesas.find((m) => m.id === Number(mesaId));
      if (mesaActual && mesaActual.estado === 'disponible') {
        setPedidoActivo(null);
        return;
      }

      const data = await api.getPedidos(undefined, undefined, Number(mesaId));
      const activo = data.find((p: any) => p.mesa_id === Number(mesaId) && p.estado !== 'cancelado' && p.cuenta_estado !== 'pagada');
      setPedidoActivo(activo || null);
    } catch (err) {
      console.error('Error al cargar comanda activa de mesa:', err);
      addToast({
        title: 'Error de conexión',
        description: 'No se pudo cargar la información de la mesa. Verifique su conexión.',
        type: 'warning',
        duration: 3000,
      });
    }
  }, [mesaId, addToast]);

  useEffect(() => {
    if (mesaId) {
      const numMesa = Number(mesaId);
      setMesaId(numMesa);

      // Notificar a todos los meseros que este mesero empezó a atender la mesa
      if (user?.id) {
        socketService.emit('mesa:iniciar_atencion', {
          mesaId: numMesa,
          meseroId: user.id,
          meseroNombre: user.nombre || 'Mesero',
        });
      }
    }

    const fetchProductos = async () => {
      try {
        const data = await api.getProductos();
        setProductos(data);
      } catch (err) {
        console.error('Error al cargar menú:', err);
        addToast({
          title: 'Error de conexión',
          description: 'No se pudo cargar el menú. Verifique su conexión.',
          type: 'warning',
          duration: 3000,
        });
      } finally {
        setLoading(false);
      }
    };
    fetchProductos();
    cargarPedidoActivo();

    const handleUpdate = (data?: any) => {
      // Solo actualizar cuando el estado es relevante para el mesero (listo o entregado)
      // No actualizar cuando está en preparación o servido en cocina
      if (!data || data.estado === 'listo' || data.estado === 'entregado') {
        cargarPedidoActivo();
      }
    };

    const handlePago = (data: { mesaId: number }) => {
      if (data?.mesaId === Number(mesaId)) {
        setPedidoActivo(null);
      }
    };

    const handleMesasAtendidas = (list: any[]) => {
      if (Array.isArray(list)) {
        setMesasAtendidas(list);
      }
    };

    socketService.on('item_estado_actualizado', handleUpdate);
    socketService.on('comanda_creada', handleUpdate);
    socketService.on('estado_mesa_actualizado', handleUpdate);
    socketService.on('pago_procesado', handlePago);
    socketService.on('mesas_atendidas_actualizadas', handleMesasAtendidas);

    return () => {
      // Al salir de la vista de comanda, liberar la mesa para que otros meseros puedan usarla
      if (mesaId) {
        socketService.emit('mesa:terminar_atencion', { mesaId: Number(mesaId) });
      }
      socketService.off('item_estado_actualizado', handleUpdate);
      socketService.off('comanda_creada', handleUpdate);
      socketService.off('estado_mesa_actualizado', handleUpdate);
      socketService.off('pago_procesado', handlePago);
      socketService.off('mesas_atendidas_actualizadas', handleMesasAtendidas);
    };
  }, [mesaId, user, setMesaId, cargarPedidoActivo, addToast, setMesasAtendidas]);

  const categoriasDisponibles = ['todos', ...new Set(productos.map((p) => p.categoria_id.toString()))];

  const productosFiltrados = productos.filter((p) => {
    if (!p.disponible) return false;
    if (categoriaActiva === 'todos') return true;
    return p.categoria_id.toString() === categoriaActiva;
  });

  const handlePedir = (prod: Producto) => {
    addItem(prod);
    setRecentlyAddedId(prod.id);
    setBumpCart(true);

    // Si el mesero estaba revisando lo ya ordenado, cambiamos a la pestaña de nuevo pedido
    if (tabLateral === 'ordenado') {
      setTabLateral('nuevo');
    }

    // Sonido táctil sutil de adición rápida
    try {
      const audioCtx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(659.25, audioCtx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(880, audioCtx.currentTime + 0.08);
      gain.gain.setValueAtTime(0.2, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.15);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.15);
    } catch (_) {}

    setTimeout(() => setRecentlyAddedId(null), 700);
    setTimeout(() => setBumpCart(false), 350);
  };

  const handleAgregarConNota = () => {
    if (productoNota) {
      if (editandoItem !== null) {
        // Editando nota de item existente
        updateObservaciones(editandoItem, notaTexto.trim() || undefined);
        addToast({
          title: `Nota actualizada`,
          description: `${productoNota.nombre}`,
          type: 'info',
          duration: 3000,
        });
        setEditandoItem(null);
      } else {
        // Agregando nuevo item con nota
        addItem(productoNota, notaTexto.trim() || undefined);
        setRecentlyAddedId(productoNota.id);
        setBumpCart(true);

        if (tabLateral === 'ordenado') {
          setTabLateral('nuevo');
        }

        addToast({
          title: `Agregado: ${productoNota.nombre}`,
          description: `Con nota: "${notaTexto.trim()}"`,
          type: 'info',
          duration: 3000,
        });

        setTimeout(() => setRecentlyAddedId(null), 700);
        setTimeout(() => setBumpCart(false), 350);
      }

      setProductoNota(null);
      setNotaTexto('');
    }
  };

  const handleEditarNota = (producto: Producto, productoId: number, notaActual?: string) => {
    setProductoNota(producto);
    setNotaTexto(notaActual || '');
    setEditandoItem(productoId);
  };

  const agregarNotaRapida = (nota: string) => {
    setNotaTexto((prev) => {
      if (prev) {
        return prev + (prev.endsWith(' ') ? '' : ', ') + nota;
      }
      return nota;
    });
  };

  const handleLlevarItem = async (pedidoId: number, itemId: number, nombreProducto?: string) => {
    try {
      await api.updateItemEstado(pedidoId, itemId, 'en_entrega');
      addToast({
        title: `🚶 Llevando a mesa`,
        description: `${nombreProducto || 'Platillo'} retirado. En camino a comensales`,
        type: 'info',
        duration: 3500,
      });
      await cargarPedidoActivo();
    } catch (err: any) {
      addToast({
        title: 'Error al cambiar estado',
        description: err.message || 'No se pudo actualizar',
        type: 'warning',
        duration: 4000,
      });
    }
  };

  const handleEntregarItem = async (pedidoId: number, itemId: number, nombreProducto?: string) => {
    try {
      await api.marcarEntregado(pedidoId, itemId);
      addToast({
        title: `¡Platillo Entregado! 🍽️`,
        description: `${nombreProducto || 'Platillo'} entregado a los comensales`,
        type: 'success',
        duration: 3500,
      });
      await cargarPedidoActivo();
    } catch (err: any) {
      addToast({
        title: 'Error al entregar',
        description: err.message || 'No se pudo marcar el ítem como entregado',
        type: 'warning',
        duration: 4000,
      });
    }
  };

  const handleEliminarItem = async (pedidoId: number, itemId: number, nombreProducto?: string) => {
    if (!confirm(`¿Deseas eliminar "${nombreProducto || 'este producto'}" de la comanda? Esta acción solo es posible antes de que empiece a prepararse.`)) {
      return;
    }

    try {
      const res = await api.eliminarItemPedido(pedidoId, itemId);
      addToast({
        title: 'Platillo Eliminado 🗑️',
        description: res.message || `${nombreProducto || 'Platillo'} eliminado de la comanda`,
        type: 'info',
        duration: 3500,
      });
      await cargarPedidoActivo();
    } catch (err: any) {
      addToast({
        title: 'No se pudo eliminar',
        description: err.message || 'El platillo ya se encuentra en preparación en cocina',
        type: 'warning',
        duration: 4500,
      });
    }
  };

  const handleCancelarPedido = async (pedidoId: number) => {
    if (!confirm('¿Estás seguro de cancelar este pedido completo? Esta acción no se puede deshacer.')) {
      return;
    }

    try {
      await api.cancelarPedido(pedidoId);
      addToast({
        title: 'Pedido Cancelado',
        description: 'El pedido ha sido cancelado correctamente',
        type: 'warning',
        duration: 4000,
      });
      await cargarPedidoActivo();
    } catch (err: any) {
      addToast({
        title: 'Error al cancelar',
        description: err.message || 'No se pudo cancelar el pedido',
        type: 'warning',
        duration: 4000,
      });
    }
  };

  const itemsActivos = pedidoActivo?.items || [];
  const itemsListosCount = itemsActivos.filter((i) => i.estado_item === 'listo').length;
  const itemsEnEntregaCount = itemsActivos.filter((i) => i.estado_item === 'en_entrega').length;
  const totalActivo = itemsActivos.reduce((sum, i) => sum + i.precio_unitario * i.cantidad, 0);

  const handleEnviarComanda = async () => {
    if (!mesaId || items.length === 0) return;

    setEnviando(true);
    setErrorEnvio(null);

    const idempotencyKey = `comanda-mesa-${mesaId}-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;

    try {
      const payload = items.map((i) => ({
        producto_id: i.producto.id,
        cantidad: i.cantidad,
        observaciones: i.observaciones || null,
      }));

      await api.crearPedido(Number(mesaId), payload, idempotencyKey);

      addToast({
        title: `¡Comanda Marchada con Éxito! 🌴`,
        description: `Mesa #${mesaId} enviada a Cocina y Bar en tiempo real (${items.length} items)`,
        type: 'order',
        duration: 5500,
      });

      clearCart();
      await cargarPedidoActivo();
      if (mesaId) {
        socketService.emit('mesa:terminar_atencion', { mesaId: Number(mesaId) });
      }
      router.push('/mesas');
    } catch (err: any) {
      setErrorEnvio(err.message || 'Error al enviar comanda.');
    } finally {
      setEnviando(false);
    }
  };

  const numMesa = Number(mesaId);
  const otraAtencion = mesasAtendidas.find(
    (a) => a.mesaId === numMesa && a.meseroId !== user?.id && user?.rol === 'mesero'
  );

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      <Navbar />

      <div className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 pb-40 flex flex-col lg:flex-row gap-6">
        {/* Catálogo de Productos */}
        <div className="flex-1 flex flex-col min-w-0">
          {otraAtencion && (
            <div className="mb-4 p-3.5 rounded-2xl bg-amber-500/15 border border-amber-500/40 text-amber-300 flex items-center justify-between gap-3 text-xs font-semibold shadow-lg">
              <div className="flex items-center gap-2.5">
                <Icon icon="solar:shield-warning-bold" className="w-5 h-5 text-amber-400 shrink-0 animate-bounce" />
                <span>
                  <strong>Aviso de concurrencia:</strong> La Mesa #{mesaId} está siendo atendida en este momento por <strong>{otraAtencion.meseroNombre}</strong>.
                </span>
              </div>
              <button
                onClick={() => {
                  socketService.emit('mesa:terminar_atencion', { mesaId: numMesa });
                  router.push('/mesas');
                }}
                className="px-3 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-xl text-xs transition cursor-pointer shrink-0"
              >
                Volver a Mesas
              </button>
            </div>
          )}

          {/* Cabecera con botón de retorno y Mesa activa */}
          <div className="flex items-center justify-between gap-4 mb-4">
            <button
              onClick={() => {
                if (mesaId) {
                  socketService.emit('mesa:terminar_atencion', { mesaId: Number(mesaId) });
                }
                router.push('/mesas');
              }}
              className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-slate-900 border border-slate-800 text-slate-300 hover:text-white hover:bg-slate-800 text-xs font-bold transition cursor-pointer"
            >
              <Icon icon="solar:arrow-left-bold" className="w-4 h-4" />
              <span>Volver a Mesas</span>
            </button>

            <div className="flex items-center gap-2.5">
              {itemsActivos.length > 0 && (
                <button
                  onClick={() => setTabLateral('ordenado')}
                  className={`flex items-center gap-2 px-3 py-1.5 rounded-2xl border transition cursor-pointer ${
                    tabLateral === 'ordenado'
                      ? 'bg-purple-600 text-white border-purple-500 shadow-md shadow-purple-600/30'
                      : 'bg-purple-950/40 hover:bg-purple-900/50 border-purple-500/40 text-purple-300'
                  }`}
                  title="Ver qué pidieron en esta mesa"
                >
                  <Icon icon="solar:notes-bold" className="w-4 h-4 text-purple-400" />
                  <span className="text-xs font-black">
                    Platillos marchados: {itemsActivos.length}
                  </span>
                  <span className="text-xs font-mono font-bold text-emerald-400 bg-slate-950/60 px-1.5 py-0.5 rounded-lg border border-slate-800">
                    ${totalActivo.toFixed(2)}
                  </span>
                  {itemsListosCount > 0 && (
                    <span className="text-[10px] bg-purple-500 text-white font-black px-1.5 py-0.2 rounded-full animate-pulse">
                      ¡{itemsListosCount} en barra!
                    </span>
                  )}
                  {itemsEnEntregaCount > 0 && (
                    <span className="text-[10px] bg-cyan-500 text-white font-black px-1.5 py-0.2 rounded-full animate-pulse">
                      ¡{itemsEnEntregaCount} en camino!
                    </span>
                  )}
                </button>
              )}

              <div className="flex items-center gap-2 bg-emerald-950/50 border border-emerald-500/30 px-4 py-1.5 rounded-2xl">
                <span className="text-xs font-bold text-slate-400">Atendiendo:</span>
                <span className="text-base font-black text-emerald-400 font-display">
                  MESA #{mesaId}
                </span>
              </div>
            </div>
          </div>

          {/* Selector de Categorías con Iconify */}
          <div className="flex gap-2 overflow-x-auto pb-2 mb-4 scrollbar-thin">
            {categoriasDisponibles.map((catId) => {
              const info = CATEGORIA_INFO[catId] || {
                label: `Categoría ${catId}`,
                icon: 'solar:tag-bold',
              };
              const isSelected = categoriaActiva === catId;
              return (
                <button
                  key={catId}
                  onClick={() => setCategoriaActiva(catId)}
                  className={`flex items-center gap-2 px-3.5 py-2.5 rounded-2xl text-xs font-extrabold whitespace-nowrap transition-all duration-150 cursor-pointer ${
                    isSelected
                      ? 'bg-linear-to-r from-emerald-600 to-teal-600 text-white shadow-lg shadow-emerald-600/30'
                      : 'bg-slate-900/80 text-slate-400 hover:text-white hover:bg-slate-800/80 border border-slate-800/80'
                  }`}
                >
                  <Icon icon={info.icon} className="w-4 h-4" />
                  <span>{info.label}</span>
                </button>
              );
            })}
          </div>

          {/* Grid de Productos Táctiles */}
          {loading ? (
            <div className="flex-1 flex items-center justify-center py-20">
              <div className="inline-block animate-spin rounded-full h-10 w-10 border-b-2 border-emerald-500"></div>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3.5 flex-1 auto-rows-max">
              {productosFiltrados.map((prod) => {
                const itemEnOrden = items.find((i) => i.producto.id === prod.id);
                const cantidadEnOrden = itemEnOrden ? itemEnOrden.cantidad : 0;
                const isJustAdded = recentlyAddedId === prod.id;

                return (
                  <div
                    key={prod.id}
                    className={`rounded-2xl p-3.5 flex flex-col justify-between transition-all duration-200 group backdrop-blur-sm relative border ${
                      isJustAdded
                        ? 'bg-slate-900 border-emerald-400 ring-2 ring-emerald-400 shadow-2xl shadow-emerald-500/30 scale-[1.02]'
                        : cantidadEnOrden > 0
                        ? 'bg-slate-900/95 border-emerald-500/50 shadow-md shadow-emerald-950/40'
                        : 'bg-slate-900/80 border-slate-800/90 hover:border-slate-700'
                    }`}
                  >
                    {/* Floating +1 Pop Badge al pulsar */}
                    {isJustAdded && (
                      <span className="absolute -top-3 right-4 bg-emerald-400 text-slate-950 font-black text-xs px-2.5 py-0.5 rounded-full shadow-2xl pointer-events-none animate-float-up z-30 font-display flex items-center gap-1 border border-white/60">
                        +1 ¡Agregado!
                      </span>
                    )}

                    <div>
                      <div className="flex justify-between items-start mb-1.5">
                        <span
                          className={`text-[9px] font-extrabold uppercase px-2 py-0.5 rounded-lg border flex items-center gap-1 ${
                            prod.area === 'cocina'
                              ? 'bg-amber-950/40 text-amber-300 border-amber-800/60'
                              : 'bg-cyan-950/40 text-cyan-300 border-cyan-800/60'
                          }`}
                        >
                          <Icon
                            icon={prod.area === 'cocina' ? 'solar:chef-hat-bold' : 'solar:cocktail-bold'}
                            className="w-3 h-3"
                          />
                          {prod.area}
                        </span>

                        <div className="flex items-center gap-1.5">
                          {cantidadEnOrden > 0 && (
                            <span className="px-2 py-0.5 rounded-full bg-emerald-500 text-white font-black text-[11px] shadow-md shadow-emerald-500/40 flex items-center gap-0.5 animate-bump font-display">
                              <Icon icon="solar:check-circle-bold" className="w-3 h-3" />
                              x{cantidadEnOrden}
                            </span>
                          )}
                          <span className="text-[10px] text-slate-500 font-mono font-bold">
                            {prod.codigo}
                          </span>
                        </div>
                      </div>

                      <h4 className="font-extrabold text-sm text-white leading-tight mb-1 group-hover:text-emerald-300 transition-colors">
                        {prod.nombre}
                      </h4>

                      {prod.descripcion && (
                        <p className="text-[11px] text-slate-400 line-clamp-2 leading-snug mb-2 font-medium">
                          {prod.descripcion}
                        </p>
                      )}
                    </div>

                    <div className="pt-2 border-t border-slate-800/80 flex flex-col gap-2 mt-2">
                      <div className="flex items-center justify-between">
                        <span className="text-base font-black text-emerald-400 font-display">
                          ${Number(prod.precio).toFixed(2)}
                        </span>

                        <div className="flex items-center gap-1">
                          {/* Botón Nota Especial */}
                          <button
                            onClick={() => {
                              setProductoNota(prod);
                              setNotaTexto('');
                            }}
                            className="p-2 rounded-xl bg-slate-800 text-slate-400 hover:text-amber-400 hover:bg-slate-700 transition cursor-pointer"
                            title="Agregar con nota especial"
                          >
                            <Icon icon="solar:notes-bold" className="w-4 h-4" />
                          </button>

                          {/* Botón Pedir con Feedback Táctil */}
                          <button
                            onClick={() => handlePedir(prod)}
                            className={`px-2 py-1.5 rounded-xl font-extrabold text-[10px] sm:text-xs flex items-center gap-1 transition-all duration-200 cursor-pointer shadow-md ${
                              isJustAdded
                                ? 'bg-emerald-400 text-slate-950 scale-105 shadow-emerald-400/40 font-black'
                                : cantidadEnOrden > 0
                                ? 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-emerald-600/20'
                                : 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-emerald-600/20'
                            }`}
                          >
                            <Icon
                              icon={isJustAdded ? 'solar:check-circle-bold' : 'solar:add-circle-bold'}
                              className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${isJustAdded ? 'text-slate-950 animate-bump' : ''}`}
                            />
                            <span className="hidden sm:inline">
                              {isJustAdded ? '¡Agregado!' : cantidadEnOrden > 0 ? `Pedir (+${cantidadEnOrden})` : 'Pedir'}
                            </span>
                            <span className="sm:hidden">
                              {isJustAdded ? '¡+' : cantidadEnOrden > 0 ? `+${cantidadEnOrden}` : '+'}
                            </span>
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Panel Lateral: Comanda y Carrito de la Mesa */}
        <div className="w-full lg:w-96 bg-slate-900/90 border border-slate-800 rounded-3xl p-5 flex flex-col h-[calc(100vh-8rem)] sticky top-20 shadow-2xl backdrop-blur-xl">
          {/* Cabecera del Panel Lateral */}
          <div className="flex justify-between items-center pb-3 border-b border-slate-800 mb-3">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
                <Icon icon="solar:cart-bold" className="w-4 h-4" />
              </div>
              <h3 className="font-black text-base text-white font-display">
                Mesa #{mesaId}
              </h3>
            </div>

            {/* Total acumulado general si existe orden previa */}
            {itemsActivos.length > 0 && (
              <span className="text-[11px] text-slate-400 font-bold flex items-center gap-1">
                <span>Total Mesa:</span>
                <span className="text-emerald-400 font-mono font-black text-xs">
                  ${(totalActivo + getTotal()).toFixed(2)}
                </span>
              </span>
            )}
          </div>

          {/* Selector de Pestañas: Nuevo Pedido vs Ya Ordenado */}
          <div className="flex bg-slate-950/80 p-1 rounded-2xl border border-slate-800 mb-3 shrink-0">
            <button
              onClick={() => setTabLateral('nuevo')}
              className={`flex-1 py-2 px-2.5 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                tabLateral === 'nuevo'
                  ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/30'
                  : 'text-slate-400 hover:text-white hover:bg-slate-900/50'
              }`}
            >
              <Icon icon="solar:cart-bold" className="w-4 h-4" />
              <span>Nuevo Pedido</span>
              {getItemCount() > 0 && (
                <span
                  className={`px-1.5 py-0.2 rounded-full text-[10px] font-extrabold ${
                    bumpCart ? 'animate-bump bg-white text-emerald-700' : 'bg-emerald-800 text-white'
                  }`}
                >
                  {getItemCount()}
                </span>
              )}
            </button>

            <button
              onClick={() => setTabLateral('ordenado')}
              className={`flex-1 py-2 px-2.5 rounded-xl text-xs font-black flex items-center justify-center gap-1.5 transition-all cursor-pointer relative ${
                tabLateral === 'ordenado'
                  ? 'bg-purple-600 text-white shadow-md shadow-purple-600/30'
                  : 'text-slate-400 hover:text-white hover:bg-slate-900/50'
              }`}
            >
              <Icon icon="solar:notes-bold" className="w-4 h-4" />
              <span>Ya ordenado: {itemsActivos.length}</span>
              <span
                className={`px-1.5 py-0.2 rounded-full text-[10px] font-extrabold ${
                  tabLateral === 'ordenado' ? 'bg-purple-800 text-white' : 'bg-slate-800 text-slate-300'
                }`}
              >
                {itemsActivos.length}
              </span>
              {itemsListosCount > 0 && (
                <span className="w-2 h-2 rounded-full bg-purple-400 animate-ping absolute top-1 right-1"></span>
              )}
            </button>
          </div>

          {/* VISTA 1: NUEVO PEDIDO / CARRITO ACTUAL */}
          {tabLateral === 'nuevo' && (
            <>
              {/* Banner de aviso si ya hay platillos en marcha */}
              {itemsActivos.length > 0 && (
                <button
                  onClick={() => setTabLateral('ordenado')}
                  className="w-full mb-3 p-2.5 bg-purple-950/40 hover:bg-purple-900/50 border border-purple-500/40 rounded-2xl flex items-center justify-between text-left transition group cursor-pointer"
                >
                  <div className="flex items-center gap-2">
                    <div className="w-7 h-7 rounded-lg bg-purple-500/20 text-purple-300 flex items-center justify-center">
                      <Icon icon="solar:notes-bold" className="w-4 h-4" />
                    </div>
                    <div>
                      <p className="text-xs font-black text-white">Esta mesa ya tiene orden activa</p>
                      <p className="text-[10px] text-purple-300">
                        Platillos ordenados: {itemsActivos.length} (${totalActivo.toFixed(2)})
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 text-purple-400 text-xs font-bold group-hover:translate-x-0.5 transition-transform">
                    <span>Ver</span>
                    <Icon icon="solar:alt-arrow-right-bold" className="w-3.5 h-3.5" />
                  </div>
                </button>
              )}

              {/* Lista de Items en Carrito */}
              <div className="flex-1 overflow-y-auto space-y-2.5 pr-1 scrollbar-thin">
                {items.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-center p-6 text-slate-500">
                    <Icon icon="solar:dish-bold" className="w-12 h-12 mb-3 opacity-30 text-slate-400" />
                    <p className="text-sm font-bold text-slate-400">Comanda vacía</p>
                    <p className="text-xs text-slate-600 mt-1">
                      Toca un platillo o bebida para agregarlo a la orden.
                    </p>
                  </div>
                ) : (
                  items.map((item) => {
                    const isItemJustAdded = recentlyAddedId === item.producto.id;
                    return (
                      <div
                        key={item.producto.id}
                        className={`border p-3 rounded-2xl flex flex-col gap-1.5 transition-all duration-200 ${
                          isItemJustAdded
                            ? 'bg-slate-900 border-emerald-400 shadow-md shadow-emerald-500/20 scale-[1.01]'
                            : 'bg-slate-950/70 border-slate-800/90'
                        }`}
                      >
                        <div className="flex justify-between items-start">
                          <div>
                            <p className="font-extrabold text-xs text-white leading-tight">
                              {item.producto.nombre}
                            </p>
                            <p className="text-[10px] text-slate-500 font-bold">
                              ${Number(item.producto.precio).toFixed(2)} c/u
                            </p>
                          </div>
                          <span className="font-black text-xs text-emerald-400 font-display">
                            ${(item.producto.precio * item.cantidad).toFixed(2)}
                          </span>
                        </div>

                        {item.observaciones && (
                          <div className="p-1.5 bg-amber-950/30 border border-amber-900/50 rounded-lg text-[10px] text-amber-300 font-medium flex items-center gap-1.5">
                            <Icon icon="solar:notes-bold" className="w-3 h-3 shrink-0 text-amber-400" />
                            <span className="truncate">{item.observaciones}</span>
                          </div>
                        )}

                        {/* Controles de Cantidad */}
                        <div className="flex items-center justify-between pt-1 border-t border-slate-900">
                          <div className="flex items-center gap-1.5">
                            <button
                              onClick={() => updateCantidad(item.producto.id, item.cantidad - 1)}
                              className="w-7 h-7 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center transition cursor-pointer"
                            >
                              <Icon icon="solar:minus-circle-bold" className="w-4 h-4" />
                            </button>
                            <span className="w-6 text-center font-black text-xs text-white font-display">
                              {item.cantidad}
                            </span>
                            <button
                              onClick={() => updateCantidad(item.producto.id, item.cantidad + 1)}
                              className="w-7 h-7 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center transition cursor-pointer"
                            >
                              <Icon icon="solar:add-circle-bold" className="w-4 h-4" />
                            </button>
                          </div>

                          <div className="flex items-center gap-1">
                            <button
                              onClick={() => handleEditarNota(item.producto, item.producto.id, item.observaciones)}
                              className="text-slate-500 hover:text-amber-400 p-1 transition cursor-pointer"
                              title="Editar nota"
                            >
                              <Icon icon="solar:notes-bold" className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => removeItem(item.producto.id)}
                              className="text-slate-500 hover:text-rose-400 p-1 transition cursor-pointer"
                              title="Eliminar item"
                            >
                              <Icon icon="solar:trash-bin-trash-bold" className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Resumen y Botón de Envío */}
              <div className="pt-4 border-t border-slate-800 space-y-3 mt-auto shrink-0">
                <div className="flex justify-between items-baseline">
                  <span className="text-xs font-extrabold text-slate-400 uppercase tracking-wider">
                    Total a Marchar
                  </span>
                  <span className="text-2xl font-black text-emerald-400 font-display">
                    ${getTotal().toFixed(2)}
                  </span>
                </div>

                {errorEnvio && (
                  <div className="p-2.5 bg-rose-950/60 border border-rose-800 rounded-xl text-rose-300 text-xs font-semibold flex items-center gap-2">
                    <Icon icon="solar:danger-triangle-bold" className="w-4 h-4 shrink-0 text-rose-400" />
                    <span>{errorEnvio}</span>
                  </div>
                )}

                <button
                  onClick={handleEnviarComanda}
                  disabled={items.length === 0 || enviando}
                  className="w-full py-3.5 bg-linear-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 disabled:opacity-40 disabled:pointer-events-none text-white font-extrabold rounded-2xl shadow-lg shadow-emerald-600/30 flex items-center justify-center gap-2 text-sm transition-all duration-200 cursor-pointer"
                >
                  <Icon icon="solar:plain-bold" className="w-4 h-4" />
                  <span>{enviando ? 'Enviando a Cocina/Bar...' : 'Marchar Comanda'}</span>
                </button>
              </div>
            </>
          )}

          {/* VISTA 2: QUÉ PIDIERON PREVIAMENTE EN ESTA MESA */}
          {tabLateral === 'ordenado' && (
            <div className="flex-1 flex flex-col min-h-0">
              {/* Cabecera de lo ya ordenado */}
              <div className="flex items-center justify-between p-3 bg-purple-950/30 border border-purple-500/30 rounded-2xl mb-3 shrink-0">
                <div>
                  <span className="text-[10px] font-black uppercase tracking-wider text-purple-300 block">
                    Comanda en Marcha #{pedidoActivo?.id}
                  </span>
                  <span className="text-lg font-black text-white font-display">
                    ${totalActivo.toFixed(2)}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  {user?.rol === 'administrador' && pedidoActivo && (
                    <button
                      onClick={() => handleCancelarPedido(pedidoActivo.id)}
                      className="py-1.5 px-3 bg-rose-600 hover:bg-rose-500 text-white font-black text-xs rounded-xl shadow-lg shadow-rose-600/30 flex items-center gap-1.5 transition cursor-pointer"
                    >
                      <Icon icon="solar:close-circle-bold" className="w-3.5 h-3.5" />
                      <span>Cancelar Pedido</span>
                    </button>
                  )}
                  <div className="text-right">
                    <span className="text-[10px] font-bold text-slate-400 block">
                      Platillos: {itemsActivos.length}
                    </span>
                    {itemsListosCount > 0 && (
                      <span className="text-[10px] font-black text-purple-300 bg-purple-500/20 px-2 py-0.5 rounded-full border border-purple-500/40">
                        ¡{itemsListosCount} en barra!
                      </span>
                    )}
                    {itemsEnEntregaCount > 0 && (
                      <span className="text-[10px] font-black text-cyan-300 bg-cyan-500/20 px-2 py-0.5 rounded-full border border-cyan-500/40 ml-1">
                        ¡{itemsEnEntregaCount} en camino!
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Lista de platillos ya ordenados */}
              <div className="flex-1 overflow-y-auto space-y-2.5 pr-1 scrollbar-thin">
                {itemsActivos.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-center p-6 text-slate-500">
                    <Icon icon="solar:notes-bold" className="w-12 h-12 mb-3 opacity-30 text-slate-400" />
                    <p className="text-sm font-bold text-slate-400">Sin orden activa</p>
                    <p className="text-xs text-slate-600 mt-1">
                      Aún no se ha marchado ningún platillo para esta mesa.
                    </p>
                  </div>
                ) : (
                  itemsActivos.map((item) => (
                    <div
                      key={item.id}
                      className={`p-3 rounded-2xl border transition-all ${
                        item.estado_item === 'listo'
                          ? 'bg-purple-950/40 border-purple-500/60 shadow-md shadow-purple-950/50 ring-1 ring-purple-500/50'
                          : item.estado_item === 'servido'
                          ? 'bg-slate-950/40 border-slate-800/80 opacity-80'
                          : 'bg-slate-950/80 border-slate-800'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex items-center gap-3">
                            <span className="w-10 h-8 rounded-lg bg-slate-800 text-white font-black text-sm flex items-center justify-center font-display shrink-0">
                              {item.cantidad}x
                            </span>
                            <p className="font-extrabold text-xs text-white truncate">
                              {item.producto_nombre}
                            </p>
                          </div>

                          {item.observaciones && (
                            <p className="text-[10px] text-amber-300 mt-1 truncate font-medium pl-8">
                              Nota: {item.observaciones}
                            </p>
                          )}

                          <div className="flex items-center gap-2 mt-1 pl-8">
                            <span className="text-[10px] text-slate-500 uppercase font-bold flex items-center gap-1">
                              <Icon
                                icon={item.area === 'cocina' ? 'solar:chef-hat-bold' : 'solar:cocktail-bold'}
                                className="w-3 h-3"
                              />
                              {item.area}
                            </span>
                            <span className="text-[10px] text-slate-400 font-bold">
                              ${(item.precio_unitario * item.cantidad).toFixed(2)}
                            </span>
                          </div>
                        </div>

                        {/* Estado y Acción de Entregar */}
                        <div className="shrink-0 flex flex-col items-end gap-1">
                          {item.estado_item === 'listo' ? (
                            <div className="flex flex-col items-end gap-1">
                              <span className="text-[9px] font-black text-purple-300 uppercase bg-purple-950/80 border border-purple-500/50 px-2 py-0.5 rounded-md animate-pulse flex items-center gap-1">
                                <Icon icon="solar:bell-bing-bold" className="w-3 h-3 text-purple-400" />
                                Listo en barra
                              </span>
                              <button
                                onClick={() => pedidoActivo && handleLlevarItem(pedidoActivo.id, item.id, item.producto_nombre)}
                                className="py-1 px-3 bg-linear-to-r from-blue-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500 text-white font-black text-xs rounded-xl shadow-lg shadow-blue-600/30 flex items-center gap-1.5 transition cursor-pointer"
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
                                onClick={() => pedidoActivo && handleEntregarItem(pedidoActivo.id, item.id, item.producto_nombre)}
                                className="py-1 px-3 bg-linear-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-black text-xs rounded-xl shadow-lg shadow-emerald-600/30 flex items-center gap-1.5 transition cursor-pointer animate-pulse"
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
                            <div className="flex flex-col items-end gap-1">
                              <span className="px-2 py-0.5 rounded-lg bg-blue-950/60 text-blue-300 border border-blue-800/60 text-[10px] font-extrabold flex items-center gap-1">
                                <Icon icon="solar:notes-bold" className="w-3 h-3" />
                                Pendiente
                              </span>
                              <button
                                onClick={() => pedidoActivo && handleEliminarItem(pedidoActivo.id, item.id, item.producto_nombre)}
                                className="py-1 px-2.5 bg-rose-950/60 hover:bg-rose-900/80 border border-rose-600/40 text-rose-300 hover:text-white font-bold text-[10px] rounded-xl flex items-center gap-1 transition cursor-pointer shadow-sm"
                                title="Eliminar platillo antes de que comience su preparación"
                              >
                                <Icon icon="solar:trash-bin-trash-bold" className="w-3.5 h-3.5 text-rose-400" />
                                <span>Eliminar</span>
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>

              {/* Botón para volver a agregar platillos */}
              <div className="pt-3 border-t border-slate-800 mt-auto shrink-0">
                <button
                  onClick={() => setTabLateral('nuevo')}
                  className="w-full py-3 bg-slate-800 hover:bg-slate-700 text-white font-black rounded-xl text-xs flex items-center justify-center gap-2 transition cursor-pointer"
                >
                  <Icon icon="solar:add-circle-bold" className="w-4 h-4 text-emerald-400" />
                  <span>+ Agregar más platillos a esta orden</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Modal de Notas Especiales con Iconify */}
      {productoNota && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 animate-fade-in">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-sm w-full p-6 shadow-2xl text-white">
            <div className="flex items-center gap-3 mb-3">
              <div className="w-10 h-10 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400">
                <Icon icon="solar:notes-bold" className="w-5 h-5" />
              </div>
              <div>
                <h4 className="font-extrabold text-sm text-white">{productoNota.nombre}</h4>
                <p className="text-[11px] text-slate-400">Instrucción para cocina o bar</p>
              </div>
            </div>

            {/* Botones de acceso rápido */}
            <div className="grid grid-cols-2 gap-2 mb-3">
              <button
                onClick={() => agregarNotaRapida('Sin cebolla')}
                className="px-3 py-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-xl text-[11px] font-bold text-slate-300 hover:text-white transition cursor-pointer flex items-center gap-1.5"
              >
                <Icon icon="solar:ban-circle-bold" className="w-3.5 h-3.5 text-rose-400" />
                Sin cebolla
              </button>
              <button
                onClick={() => agregarNotaRapida('Sin chile')}
                className="px-3 py-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-xl text-[11px] font-bold text-slate-300 hover:text-white transition cursor-pointer flex items-center gap-1.5"
              >
                <Icon icon="solar:ban-circle-bold" className="w-3.5 h-3.5 text-rose-400" />
                Sin chile
              </button>
              <button
                onClick={() => agregarNotaRapida('Poco picante')}
                className="px-3 py-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-xl text-[11px] font-bold text-slate-300 hover:text-white transition cursor-pointer flex items-center gap-1.5"
              >
                <Icon icon="solar:fire-bold" className="w-3.5 h-3.5 text-amber-400" />
                Poco picante
              </button>
              <button
                onClick={() => agregarNotaRapida('Muy picante')}
                className="px-3 py-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-xl text-[11px] font-bold text-slate-300 hover:text-white transition cursor-pointer flex items-center gap-1.5"
              >
                <Icon icon="solar:fire-bold" className="w-3.5 h-3.5 text-red-400" />
                Muy picante
              </button>
              <button
                onClick={() => agregarNotaRapida('Salsa aparte')}
                className="px-3 py-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-xl text-[11px] font-bold text-slate-300 hover:text-white transition cursor-pointer flex items-center gap-1.5"
              >
                <Icon icon="solar:cup-bold" className="w-3.5 h-3.5 text-cyan-400" />
                Salsa aparte
              </button>
              <button
                onClick={() => agregarNotaRapida('Término medio')}
                className="px-3 py-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-xl text-[11px] font-bold text-slate-300 hover:text-white transition cursor-pointer flex items-center gap-1.5"
              >
                <Icon icon="solar:timer-bold" className="w-3.5 h-3.5 text-emerald-400" />
                Término medio
              </button>
              <button
                onClick={() => agregarNotaRapida('Bien cocido')}
                className="px-3 py-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-xl text-[11px] font-bold text-slate-300 hover:text-white transition cursor-pointer flex items-center gap-1.5"
              >
                <Icon icon="solar:check-circle-bold" className="w-3.5 h-3.5 text-emerald-400" />
                Bien cocido
              </button>
              <button
                onClick={() => agregarNotaRapida('Poco hielo')}
                className="px-3 py-2 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-xl text-[11px] font-bold text-slate-300 hover:text-white transition cursor-pointer flex items-center gap-1.5"
              >
                <Icon icon="solar:cup-hot-bold" className="w-3.5 h-3.5 text-blue-400" />
                Poco hielo
              </button>
            </div>

            <textarea
              value={notaTexto}
              onChange={(e) => setNotaTexto(e.target.value)}
              placeholder="Ej: Cambiar guarnición por papas, sin limón, extra salsa..."
              className="w-full h-24 p-3 bg-slate-950 border border-slate-800 rounded-xl text-xs placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-500 resize-none font-medium mb-4"
              autoFocus
            />

            <div className="flex gap-2">
              <button
                onClick={() => {
                  setProductoNota(null);
                  setNotaTexto('');
                  setEditandoItem(null);
                }}
                className="flex-1 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs transition cursor-pointer"
              >
                Cancelar
              </button>
              <button
                onClick={handleAgregarConNota}
                className="flex-1 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-extrabold text-xs transition shadow-lg shadow-amber-600/20 cursor-pointer"
              >
                {editandoItem !== null ? 'Actualizar Nota' : 'Agregar a Comanda'}
              </button>
            </div>
          </div>
        </div>
      )}

      <Footer />
    </div>
  );
}
