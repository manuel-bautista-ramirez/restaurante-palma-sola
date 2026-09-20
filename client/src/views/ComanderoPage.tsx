'use client';

import { useEffect, useState, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Navbar from '@/components/layout/Navbar';
import { api, type Producto, type Pedido } from '@/services/api';
import { socketService } from '@/services/socket';
import { useCartStore, type CartItem } from '@/stores/cartStore';
import { useToastStore } from '@/stores/toastStore';
import { Icon } from '@iconify/react';
import ObservacionesTags, { parsearObservaciones } from '@/components/ui/ObservacionesTags';

const CATEGORIA_INFO: Record<string, { label: string; icon: string }> = {
  todos: { label: 'Todo el Menú', icon: 'solar:layers-minimalistic-bold' },
  '1': { label: 'Entradas', icon: 'solar:leaf-bold' },
  '2': { label: 'Platos Fuertes', icon: 'solar:fire-bold' },
  '3': { label: 'Mariscos & Pescados', icon: 'solar:fish-bold' },
  '4': { label: 'Bebidas & Aguas', icon: 'solar:cup-hot-bold' },
  '5': { label: 'Coctelería & Bar', icon: 'solar:cocktail-bold' },
  '6': { label: 'Postres', icon: 'solar:cupcake-bold' },
};

const PRESETS_QUITAR_COMIDA = [
  'cebolla',
  'jitomate',
  'cilantro',
  'picante',
  'salsa',
  'aguacate',
  'mayonesa',
  'queso',
  'sal',
  'crema',
];

const PRESETS_EXTRA_COMIDA = [
  'extra queso',
  'extra aguacate',
  'extra tocino',
  'extra salsa',
  'doble porción',
  'salsa aparte',
  'término medio',
  'bien cocido',
  'extra limón',
];

const PRESETS_QUITAR_BEBIDA = [
  'hielo',
  'azúcar',
  'jarabe',
  'limón',
  'sal escarchada',
  'alcohol',
];

const PRESETS_EXTRA_BEBIDA = [
  'extra hielo',
  'bien frío',
  'extra limón',
  'escarchado chamoy',
  'escarchado sal',
  'refresco light',
  'agua mineral',
];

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

  // Modal de personalización de ingredientes (quitar/extras/notas)
  const [personalizacionModal, setPersonalizacionModal] = useState<{
    producto: Producto;
    cartItemId?: string;
  } | null>(null);
  const [ingredientesQuitar, setIngredientesQuitar] = useState<string[]>([]);
  const [ingredientesExtra, setIngredientesExtra] = useState<string[]>([]);
  const [customQuitar, setCustomQuitar] = useState('');
  const [customExtra, setCustomExtra] = useState('');
  const [notaLibre, setNotaLibre] = useState('');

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
    }
  }, [mesaId]);

  useEffect(() => {
    if (mesaId) {
      setMesaId(Number(mesaId));
    }
    const fetchProductos = async () => {
      try {
        const data = await api.getProductos();
        setProductos(data);
      } catch (err) {
        console.error('Error al cargar menú:', err);
      } finally {
        setLoading(false);
      }
    };
    fetchProductos();
    cargarPedidoActivo();

    const handleUpdate = () => {
      cargarPedidoActivo();
    };

    const handlePago = (data: { mesaId: number }) => {
      if (data?.mesaId === Number(mesaId)) {
        setPedidoActivo(null);
      }
    };

    socketService.on('item_estado_actualizado', handleUpdate);
    socketService.on('comanda_creada', handleUpdate);
    socketService.on('estado_mesa_actualizado', handleUpdate);
    socketService.on('pago_procesado', handlePago);

    return () => {
      socketService.off('item_estado_actualizado', handleUpdate);
      socketService.off('comanda_creada', handleUpdate);
      socketService.off('estado_mesa_actualizado', handleUpdate);
      socketService.off('pago_procesado', handlePago);
    };
  }, [mesaId, setMesaId, cargarPedidoActivo]);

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

  const abrirModalPersonalizacion = (producto: Producto) => {
    setPersonalizacionModal({ producto });
    setIngredientesQuitar([]);
    setIngredientesExtra([]);
    setCustomQuitar('');
    setCustomExtra('');
    setNotaLibre('');
  };

  const abrirModalEditarCartItem = (cartItem: CartItem) => {
    const parsed = parsearObservaciones(cartItem.observaciones);
    setPersonalizacionModal({
      producto: cartItem.producto,
      cartItemId: cartItem.id,
    });
    setIngredientesQuitar(parsed ? [...parsed.sinItems] : []);
    setIngredientesExtra(parsed ? [...parsed.extraItems] : []);
    setCustomQuitar('');
    setCustomExtra('');
    setNotaLibre(parsed?.notasExtra || '');
  };

  const toggleQuitar = (ingrediente: string) => {
    const normalizado = ingrediente.trim().toLowerCase();
    setIngredientesQuitar((prev) =>
      prev.includes(normalizado)
        ? prev.filter((i) => i !== normalizado)
        : [...prev, normalizado]
    );
  };

  const toggleExtra = (extra: string) => {
    const normalizado = extra.trim().toLowerCase();
    setIngredientesExtra((prev) =>
      prev.includes(normalizado)
        ? prev.filter((i) => i !== normalizado)
        : [...prev, normalizado]
    );
  };

  const handleAgregarCustomQuitar = () => {
    if (!customQuitar.trim()) return;
    const item = customQuitar.trim().toLowerCase();
    if (!ingredientesQuitar.includes(item)) {
      setIngredientesQuitar((prev) => [...prev, item]);
    }
    setCustomQuitar('');
  };

  const handleAgregarCustomExtra = () => {
    if (!customExtra.trim()) return;
    const item = customExtra.trim().toLowerCase();
    if (!ingredientesExtra.includes(item)) {
      setIngredientesExtra((prev) => [...prev, item]);
    }
    setCustomExtra('');
  };

  const construirObservaciones = () => {
    const partes: string[] = [];
    if (ingredientesQuitar.length > 0) {
      partes.push(`[SIN: ${ingredientesQuitar.join(', ')}]`);
    }
    if (ingredientesExtra.length > 0) {
      partes.push(`[EXTRA: ${ingredientesExtra.join(', ')}]`);
    }
    if (notaLibre.trim()) {
      partes.push(notaLibre.trim());
    }
    return partes.join(' ');
  };

  const handleGuardarPersonalizacion = () => {
    if (!personalizacionModal) return;

    const { producto, cartItemId } = personalizacionModal;
    const observacionesFinales = construirObservaciones();

    if (cartItemId) {
      updateObservaciones(cartItemId, observacionesFinales);
      addToast({
        title: `Actualizado: ${producto.nombre}`,
        description: 'Personalización de ingredientes guardada',
        type: 'info',
        duration: 3000,
      });
    } else {
      addItem(producto, observacionesFinales || undefined);
      setRecentlyAddedId(producto.id);
      setBumpCart(true);

      if (tabLateral === 'ordenado') {
        setTabLateral('nuevo');
      }

      addToast({
        title: `Agregado: ${producto.nombre}`,
        description: observacionesFinales ? 'Con ingredientes personalizados' : 'Agregado a la comanda',
        type: 'info',
        duration: 3000,
      });

      setTimeout(() => setRecentlyAddedId(null), 700);
      setTimeout(() => setBumpCart(false), 350);
    }

    setPersonalizacionModal(null);
  };

  const handleServirItem = async (pedidoId: number, itemId: number, nombreProducto?: string) => {
    try {
      await api.updateItemEstado(pedidoId, itemId, 'servido');
      addToast({
        title: `¡Platillo Servido! 🍽️`,
        description: `${nombreProducto || 'Platillo'} entregado a los comensales`,
        type: 'success',
        duration: 3500,
      });
      await cargarPedidoActivo();
    } catch (err: any) {
      alert(err.message || 'Error al marcar como servido');
    }
  };

  const itemsActivos = pedidoActivo?.items || [];
  const itemsListosCount = itemsActivos.filter((i) => i.estado_item === 'listo').length;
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
      router.push('/mesas');
    } catch (err: any) {
      setErrorEnvio(err.message || 'Error al enviar comanda.');
    } finally {
      setEnviando(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      <Navbar />

      <div className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 flex flex-col lg:flex-row gap-6">
        {/* Catálogo de Productos */}
        <div className="flex-1 flex flex-col min-w-0">
          {/* Cabecera con botón de retorno y Mesa activa */}
          <div className="flex items-center justify-between gap-4 mb-4">
            <button
              onClick={() => router.push('/mesas')}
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
                    {itemsActivos.length} {itemsActivos.length === 1 ? 'platillo marchado' : 'platillos marchados'}
                  </span>
                  <span className="text-xs font-mono font-bold text-emerald-400 bg-slate-950/60 px-1.5 py-0.5 rounded-lg border border-slate-800">
                    ${totalActivo.toFixed(2)}
                  </span>
                  {itemsListosCount > 0 && (
                    <span className="text-[10px] bg-purple-500 text-white font-black px-1.5 py-0.2 rounded-full animate-pulse">
                      ¡{itemsListosCount} listo!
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
                      ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-lg shadow-emerald-600/30'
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

                    <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between mt-2">
                      <span className="text-base font-black text-emerald-400 font-display">
                        ${Number(prod.precio).toFixed(2)}
                      </span>

                      <div className="flex items-center gap-1">
                        {/* Botón Personalizar Ingredientes / Extras */}
                        <button
                          onClick={() => abrirModalPersonalizacion(prod)}
                          className="p-2 rounded-xl bg-slate-800 text-slate-400 hover:text-amber-400 hover:bg-slate-700 transition cursor-pointer"
                          title="Personalizar ingredientes (quitar/extras/notas)"
                        >
                          <Icon icon="solar:tuning-square-2-bold" className="w-4 h-4" />
                        </button>

                        {/* Botón Pedir con Feedback Táctil */}
                        <button
                          onClick={() => handlePedir(prod)}
                          className={`px-3 py-1.5 rounded-xl font-extrabold text-xs flex items-center gap-1.5 transition-all duration-200 cursor-pointer shadow-md ${
                            isJustAdded
                              ? 'bg-emerald-400 text-slate-950 scale-105 shadow-emerald-400/40 font-black'
                              : cantidadEnOrden > 0
                              ? 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-emerald-600/20'
                              : 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-emerald-600/20'
                          }`}
                        >
                          <Icon
                            icon={isJustAdded ? 'solar:check-circle-bold' : 'solar:add-circle-bold'}
                            className={`w-4 h-4 ${isJustAdded ? 'text-slate-950 animate-bump' : ''}`}
                          />
                          <span>
                            {isJustAdded ? '¡Agregado!' : cantidadEnOrden > 0 ? `Pedir (+${cantidadEnOrden})` : 'Pedir'}
                          </span>
                        </button>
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
              <span>Ya Ordenado</span>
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
                        {itemsActivos.length} platillos ordenados (${totalActivo.toFixed(2)})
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
                        key={item.id}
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
                          <div className="pt-1">
                            <ObservacionesTags observaciones={item.observaciones} size="xs" />
                          </div>
                        )}

                        {/* Controles de Cantidad y Edición de Ingredientes */}
                        <div className="flex items-center justify-between pt-1.5 border-t border-slate-900">
                          <div className="flex items-center gap-1.5">
                            <button
                              onClick={() => updateCantidad(item.id, item.cantidad - 1)}
                              className="w-7 h-7 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center transition cursor-pointer"
                            >
                              <Icon icon="solar:minus-circle-bold" className="w-4 h-4" />
                            </button>
                            <span className="w-6 text-center font-black text-xs text-white font-display">
                              {item.cantidad}
                            </span>
                            <button
                              onClick={() => updateCantidad(item.id, item.cantidad + 1)}
                              className="w-7 h-7 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 flex items-center justify-center transition cursor-pointer"
                            >
                              <Icon icon="solar:add-circle-bold" className="w-4 h-4" />
                            </button>
                          </div>

                          <div className="flex items-center gap-1">
                            <button
                              onClick={() => abrirModalEditarCartItem(item)}
                              className="p-1.5 text-slate-400 hover:text-amber-300 hover:bg-slate-800 rounded-lg transition cursor-pointer"
                              title="Editar ingredientes / extras"
                            >
                              <Icon icon="solar:pen-new-square-bold" className="w-4 h-4" />
                            </button>

                            <button
                              onClick={() => removeItem(item.id)}
                              className="p-1.5 text-slate-500 hover:text-rose-400 hover:bg-slate-800 rounded-lg transition cursor-pointer"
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
                  className="w-full py-3.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 disabled:opacity-40 disabled:pointer-events-none text-white font-extrabold rounded-2xl shadow-lg shadow-emerald-600/30 flex items-center justify-center gap-2 text-sm transition-all duration-200 cursor-pointer"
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
                <div className="text-right">
                  <span className="text-[10px] font-bold text-slate-400 block">
                    {itemsActivos.length} {itemsActivos.length === 1 ? 'platillo' : 'platillos'}
                  </span>
                  {itemsListosCount > 0 && (
                    <span className="text-[10px] font-black text-purple-300 bg-purple-500/20 px-2 py-0.5 rounded-full border border-purple-500/40">
                      ¡{itemsListosCount} listo para servir!
                    </span>
                  )}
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
                          <div className="flex items-center gap-2">
                            <span className="w-6 h-6 rounded-lg bg-slate-800 text-white font-black text-xs flex items-center justify-center font-display shrink-0">
                              {item.cantidad}x
                            </span>
                            <p className="font-extrabold text-xs text-white truncate">
                              {item.producto_nombre}
                            </p>
                          </div>

                          {item.observaciones && (
                            <div className="mt-1 pl-8">
                              <ObservacionesTags observaciones={item.observaciones} size="xs" />
                            </div>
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

                        {/* Estado y Acción de Servir */}
                        <div className="shrink-0 flex flex-col items-end gap-1">
                          {item.estado_item === 'listo' ? (
                            <button
                              onClick={() => pedidoActivo && handleServirItem(pedidoActivo.id, item.id, item.producto_nombre)}
                              className="px-3 py-1.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-extrabold text-[11px] rounded-xl shadow-md shadow-emerald-600/30 flex items-center gap-1 transition cursor-pointer shrink-0"
                            >
                              <Icon icon="solar:check-circle-bold" className="w-3.5 h-3.5" />
                              <span>Servir</span>
                            </button>
                          ) : item.estado_item === 'servido' ? (
                            <span className="px-2 py-0.5 rounded-lg bg-purple-950/60 text-purple-300 border border-purple-800/60 text-[10px] font-extrabold flex items-center gap-1">
                              <Icon icon="solar:dish-bold" className="w-3 h-3" />
                              Servido
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-lg bg-amber-950/60 text-amber-300 border border-amber-800/60 text-[10px] font-extrabold flex items-center gap-1">
                              <Icon icon="solar:fire-bold" className="w-3 h-3" />
                              En Cocina/Bar
                            </span>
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

      {/* Modal de Personalización de Ingredientes y Extras */}
      {personalizacionModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-fade-in">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-lg w-full p-6 shadow-2xl text-white max-h-[90vh] flex flex-col">
            {/* Cabecera del modal */}
            <div className="flex justify-between items-start pb-3 border-b border-slate-800 mb-4">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-400 flex items-center justify-center shrink-0">
                  <Icon icon="solar:tuning-square-2-bold" className="w-6 h-6" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h4 className="font-extrabold text-base text-white">
                      {personalizacionModal.producto.nombre}
                    </h4>
                    <span className="text-xs font-mono font-bold text-emerald-400">
                      ${Number(personalizacionModal.producto.precio).toFixed(2)}
                    </span>
                  </div>
                  <p className="text-xs text-slate-400">
                    {personalizacionModal.cartItemId
                      ? 'Editar ingredientes de este ítem en el pedido'
                      : 'Personalizar ingredientes (quitar o agregar extras)'}
                  </p>
                </div>
              </div>

              <button
                onClick={() => setPersonalizacionModal(null)}
                className="w-8 h-8 rounded-xl bg-slate-800 text-slate-400 hover:text-white flex items-center justify-center transition cursor-pointer"
              >
                <Icon icon="solar:close-circle-bold" className="w-5 h-5" />
              </button>
            </div>

            {/* Contenido con scroll */}
            <div className="flex-1 overflow-y-auto space-y-4 pr-1 scrollbar-thin">
              {/* Sección 1: Quitar Ingredientes (Sin...) */}
              <div className="bg-slate-950/70 border border-slate-800/80 rounded-2xl p-4">
                <div className="flex items-center justify-between mb-2.5">
                  <span className="text-xs font-black uppercase tracking-wider text-rose-400 flex items-center gap-1.5">
                    <Icon icon="solar:forbidden-circle-bold" className="w-4 h-4 text-rose-400" />
                    Quitar Ingredientes (Sin...)
                  </span>
                  <span className="text-[10px] text-slate-500">Toca para marcar</span>
                </div>

                <div className="flex flex-wrap gap-1.5 mb-3">
                  {(personalizacionModal.producto.area === 'bar' ? PRESETS_QUITAR_BEBIDA : PRESETS_QUITAR_COMIDA).map((ing) => {
                    const seleccionado = ingredientesQuitar.includes(ing.toLowerCase());
                    return (
                      <button
                        key={ing}
                        type="button"
                        onClick={() => toggleQuitar(ing)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer border ${
                          seleccionado
                            ? 'bg-rose-600 text-white border-rose-500 shadow-md shadow-rose-600/30'
                            : 'bg-slate-900 hover:bg-slate-800 text-slate-300 border-slate-800'
                        }`}
                      >
                        <Icon icon={seleccionado ? 'solar:close-circle-bold' : 'solar:forbidden-circle-bold'} className="w-3.5 h-3.5" />
                        <span>Sin {ing}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Input para agregar otro ingrediente a quitar */}
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Otro ingrediente a quitar..."
                    value={customQuitar}
                    onChange={(e) => setCustomQuitar(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAgregarCustomQuitar();
                      }
                    }}
                    className="flex-1 px-3 py-1.5 bg-slate-900 border border-slate-800 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-rose-500"
                  />
                  <button
                    type="button"
                    onClick={handleAgregarCustomQuitar}
                    className="px-3 py-1.5 bg-slate-800 hover:bg-rose-950/70 text-rose-400 border border-slate-700 rounded-xl text-xs font-bold transition cursor-pointer flex items-center gap-1"
                  >
                    <Icon icon="solar:add-circle-bold" className="w-3.5 h-3.5" />
                    <span>Quitar</span>
                  </button>
                </div>
              </div>

              {/* Sección 2: Agregar Extras (Extra...) */}
              <div className="bg-slate-950/70 border border-slate-800/80 rounded-2xl p-4">
                <div className="flex items-center justify-between mb-2.5">
                  <span className="text-xs font-black uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
                    <Icon icon="solar:add-circle-bold" className="w-4 h-4 text-emerald-400" />
                    Agregar Extras (Con / Extra...)
                  </span>
                  <span className="text-[10px] text-slate-500">Toca para marcar</span>
                </div>

                <div className="flex flex-wrap gap-1.5 mb-3">
                  {(personalizacionModal.producto.area === 'bar' ? PRESETS_EXTRA_BEBIDA : PRESETS_EXTRA_COMIDA).map((ext) => {
                    const seleccionado = ingredientesExtra.includes(ext.toLowerCase());
                    return (
                      <button
                        key={ext}
                        type="button"
                        onClick={() => toggleExtra(ext)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 cursor-pointer border ${
                          seleccionado
                            ? 'bg-emerald-600 text-white border-emerald-500 shadow-md shadow-emerald-600/30'
                            : 'bg-slate-900 hover:bg-slate-800 text-slate-300 border-slate-800'
                        }`}
                      >
                        <Icon icon={seleccionado ? 'solar:check-circle-bold' : 'solar:add-circle-bold'} className="w-3.5 h-3.5" />
                        <span className="capitalize">{ext}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Input para agregar otro extra */}
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Otro extra personalizado..."
                    value={customExtra}
                    onChange={(e) => setCustomExtra(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAgregarCustomExtra();
                      }
                    }}
                    className="flex-1 px-3 py-1.5 bg-slate-900 border border-slate-800 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                  />
                  <button
                    type="button"
                    onClick={handleAgregarCustomExtra}
                    className="px-3 py-1.5 bg-slate-800 hover:bg-emerald-950/70 text-emerald-400 border border-slate-700 rounded-xl text-xs font-bold transition cursor-pointer flex items-center gap-1"
                  >
                    <Icon icon="solar:add-circle-bold" className="w-3.5 h-3.5" />
                    <span>Extra</span>
                  </button>
                </div>
              </div>

              {/* Sección 3: Nota / Instrucción Especial */}
              <div className="bg-slate-950/70 border border-slate-800/80 rounded-2xl p-4">
                <span className="text-xs font-black uppercase tracking-wider text-amber-400 flex items-center gap-1.5 mb-2">
                  <Icon icon="solar:notes-bold" className="w-4 h-4 text-amber-400" />
                  Instrucción Especial o Alergias (Opcional)
                </span>
                <textarea
                  value={notaLibre}
                  onChange={(e) => setNotaLibre(e.target.value)}
                  placeholder="Ej: salsa aparte, término medio, cliente alérgico a nuez..."
                  rows={2}
                  className="w-full p-3 bg-slate-900 border border-slate-800 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-amber-500 resize-none font-medium"
                />
              </div>

              {/* Previsualización en Vivo */}
              {(ingredientesQuitar.length > 0 || ingredientesExtra.length > 0 || notaLibre.trim()) && (
                <div className="p-3 bg-slate-950/90 border border-slate-800 rounded-2xl space-y-1.5">
                  <span className="text-[10px] font-black uppercase text-slate-400 tracking-wider flex items-center gap-1">
                    <Icon icon="solar:eye-bold" className="w-3.5 h-3.5 text-emerald-400" />
                    Vista previa para Cocina / Bar:
                  </span>
                  <ObservacionesTags
                    observaciones={construirObservaciones()}
                    size="sm"
                  />
                </div>
              )}
            </div>

            {/* Acciones */}
            <div className="flex gap-2 pt-4 border-t border-slate-800 mt-4">
              <button
                type="button"
                onClick={() => setPersonalizacionModal(null)}
                className="flex-1 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs transition cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleGuardarPersonalizacion}
                className="flex-1 py-3 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-extrabold text-xs transition shadow-lg shadow-emerald-600/30 cursor-pointer flex items-center justify-center gap-2"
              >
                <Icon icon="solar:check-circle-bold" className="w-4 h-4" />
                <span>{personalizacionModal.cartItemId ? 'Guardar Cambios' : 'Agregar a Comanda'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
