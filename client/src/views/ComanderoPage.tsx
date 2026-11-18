'use client';

import { useEffect, useState, useCallback, useMemo, useRef } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Navbar from '@/components/layout/Navbar';
import { api, type ModificadoresProducto, type Producto, type Pedido, type Categoria, type Mesa } from '@/services/api';
import { socketService } from '@/services/socket';
import { useAuthStore } from '@/stores/authStore';
import { type MesaAtendida,  useTableStore } from '@/stores/tableStore';
import { useCartStore } from '@/stores/cartStore';
import { useToastStore } from '@/stores/toastStore';
import Icon from '@/components/ui/Icon';
import ObservacionesTags from '@/components/ui/ObservacionesTags';
import { ITEM_STATES, MESA_STATES, PEDIDO_STATES, PRODUCT_AREAS, SOCKET_EVENTS, USER_ROLES, CUENTA_STATES, type ProductArea } from '@/constants/domain';
import { confirmDialog } from '@/stores/confirmStore';

export const getCategoriaIcon = (nombre: string): string => {
  if (!nombre) return 'solar:tag-bold';
  const n = nombre
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();

  // Entradas y Botanas
  if (
    n.includes('entrada') ||
    n.includes('botana') ||
    n.includes('snack') ||
    n.includes('aperitivo') ||
    n.includes('tapa') ||
    n.includes('nacho') ||
    n.includes('guacamole') ||
    n.includes('totopo') ||
    n.includes('alita') ||
    n.includes('dedo')
  ) {
    return 'solar:leaf-bold';
  }

  // Platos Fuertes, Carnes y Especialidades
  if (
    n.includes('fuerte') ||
    n.includes('platillo') ||
    n.includes('especial') ||
    n.includes('comida') ||
    n.includes('carne') ||
    n.includes('corte') ||
    n.includes('pollo') ||
    n.includes('res') ||
    n.includes('hamburguesa') ||
    n.includes('burger') ||
    n.includes('parrilla') ||
    n.includes('asado') ||
    n.includes('rib') ||
    n.includes('costilla')
  ) {
    return 'solar:fire-bold';
  }

  // Mariscos, Pescados y Ceviches
  if (
    n.includes('marisco') ||
    n.includes('pescado') ||
    n.includes('camar') ||
    n.includes('ceviche') ||
    n.includes('aguachile') ||
    n.includes('pulpo') ||
    n.includes('atun') ||
    n.includes('salmon') ||
    n.includes('ostion') ||
    n.includes('filete') ||
    n.includes('mojarra') ||
    n.includes('mar')
  ) {
    return 'solar:fish-bold';
  }

  // Coctelería, Licores, Tragos y Bar
  if (
    n.includes('coctel') ||
    n.includes('cocktail') ||
    n.includes('trago') ||
    n.includes('licor') ||
    n.includes('cerveza') ||
    n.includes('vino') ||
    n.includes('tequila') ||
    n.includes('mezcal') ||
    n.includes('ron') ||
    n.includes('vodka') ||
    n.includes('gin') ||
    n.includes('whisky') ||
    n.includes('shot') ||
    n.includes('bar') ||
    n.includes('michelada') ||
    n.includes('caguama')
  ) {
    return 'solar:wineglass-triangle-bold';
  }

  // Bebidas, Refrescos, Jugos y Cafetería
  if (
    n.includes('bebida') ||
    n.includes('agua') ||
    n.includes('refresco') ||
    n.includes('jugo') ||
    n.includes('cafe') ||
    n.includes('te') ||
    n.includes('soda') ||
    n.includes('limonada') ||
    n.includes('naranjada') ||
    n.includes('smoothie') ||
    n.includes('malteada') ||
    n.includes('infusion')
  ) {
    return 'solar:cup-hot-bold';
  }

  // Postres y Dulces
  if (
    n.includes('postre') ||
    n.includes('dulce') ||
    n.includes('nieve') ||
    n.includes('helado') ||
    n.includes('pastel') ||
    n.includes('flan') ||
    n.includes('pay') ||
    n.includes('crepa') ||
    n.includes('churro') ||
    n.includes('brownie') ||
    n.includes('galleta')
  ) {
    return 'solar:cupcake-bold';
  }

  // Tacos, Antojitos Mexicanos
  if (
    n.includes('taco') ||
    n.includes('antojito') ||
    n.includes('quesadilla') ||
    n.includes('tostada') ||
    n.includes('gringa') ||
    n.includes('burrito') ||
    n.includes('volcan') ||
    n.includes('sope') ||
    n.includes('enchilada') ||
    n.includes('chilaquil')
  ) {
    return 'solar:chef-hat-bold';
  }

  // Ensaladas y Saludables
  if (
    n.includes('ensalada') ||
    n.includes('vegetariano') ||
    n.includes('vegano') ||
    n.includes('fit') ||
    n.includes('saludable') ||
    n.includes('verde')
  ) {
    return 'solar:leaf-bold';
  }

  // Sopas, Caldos y Cremas
  if (
    n.includes('sopa') ||
    n.includes('caldo') ||
    n.includes('crema') ||
    n.includes('consome') ||
    n.includes('pozole') ||
    n.includes('birria') ||
    n.includes('ramen')
  ) {
    return 'solar:soup-bold';
  }

  // Pastas y Pizzas
  if (
    n.includes('pasta') ||
    n.includes('pizza') ||
    n.includes('lasagna') ||
    n.includes('espagueti') ||
    n.includes('italiano')
  ) {
    return 'solar:pizza-bold';
  }

  // Desayunos
  if (
    n.includes('desayuno') ||
    n.includes('huevo') ||
    n.includes('omelet') ||
    n.includes('waffle') ||
    n.includes('hotcake')
  ) {
    return 'solar:sun-2-bold';
  }

  return 'solar:tag-bold';
};

const getCategoryIconColor = (nombre: string, isSelected: boolean): string => {
  if (isSelected) return 'text-white';
  const n = (nombre || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  if (n.includes('entrada') || n.includes('botana') || n.includes('snack')) return 'text-emerald-400';
  if (n.includes('fuerte') || n.includes('carne') || n.includes('corte') || n.includes('hamburguesa')) return 'text-amber-400';
  if (n.includes('marisco') || n.includes('pescado') || n.includes('ceviche') || n.includes('aguachile')) return 'text-cyan-400';
  if (n.includes('coctel') || n.includes('licor') || n.includes('bar') || n.includes('cerveza')) return 'text-purple-400';
  if (n.includes('bebida') || n.includes('refresco') || n.includes('agua') || n.includes('cafe')) return 'text-teal-400';
  if (n.includes('postre') || n.includes('dulce') || n.includes('helado') || n.includes('pastel')) return 'text-pink-400';
  if (n.includes('taco') || n.includes('antojito')) return 'text-orange-400';
  return 'text-emerald-400';
};

export default function ComanderoPage() {
  const params = useParams();
  const mesaId = params?.mesaId as string;
  const router = useRouter();

  const [productos, setProductos] = useState<Producto[]>([]);
  const [categorias, setCategorias] = useState<Categoria[]>([]);
  const [categoriaActiva, setCategoriaActiva] = useState<string>('todos');
  const [busqueda, setBusqueda] = useState<string>('');
  const [filtroArea, setFiltroArea] = useState<'todas' | ProductArea>('todas');
  const [loading, setLoading] = useState(true);
  const [enviando, setEnviando] = useState(false);
  const [errorEnvio, setErrorEnvio] = useState<string | null>(null);

  // Scroll horizontal de píldoras de categorías
  const categoryScrollRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const checkCategoryScroll = useCallback(() => {
    if (categoryScrollRef.current) {
      const { scrollLeft, scrollWidth, clientWidth } = categoryScrollRef.current;
      setCanScrollLeft(scrollLeft > 10);
      setCanScrollRight(scrollLeft < scrollWidth - clientWidth - 10);
    }
  }, []);

  const scrollCategories = (direction: 'left' | 'right') => {
    if (categoryScrollRef.current) {
      const scrollAmount = 260;
      categoryScrollRef.current.scrollBy({
        left: direction === 'left' ? -scrollAmount : scrollAmount,
        behavior: 'smooth',
      });
      setTimeout(checkCategoryScroll, 300);
    }
  };

  // Pedido activo previo de la mesa y pestaña lateral ('nuevo' vs 'ordenado')
  const [pedidoActivo, setPedidoActivo] = useState<Pedido | null>(null);
  const [mesaActual, setMesaActual] = useState<Mesa | null>(null);
  const [tabLateral, setTabLateral] = useState<'nuevo' | 'ordenado'>('nuevo');

  // Estados visuales táctiles para feedback inmediato al mesero
  const [recentlyAddedId, setRecentlyAddedId] = useState<number | null>(null);
  const [bumpCart, setBumpCart] = useState(false);

  // Modal de notas/observaciones y personalización
  const [productoNota, setProductoNota] = useState<Producto | null>(null);
  const [notaTexto, setNotaTexto] = useState('');
  const [editandoItem, setEditandoItem] = useState<number | null>(null);
  const [cambioDe, setCambioDe] = useState('');
  const [cambioA, setCambioA] = useState('');
  const [cambioIngDe, setCambioIngDe] = useState('');
  const [cambioIngA, setCambioIngA] = useState('');
  const [mostrarPanelMobile, setMostrarPanelMobile] = useState(false);

  // Usuario actual y estado de mesas atendidas
  const { user } = useAuthStore();
  const { mesasAtendidas, setMesasAtendidas, setMesasEnCaptura } = useTableStore();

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

      // Verificar si la mesa está fuera de servicio o reservada (solo para meseros)
      if (mesaActual && user?.rol !== USER_ROLES.ADMIN) {
        if (mesaActual.estado === MESA_STATES.OUT_OF_SERVICE) {
          addToast({
            title: `Mesa #${mesaActual.numero} Fuera de Servicio`,
            description: 'Esta mesa no está disponible para atender comandas. Contacte al administrador.',
            type: 'warning',
            duration: 3500,
          });
          router.push('/mesas');
          return;
        }
        if (mesaActual.estado === MESA_STATES.RESERVED) {
          addToast({
            title: `Mesa #${mesaActual.numero} Reservada`,
            description: 'Esta mesa está reservada. Espere a que el administrador libere la reserva.',
            type: 'warning',
            duration: 3500,
          });
          router.push('/mesas');
          return;
        }
      }

      setMesaActual(mesaActual || null);

      if (mesaActual && mesaActual.estado === MESA_STATES.AVAILABLE) {
        setPedidoActivo(null);
        return;
      }

      const data = await api.getPedidos(undefined, undefined, Number(mesaId));
      const activo = data.find((p) => p.mesa_id === Number(mesaId) && p.estado !== PEDIDO_STATES.CANCELLED && p.cuenta_estado !== CUENTA_STATES.PAID);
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
  }, [mesaId, addToast, user, router]);

  useEffect(() => {
    if (!mesaId) return;

    let cancelado = false;
    let capturaAdquirida = false;
    const numMesa = Number(mesaId);

    const handleUpdate = (data?: { estado?: string }) => {
      if (!data || data.estado === ITEM_STATES.READY || data.estado === ITEM_STATES.DELIVERED) {
        cargarPedidoActivo();
      }
    };

    const handlePago = (data: { mesaId: number }) => {
      if (data?.mesaId === numMesa) setPedidoActivo(null);
    };

    const handleMesasAtendidas = (list: MesaAtendida[]) => {
      if (Array.isArray(list)) setMesasAtendidas(list);
    };

    const handleMesasEnCaptura = (list: MesaAtendida[]) => {
      if (Array.isArray(list)) setMesasEnCaptura(list);
    };

    const handleProductoActualizado = async () => {
      try {
        const [prodsData, catsData] = await Promise.all([
          api.getProductos(),
          api.getCategorias(),
        ]);
        setProductos(prodsData);
        setCategorias(catsData);
      } catch (err) {
        console.error('Error al recargar productos y categorías:', err);
      }
    };

    socketService.on(SOCKET_EVENTS.ITEM_ESTADO_ACTUALIZADO, handleUpdate);
    socketService.on(SOCKET_EVENTS.COMANDA_CREADA, handleUpdate);
    socketService.on(SOCKET_EVENTS.ESTADO_MESA_ACTUALIZADO, handleUpdate);
    socketService.on(SOCKET_EVENTS.PAGO_PROCESADO, handlePago);
    socketService.on(SOCKET_EVENTS.MESAS_ATENDIDAS_ACTUALIZADAS, handleMesasAtendidas);
    socketService.on(SOCKET_EVENTS.MESAS_EN_CAPTURA_ACTUALIZADAS, handleMesasEnCaptura);
    socketService.on(SOCKET_EVENTS.PRODUCTO_ACTUALIZADO, handleProductoActualizado);

    const iniciarCaptura = async () => {
      try {
        const mesas = await api.getMesas();
        const mesaActual = mesas.find((m) => m.id === numMesa);

        if (mesaActual && user?.rol !== USER_ROLES.ADMIN) {
          if (mesaActual.estado === MESA_STATES.OUT_OF_SERVICE) {
            addToast({
              title: `Mesa #${mesaActual.numero} Fuera de Servicio`,
              description: 'Esta mesa no está disponible para atender comandas. Contacte al administrador.',
              type: 'warning',
              duration: 3500,
            });
            router.push('/mesas');
            return;
          }
          if (mesaActual.estado === MESA_STATES.RESERVED) {
            addToast({
              title: `Mesa #${mesaActual.numero} Reservada`,
              description: 'Esta mesa está reservada. Espere a que el administrador libere la reserva.',
              type: 'warning',
              duration: 3500,
            });
            router.push('/mesas');
            return;
          }
        }

        // Verificar conexión antes de emitir
        const socket = socketService.connect(user?.rol, user?.id);
        if (!socket.connected) {
          addToast({
            title: 'Sin conexión',
            description: 'Esperando conexión con el servidor...',
            type: 'warning',
            duration: 2000,
          });
          // Esperar un momento y reintentar
          await new Promise(resolve => setTimeout(resolve, 1000));
        }

        const resultado = await socketService.emitWithAck<{ ok: boolean; meseroNombre?: string }>(
          SOCKET_EVENTS.MESA_INICIAR_CAPTURA,
          {
            mesaId: numMesa,
            meseroId: user?.id,
            meseroNombre: user?.nombre || 'Mesero',
          }
        ).catch((err) => {
          console.error('Error al iniciar captura:', err);
          throw err;
        });
        if (!resultado.ok) {
          addToast({
            title: `Mesa #${numMesa} en atención`,
            description: `Otro mesero (${resultado.meseroNombre || 'Mesero'}) está capturando un pedido en esta mesa. Intente de nuevo más tarde.`,
            type: 'warning',
            duration: 4500,
          });
          router.push('/mesas');
          return;
        }

        capturaAdquirida = true;
        if (cancelado) {
          socketService.emit(SOCKET_EVENTS.MESA_TERMINAR_CAPTURA, { mesaId: numMesa });
          return;
        }

        setMesaId(numMesa);
        const [prodsData, catsData] = await Promise.all([
          api.getProductos(),
          api.getCategorias(),
        ]);
        if (cancelado) return;
        setProductos(prodsData);
        setCategorias(catsData);
        setLoading(false);
        await cargarPedidoActivo();
      } catch (err) {
        console.error('Error al iniciar captura de comanda:', err);
        addToast({
          title: 'Error de conexión',
          description: 'No se pudo iniciar la atención de esta mesa. Intente nuevamente.',
          type: 'warning',
          duration: 3500,
        });
        router.push('/mesas');
      }
    };

    iniciarCaptura();

    return () => {
      cancelado = true;
      socketService.off(SOCKET_EVENTS.ITEM_ESTADO_ACTUALIZADO, handleUpdate);
      socketService.off(SOCKET_EVENTS.COMANDA_CREADA, handleUpdate);
      socketService.off(SOCKET_EVENTS.ESTADO_MESA_ACTUALIZADO, handleUpdate);
      socketService.off(SOCKET_EVENTS.PAGO_PROCESADO, handlePago);
      socketService.off(SOCKET_EVENTS.MESAS_ATENDIDAS_ACTUALIZADAS, handleMesasAtendidas);
      socketService.off(SOCKET_EVENTS.MESAS_EN_CAPTURA_ACTUALIZADAS, handleMesasEnCaptura);
      socketService.off(SOCKET_EVENTS.PRODUCTO_ACTUALIZADO, handleProductoActualizado);
      if (capturaAdquirida) {
        socketService.emit(SOCKET_EVENTS.MESA_TERMINAR_CAPTURA, { mesaId: numMesa });
      }
    };
  }, [mesaId, user, setMesaId, cargarPedidoActivo, addToast, setMesasAtendidas, setMesasEnCaptura, router]);

  // Bloquear scroll de la página de fondo cuando el modal de personalización esté abierto
  useEffect(() => {
    if (productoNota) {
      const prevBodyOverflow = document.body.style.overflow;
      const prevHtmlOverflow = document.documentElement.style.overflow;
      document.body.style.overflow = 'hidden';
      document.documentElement.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = prevBodyOverflow;
        document.documentElement.style.overflow = prevHtmlOverflow;
      };
    }
  }, [productoNota]);

  // Contadores por área
  const conteoCocina = useMemo(
    () => productos.filter((p) => p.disponible && p.area === PRODUCT_AREAS.KITCHEN).length,
    [productos]
  );
  const conteoBar = useMemo(
    () => productos.filter((p) => p.disponible && p.area === PRODUCT_AREAS.BAR).length,
    [productos]
  );

  // Lista de categorías que tienen productos disponibles
  const categoriasConProductos = useMemo(() => {
    const map = new Map<number, { id: number; nombre: string; count: number }>();

    // Primero agregar categorías conocidas
    categorias.forEach((c) => {
      map.set(c.id, { id: c.id, nombre: c.nombre, count: 0 });
    });

    // Contar productos disponibles según filtro de área
    productos.forEach((p) => {
      if (!p.disponible) return;
      if (filtroArea !== 'todas' && p.area !== filtroArea) return;

      if (map.has(p.categoria_id)) {
        map.get(p.categoria_id)!.count += 1;
      } else {
        map.set(p.categoria_id, {
          id: p.categoria_id,
          nombre: `Categoría ${p.categoria_id}`,
          count: 1,
        });
      }
    });

    // Retornar solo las que tengan al menos 1 producto en el área seleccionada
    return Array.from(map.values()).filter((c) => c.count > 0);
  }, [categorias, productos, filtroArea]);

  // Actualizar visibilidad de botones de scroll al cambiar categorías o tamaño de pantalla
  useEffect(() => {
    const timer = setTimeout(checkCategoryScroll, 100);
    window.addEventListener('resize', checkCategoryScroll);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('resize', checkCategoryScroll);
    };
  }, [categoriasConProductos, checkCategoryScroll]);

  // Filtrado de productos por búsqueda, área y categoría
  const productosFiltrados = useMemo(() => {
    const query = busqueda.trim().toLowerCase();

    return productos.filter((p) => {
      if (!p.disponible) return false;
      if (filtroArea !== 'todas' && p.area !== filtroArea) return false;
      if (categoriaActiva !== 'todos' && p.categoria_id.toString() !== categoriaActiva) {
        return false;
      }

      if (query) {
        const matchNombre = p.nombre.toLowerCase().includes(query);
        const matchCodigo = p.codigo.toLowerCase().includes(query);
        const matchDesc = p.descripcion?.toLowerCase().includes(query) || false;
        const matchIngr = Array.isArray(p.ingredientes)
          ? p.ingredientes.some((i: string) => i.toLowerCase().includes(query))
          : typeof p.ingredientes === 'string'
          ? p.ingredientes.toLowerCase().includes(query)
          : false;

        return matchNombre || matchCodigo || matchDesc || matchIngr;
      }

      return true;
    });
  }, [productos, busqueda, filtroArea, categoriaActiva]);

  // Agrupación de productos por categoría para vista organizada
  const gruposPorCategoria = useMemo(() => {
    const grupos: Array<{ id: number; nombre: string; productos: Producto[] }> = [];
    const catMap = new Map<number, string>();
    categorias.forEach((c) => catMap.set(c.id, c.nombre));

    // Identificar categorías únicas en los productos filtrados
    const uniqueCatIds = Array.from(new Set(productosFiltrados.map((p) => p.categoria_id)));

    // Ordenar categorías según el orden del catálogo en DB
    uniqueCatIds.sort((a, b) => {
      const idxA = categorias.findIndex((c) => c.id === a);
      const idxB = categorias.findIndex((c) => c.id === b);
      if (idxA !== -1 && idxB !== -1) return idxA - idxB;
      return a - b;
    });

    uniqueCatIds.forEach((catId) => {
      const prodsDeCat = productosFiltrados.filter((p) => p.categoria_id === catId);
      if (prodsDeCat.length > 0) {
        const nombreCat = catMap.get(catId) || `Categoría ${catId}`;
        grupos.push({
          id: catId,
          nombre: nombreCat,
          productos: prodsDeCat,
        });
      }
    });

    return grupos;
  }, [productosFiltrados, categorias]);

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
    } catch {
      // Audio not permitted or not supported
    }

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
    setCambioDe('');
    setCambioA('');
    setCambioIngDe('');
    setCambioIngA('');
  };

  const toggleSinIngrediente = (ingrediente: string) => {
    const tag = `[SIN: ${ingrediente}]`;
    setNotaTexto((prev) => {
      if (prev.includes(tag)) {
        return prev.replace(tag, '').replace(/\s+/g, ' ').trim();
      }
      return (prev ? `${prev} ` : '') + tag;
    });
  };

  const toggleDobleGuarnicion = (guarnicion: string) => {
    const tag = `[DOBLE: ${guarnicion}]`;
    setNotaTexto((prev) => {
      if (prev.includes(tag)) {
        return prev.replace(tag, '').replace(/\s+/g, ' ').trim();
      }
      return (prev ? `${prev} ` : '') + tag;
    });
  };

  const agregarCambio = (deItem: string, aItem: string) => {
    if (!deItem || !aItem || deItem === aItem) return;
    const tag = `[CAMBIO: ${deItem} por ${aItem}]`;
    setNotaTexto((prev) => {
      if (prev.includes(tag)) return prev;
      return (prev ? `${prev} ` : '') + tag;
    });
    setCambioDe('');
    setCambioA('');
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
      await api.updateItemEstado(pedidoId, itemId, ITEM_STATES.IN_DELIVERY);
      addToast({
        title: `Llevando a mesa`,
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
        title: `¡Platillo Entregado!`,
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
    if (!(await confirmDialog(`¿Deseas eliminar "${nombreProducto || 'este producto'}" de la comanda? Esta acción solo es posible antes de que empiece a prepararse.`))) {
      return;
    }

    try {
      const res = await api.eliminarItemPedido(pedidoId, itemId);
      addToast({
        title: 'Platillo Eliminado',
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
    if (!(await confirmDialog('¿Estás seguro de cancelar este pedido completo? Esta acción no se puede deshacer.'))) {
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
  const itemsListosCount = itemsActivos.filter((i) => i.estado_item === ITEM_STATES.READY).length;
  const itemsEnEntregaCount = itemsActivos.filter((i) => i.estado_item === ITEM_STATES.IN_DELIVERY).length;
  const totalActivo = itemsActivos.reduce((sum, i) => sum + i.precio_unitario * i.cantidad, 0);

  const handleEnviarComanda = async () => {
    if (!mesaId || items.length === 0) return;

    // Validación adicional antes de enviar comanda
    try {
      const mesas = await api.getMesas();
      const mesaActual = mesas.find((m) => m.id === Number(mesaId));

      if (mesaActual && user?.rol !== USER_ROLES.ADMIN) {
        if (mesaActual.estado === MESA_STATES.OUT_OF_SERVICE) {
          addToast({
            title: `Mesa #${mesaActual.numero} Fuera de Servicio`,
            description: 'No se puede enviar comanda a una mesa fuera de servicio. Contacte al administrador.',
            type: 'warning',
            duration: 3500,
          });
          return;
        }
        if (mesaActual.estado === MESA_STATES.RESERVED) {
          addToast({
            title: `Mesa #${mesaActual.numero} Reservada`,
            description: 'No se puede enviar comanda a una mesa reservada. Espere a que el administrador libere la reserva.',
            type: 'warning',
            duration: 3500,
          });
          return;
        }
      }
    } catch (err) {
      console.error('Error al validar estado de mesa antes de enviar comanda:', err);
      addToast({
        title: 'Error de validación',
        description: 'No se pudo validar el estado de la mesa. Intente nuevamente.',
        type: 'warning',
        duration: 3000,
      });
      return;
    }

    setEnviando(true);
    setErrorEnvio(null);

    const idempotencyKey = `comanda-mesa-${mesaId}-${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;

    try {
      const payload = items.map((i) => ({
        producto_id: i.producto.id,
        cantidad: i.cantidad,
        observaciones: i.observaciones || null,
      }));

      const atencionActual = mesasAtendidas.find((atencion) => atencion.mesaId === Number(mesaId));
      let meseroResponsable = atencionActual
        ? { id: atencionActual.meseroId, nombre: atencionActual.meseroNombre }
        : null;

      if (!meseroResponsable) {
        const pedidosMesa = await api.getPedidos(undefined, undefined, Number(mesaId));
        const pedidoInicial = pedidosMesa
          .filter((pedido) => pedido.estado !== PEDIDO_STATES.CANCELLED && pedido.cuenta_estado !== CUENTA_STATES.PAID)
          .sort((a, b) => new Date(a.fecha_creacion).getTime() - new Date(b.fecha_creacion).getTime())[0];
        if (pedidoInicial) {
          meseroResponsable = {
            id: pedidoInicial.mesa_mesero_id ?? pedidoInicial.mesero_id,
            nombre: pedidoInicial.mesa_mesero_nombre || pedidoInicial.mesero_nombre,
          };
        }
      }

      await api.crearPedido(Number(mesaId), payload, idempotencyKey);

      const responsableParaMesa = meseroResponsable || (user
        ? { id: user.id, nombre: user.nombre || 'Mesero' }
        : null);
      if (responsableParaMesa) {
        socketService.emit(SOCKET_EVENTS.MESA_INICIAR_ATENCION, {
          mesaId: Number(mesaId),
          meseroId: responsableParaMesa.id,
          meseroNombre: responsableParaMesa.nombre,
        });
      }

      addToast({
        title: `¡Comanda Marchada con Éxito!`,
        description: `Mesa #${mesaActual?.numero || mesaId} ${mesaActual?.zona ? `(${mesaActual.zona}) ` : ''}enviada a Cocina y Bar en tiempo real (${items.length} items)`,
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

  const numMesa = Number(mesaId);
  const otraAtencion = mesasAtendidas.find(
    (a) => a.mesaId === numMesa && a.meseroId !== user?.id && user?.rol === USER_ROLES.WAITER
  );

  return (
    <div className="h-screen bg-slate-950 text-slate-100 flex flex-col overflow-hidden">
      <Navbar />

      <div className="flex-1 max-w-[1650px] w-full mx-auto p-2.5 sm:p-4 flex flex-col lg:flex-row gap-3 sm:gap-4 min-h-0 overflow-hidden">
        {/* Catálogo de Productos (Columna Izquierda con Scroll Independiente) */}
        <div className="flex-1 flex flex-col min-w-0 min-h-0 overflow-hidden">
          {otraAtencion && (
            <div className="mb-3 p-3 rounded-2xl bg-amber-500/15 border border-amber-500/40 text-amber-300 flex items-center gap-3 text-xs font-semibold shadow-lg shrink-0">
              <div className="flex items-center gap-2">
                <Icon icon="solar:info-circle-bold" className="w-5 h-5 text-amber-400 shrink-0" />
                <span>
                  Esta mesa es responsabilidad de <strong>{otraAtencion.meseroNombre}</strong>. Puedes ayudar con este pedido; el responsable no cambiará.
                </span>
              </div>
            </div>
          )}

          {/* Cabecera con botón de retorno y Mesa activa */}
          <div className="flex items-center justify-between gap-3 mb-3 shrink-0">
            <button
              onClick={() => {
                router.push('/mesas');
              }}
              className="flex items-center gap-2 px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-slate-300 hover:text-white hover:bg-slate-800 text-xs font-bold transition cursor-pointer shadow-xs"
            >
              <Icon icon="solar:arrow-left-bold" className="w-4 h-4" />
              <span>Volver a Mesas</span>
            </button>

            <div className="flex items-center gap-2">
              {itemsActivos.length > 0 && (
                <button
                  onClick={() => setTabLateral('ordenado')}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-2xl border transition cursor-pointer ${
                    tabLateral === 'ordenado'
                      ? 'bg-purple-600 text-white border-purple-500 shadow-md shadow-purple-600/30'
                      : 'bg-purple-950/40 hover:bg-purple-900/50 border-purple-500/40 text-purple-300'
                  }`}
                  title="Ver qué pidieron en esta mesa"
                >
                  <Icon icon="solar:notes-bold" className="w-4 h-4 text-purple-400" />
                  <span className="text-xs font-black">
                    Platillos: {itemsActivos.length}
                  </span>
                  <span className="text-xs font-mono font-bold text-emerald-400 bg-slate-950/60 px-1.5 py-0.5 rounded-lg border border-slate-800">
                    ${totalActivo.toFixed(2)}
                  </span>
                  {itemsListosCount > 0 && (
                    <span className="text-[10px] bg-purple-500 text-white font-black px-1.5 py-0.2 rounded-full animate-pulse">
                      ¡{itemsListosCount} listo!
                    </span>
                  )}
                  {itemsEnEntregaCount > 0 && (
                    <span className="text-[10px] bg-cyan-500 text-white font-black px-1.5 py-0.2 rounded-full animate-pulse">
                      ¡{itemsEnEntregaCount} en entrega!
                    </span>
                  )}
                </button>
              )}

              <div className="flex items-center gap-2 bg-emerald-950/50 border border-emerald-500/30 px-3.5 py-1.5 rounded-2xl">
                <span className="text-xs font-bold text-slate-400">Atendiendo:</span>
                <span className="text-sm sm:text-base font-black text-emerald-400 font-display">
                  MESA #{mesaActual?.numero || mesaId}
                </span>
                {mesaActual?.zona && (
                  <span className="text-xs font-extrabold text-cyan-300 bg-cyan-950/80 border border-cyan-500/40 px-2 py-0.5 rounded-lg flex items-center gap-1 shadow-xs">
                    <Icon icon="solar:map-point-linear" className="w-3 h-3 text-cyan-400" />
                    <span>{mesaActual.zona}</span>
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Barra de Búsqueda y Filtros Rápidos de Área */}
          <div className="flex flex-col sm:flex-row gap-2 mb-3 shrink-0">
            {/* Input de Búsqueda en Tiempo Real */}
            <div className="relative flex-1">
              <Icon
                icon="solar:magnifer-bold"
                className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none"
              />
              <input
                type="text"
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                placeholder="Buscar platillo, bebida, código (ej. TACO, MOJITO)..."
                className="w-full bg-slate-900/90 border rounded-2xl pl-10 pr-9 py-2 text-xs placeholder-slate-500 outline-none focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500 font-medium transition shadow-inner"
              />
              {busqueda && (
                <button
                  onClick={() => setBusqueda('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white p-1 rounded-full hover:bg-slate-800 transition"
                  title="Limpiar búsqueda"
                >
                  <Icon icon="solar:close-circle-bold" className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Toggle Rápido de Área (Todas / Cocina / Bar) */}
            <div className="flex bg-slate-900/90 p-1 rounded-2xl border border-slate-800 shrink-0 self-start sm:self-auto">
              <button
                type="button"
                onClick={() => setFiltroArea('todas')}
                className={`px-3 py-1.5 rounded-xl text-xs font-black transition cursor-pointer flex items-center gap-1.5 ${
                  filtroArea === 'todas'
                    ? 'bg-slate-800 text-white shadow-xs'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Icon icon="solar:widget-2-bold" className="w-3.5 h-3.5 text-emerald-400" />
                <span>Todo</span>
                <span className="text-[10px] font-bold text-slate-500 bg-slate-950/60 px-1.5 py-0.2 rounded-full">
                  {productos.filter((p) => p.disponible).length}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setFiltroArea(PRODUCT_AREAS.KITCHEN)}
                className={`px-3 py-1.5 rounded-xl text-xs font-black transition cursor-pointer flex items-center gap-1.5 ${
                  filtroArea === PRODUCT_AREAS.KITCHEN
                    ? 'bg-amber-600 text-white shadow-md shadow-amber-600/30'
                    : 'text-slate-400 hover:text-amber-300'
                }`}
              >
                <Icon icon="solar:chef-hat-bold" className="w-3.5 h-3.5 text-amber-400" />
                <span>Cocina</span>
                <span className="text-[10px] font-bold bg-slate-950/60 px-1.5 py-0.2 rounded-full">
                  {conteoCocina}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setFiltroArea(PRODUCT_AREAS.BAR)}
                className={`px-3 py-1.5 rounded-xl text-xs font-black transition cursor-pointer flex items-center gap-1.5 ${
                  filtroArea === PRODUCT_AREAS.BAR
                    ? 'bg-cyan-600 text-white shadow-md shadow-cyan-600/30'
                    : 'text-slate-400 hover:text-cyan-300'
                }`}
              >
                <Icon icon="solar:wineglass-triangle-bold" className="w-3.5 h-3.5 text-cyan-400" />
                <span>Bar</span>
                <span className="text-[10px] font-bold bg-slate-950/60 px-1.5 py-0.2 rounded-full">
                  {conteoBar}
                </span>
              </button>
            </div>
          </div>

          {/* Selector de Categorías con Carrusel / Navegación y Conteo en tiempo real */}
          <div className="relative flex items-center mb-3 shrink-0 group/cats">
            {/* Botón Scroll Izquierda */}
            {canScrollLeft && (
              <button
                type="button"
                onClick={() => scrollCategories('left')}
                className="absolute left-1 z-30 h-8 w-8 rounded-full bg-slate-900/95 border border-emerald-500/50 text-emerald-400 shadow-xl flex items-center justify-center hover:bg-emerald-600 hover:text-white transition-all cursor-pointer active:scale-90"
                title="Ver categorías anteriores"
              >
                <Icon icon="solar:alt-arrow-left-bold" className="w-4 h-4" />
              </button>
            )}

            {/* Contenedor Deslizable de Píldoras */}
            <div
              ref={categoryScrollRef}
              onScroll={checkCategoryScroll}
              className="flex gap-2 overflow-x-auto py-1 px-6 no-scrollbar allow-scroll-x scroll-smooth w-full"
            >
              <button
                onClick={() => setCategoriaActiva('todos')}
                className={`flex items-center gap-2 px-3.5 py-2 rounded-2xl text-xs font-extrabold whitespace-nowrap transition-all duration-150 cursor-pointer shrink-0 shadow-xs border ${
                  categoriaActiva === 'todos'
                    ? 'bg-linear-to-r from-emerald-600 to-teal-600 text-white shadow-lg shadow-emerald-600/30 border-transparent'
                    : 'bg-slate-900/80 text-slate-400 hover:text-white hover:bg-slate-800/80 border-slate-800/80'
                }`}
              >
                <Icon icon="solar:layers-minimalistic-bold" className="w-4 h-4 text-emerald-400" />
                <span>Todo el Menú</span>
                <span className="text-[10px] bg-slate-950/60 px-1.5 py-0.2 rounded-full text-slate-300 font-mono">
                  {productosFiltrados.length}
                </span>
              </button>

              {categoriasConProductos.map((cat) => {
                const isSelected = categoriaActiva === cat.id.toString();
                const catIcon = getCategoriaIcon(cat.nombre);
                const iconColor = getCategoryIconColor(cat.nombre, isSelected);

                return (
                  <button
                    key={cat.id}
                    onClick={() => setCategoriaActiva(cat.id.toString())}
                    className={`flex items-center gap-2 px-3.5 py-2 rounded-2xl text-xs font-extrabold whitespace-nowrap transition-all duration-150 cursor-pointer shrink-0 shadow-xs border ${
                      isSelected
                        ? 'bg-linear-to-r from-emerald-600 to-teal-600 text-white shadow-lg shadow-emerald-600/30 border-transparent'
                        : 'bg-slate-900/80 text-slate-400 hover:text-white hover:bg-slate-800/80 border-slate-800/80'
                    }`}
                  >
                    <Icon icon={catIcon} className={`w-4 h-4 ${iconColor}`} />
                    <span>{cat.nombre}</span>
                    <span
                      className={`text-[10px] px-1.5 py-0.2 rounded-full font-mono ${
                        isSelected ? 'bg-emerald-800 text-white' : 'bg-slate-950/60 text-slate-400'
                      }`}
                    >
                      {cat.count}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Botón Scroll Derecha */}
            {canScrollRight && (
              <button
                type="button"
                onClick={() => scrollCategories('right')}
                className="absolute right-1 z-30 h-8 w-8 rounded-full bg-slate-900/95 border border-emerald-500/50 text-emerald-400 shadow-xl flex items-center justify-center hover:bg-emerald-600 hover:text-white transition-all cursor-pointer active:scale-90"
                title="Ver más categorías"
              >
                <Icon icon="solar:alt-arrow-right-bold" className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Grid de Productos Táctiles Organizados por Categorías con Scroll Suave */}
          {loading ? (
            <div className="flex-1 flex items-center justify-center py-20">
              <div className="inline-block animate-spin rounded-full h-10 w-10 border-b-2 border-emerald-500"></div>
            </div>
          ) : productosFiltrados.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center py-16 text-center text-slate-500 overflow-y-auto">
              <div className="w-14 h-14 rounded-2xl bg-slate-900 border border-slate-800 flex items-center justify-center text-slate-400 mb-3 shadow-inner">
                <Icon icon="solar:magnifer-bug-bold" className="w-7 h-7" />
              </div>
              <h4 className="text-sm font-black text-slate-300">No encontramos ningún platillo o bebida</h4>
              <p className="text-xs text-slate-500 mt-1 max-w-sm">
                {busqueda
                  ? `No hay coincidencias para "${busqueda}" con los filtros actuales.`
                  : 'No hay productos disponibles en esta categoría o área.'}
              </p>
              {(busqueda || categoriaActiva !== 'todos' || filtroArea !== 'todas') && (
                <button
                  onClick={() => {
                    setBusqueda('');
                    setCategoriaActiva('todos');
                    setFiltroArea('todas');
                  }}
                  className="mt-4 px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-black rounded-xl border border-slate-700 transition cursor-pointer flex items-center gap-1.5"
                >
                  <Icon icon="solar:refresh-square-bold" className="w-4 h-4 text-emerald-400" />
                  <span>Limpiar filtros de búsqueda</span>
                </button>
              )}
            </div>
          ) : (
            <div className="flex-1 overflow-y-auto pr-1 sm:pr-2 pb-16 space-y-6 scrollbar-thin">
              {/* Si se seleccionó "Todo el Menú" o se está buscando, se agrupan por Categoría */}
              {categoriaActiva === 'todos' ? (
                gruposPorCategoria.map((grupo) => (
                  <div key={grupo.id} className="space-y-2.5">
                    {/* Encabezado de la Categoría */}
                    <div className="flex items-center justify-between pb-1.5 border-b border-slate-800/80 sticky top-0 bg-slate-950/95 backdrop-blur-md z-10 py-1">
                      <div className="flex items-center gap-2">
                        <div className="w-6 h-6 rounded-lg bg-emerald-500/20 text-emerald-400 flex items-center justify-center text-xs">
                          <Icon icon={getCategoriaIcon(grupo.nombre)} />
                        </div>
                        <h3 className="text-xs sm:text-sm font-black text-white font-display uppercase tracking-wide">
                          {grupo.nombre}
                        </h3>
                        <span className="text-[10px] font-extrabold bg-slate-900 border border-slate-800 text-slate-400 px-2 py-0.5 rounded-full font-mono">
                          {grupo.productos.length}
                        </span>
                      </div>
                    </div>

                    {/* Grid de Productos del Grupo */}
                    <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-2.5 sm:gap-3 auto-rows-fr">
                      {grupo.productos.map((prod) => {
                        const itemEnOrden = items.find((i) => i.producto.id === prod.id);
                        const cantidadEnOrden = itemEnOrden ? itemEnOrden.cantidad : 0;
                        const isJustAdded = recentlyAddedId === prod.id;

                        return (
                          <div
                            key={prod.id}
                            className={`rounded-2xl p-3 flex flex-col justify-between transition-all duration-200 group backdrop-blur-sm relative border min-h-40 h-full ${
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

                            <div className="flex-1 flex flex-col">
                              <div className="flex justify-between items-start mb-1">
                                <span
                                  className={`text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded-md border flex items-center gap-1 ${
                                    prod.area === PRODUCT_AREAS.KITCHEN
                                      ? 'bg-amber-950/40 text-amber-300 border-amber-800/60'
                                      : 'bg-cyan-950/40 text-cyan-300 border-cyan-800/60'
                                  }`}
                                >
                                  <Icon
                                    icon={
                                      prod.area === PRODUCT_AREAS.KITCHEN
                                        ? 'solar:chef-hat-bold'
                                        : 'solar:wineglass-triangle-bold'
                                    }
                                    className="w-3 h-3"
                                  />
                                  {prod.area}
                                </span>

                                <div className="flex items-center gap-1.5">
                                  {cantidadEnOrden > 0 && (
                                    <span className="px-2 py-0.5 rounded-full bg-emerald-500 text-white font-black text-[10px] shadow-md shadow-emerald-500/40 flex items-center gap-0.5 animate-bump font-display">
                                      <Icon icon="solar:check-circle-bold" className="w-2.5 h-2.5" />
                                      x{cantidadEnOrden}
                                    </span>
                                  )}
                                  <span className="text-[10px] text-slate-500 font-mono font-bold">
                                    {prod.codigo}
                                  </span>
                                </div>
                              </div>

                              <h4 className="font-extrabold text-xs sm:text-sm text-white leading-snug line-clamp-2 min-h-8 mb-1 group-hover:text-emerald-300 transition-colors">
                                {prod.nombre}
                              </h4>

                              {prod.descripcion ? (
                                <p className="text-[10px] text-slate-400 line-clamp-2 leading-relaxed font-medium mb-1.5">
                                  {prod.descripcion}
                                </p>
                              ) : (
                                <div className="flex-1 min-h-1" />
                              )}
                            </div>

                            <div className="pt-2 border-t border-slate-800/80 flex flex-col gap-1.5 mt-auto shrink-0">
                              <div className="flex items-center justify-between">
                                <span className="text-sm sm:text-base font-black text-emerald-400 font-display">
                                  ${Number(prod.precio).toFixed(2)}
                                </span>

                                <div className="flex items-center gap-1">
                                  {/* Botón Nota Especial */}
                                  <button
                                    onClick={() => {
                                      setProductoNota(prod);
                                      setNotaTexto('');
                                    }}
                                    className="p-1.5 rounded-xl bg-slate-800 text-slate-400 hover:text-amber-400 hover:bg-slate-700 transition cursor-pointer"
                                    title="Agregar con nota especial"
                                  >
                                    <Icon icon="solar:notes-bold" className="w-4 h-4" />
                                  </button>

                                  {/* Botón Pedir con Feedback Táctil */}
                                  <button
                                    onClick={() => handlePedir(prod)}
                                    className={`px-2.5 py-1.5 rounded-xl font-extrabold text-[10px] sm:text-xs flex items-center gap-1 transition-all duration-200 cursor-pointer shadow-md ${
                                      isJustAdded
                                        ? 'bg-emerald-400 text-slate-950 scale-105 shadow-emerald-400/40 font-black'
                                        : cantidadEnOrden > 0
                                        ? 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-emerald-600/20'
                                        : 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-emerald-600/20'
                                    }`}
                                  >
                                    <Icon
                                      icon={
                                        isJustAdded
                                          ? 'solar:check-circle-bold'
                                          : 'solar:add-circle-bold'
                                      }
                                      className={`w-3.5 h-3.5 ${
                                        isJustAdded ? 'text-slate-950 animate-bump' : ''
                                      }`}
                                    />
                                    <span>
                                      {isJustAdded
                                        ? '¡Listo!'
                                        : cantidadEnOrden > 0
                                        ? `Pedir (+${cantidadEnOrden})`
                                        : 'Pedir'}
                                    </span>
                                  </button>
                                </div>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))
              ) : (
                /* Vista de una sola categoría seleccionada */
                <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-2.5 sm:gap-3 auto-rows-fr">
                  {productosFiltrados.map((prod) => {
                    const itemEnOrden = items.find((i) => i.producto.id === prod.id);
                    const cantidadEnOrden = itemEnOrden ? itemEnOrden.cantidad : 0;
                    const isJustAdded = recentlyAddedId === prod.id;

                    return (
                      <div
                        key={prod.id}
                        className={`rounded-2xl p-3 flex flex-col justify-between transition-all duration-200 group backdrop-blur-sm relative border min-h-40 h-full ${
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

                        <div className="flex-1 flex flex-col">
                          <div className="flex justify-between items-start mb-1">
                            <span
                              className={`text-[9px] font-extrabold uppercase px-1.5 py-0.5 rounded-md border flex items-center gap-1 ${
                                prod.area === PRODUCT_AREAS.KITCHEN
                                  ? 'bg-amber-950/40 text-amber-300 border-amber-800/60'
                                  : 'bg-cyan-950/40 text-cyan-300 border-cyan-800/60'
                              }`}
                            >
                              <Icon
                                icon={
                                  prod.area === PRODUCT_AREAS.KITCHEN
                                    ? 'solar:chef-hat-bold'
                                    : 'solar:wineglass-triangle-bold'
                                }
                                className="w-3 h-3"
                              />
                              {prod.area}
                            </span>

                            <div className="flex items-center gap-1.5">
                              {cantidadEnOrden > 0 && (
                                <span className="px-2 py-0.5 rounded-full bg-emerald-500 text-white font-black text-[10px] shadow-md shadow-emerald-500/40 flex items-center gap-0.5 animate-bump font-display">
                                  <Icon icon="solar:check-circle-bold" className="w-2.5 h-2.5" />
                                  x{cantidadEnOrden}
                                </span>
                              )}
                              <span className="text-[10px] text-slate-500 font-mono font-bold">
                                {prod.codigo}
                              </span>
                            </div>
                          </div>

                          <h4 className="font-extrabold text-xs sm:text-sm text-white leading-snug line-clamp-2 min-h-8 mb-1 group-hover:text-emerald-300 transition-colors">
                            {prod.nombre}
                          </h4>

                          {prod.descripcion ? (
                            <p className="text-[10px] text-slate-400 line-clamp-2 leading-relaxed font-medium mb-1.5">
                              {prod.descripcion}
                            </p>
                          ) : (
                            <div className="flex-1 min-h-1" />
                          )}
                        </div>

                        <div className="pt-2 border-t border-slate-800/80 flex flex-col gap-1.5 mt-auto shrink-0">
                          <div className="flex items-center justify-between">
                            <span className="text-sm sm:text-base font-black text-emerald-400 font-display">
                              ${Number(prod.precio).toFixed(2)}
                            </span>

                            <div className="flex items-center gap-1">
                              {/* Botón Nota Especial */}
                              <button
                                onClick={() => {
                                  setProductoNota(prod);
                                  setNotaTexto('');
                                }}
                                className="p-1.5 rounded-xl bg-slate-800 text-slate-400 hover:text-amber-400 hover:bg-slate-700 transition cursor-pointer"
                                title="Agregar con nota especial"
                              >
                                <Icon icon="solar:notes-bold" className="w-4 h-4" />
                              </button>

                              {/* Botón Pedir con Feedback Táctil */}
                              <button
                                onClick={() => handlePedir(prod)}
                                className={`px-2.5 py-1.5 rounded-xl font-extrabold text-[10px] sm:text-xs flex items-center gap-1 transition-all duration-200 cursor-pointer shadow-md ${
                                  isJustAdded
                                    ? 'bg-emerald-400 text-slate-950 scale-105 shadow-emerald-400/40 font-black'
                                    : cantidadEnOrden > 0
                                    ? 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-emerald-600/20'
                                    : 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-emerald-600/20'
                                }`}
                              >
                                <Icon
                                  icon={
                                    isJustAdded
                                      ? 'solar:check-circle-bold'
                                      : 'solar:add-circle-bold'
                                  }
                                  className={`w-3.5 h-3.5 ${
                                    isJustAdded ? 'text-slate-950 animate-bump' : ''
                                  }`}
                                />
                                <span>
                                  {isJustAdded
                                    ? '¡Listo!'
                                    : cantidadEnOrden > 0
                                    ? `Pedir (+${cantidadEnOrden})`
                                    : 'Pedir'}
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
          )}
        </div>

        {/* Panel Lateral: Comanda y Carrito de la Mesa */}
        <div className={`w-[90vw] sm:w-[80vw] md:w-100 lg:w-96 h-full bg-slate-900/90 border border-slate-800 rounded-none lg:rounded-3xl p-3.5 sm:p-4 flex flex-col shadow-2xl backdrop-blur-xl shrink-0 overflow-hidden fixed inset-y-0 right-0 z-50 lg:static lg:inset-auto lg:z-0 transition-transform duration-300 ${mostrarPanelMobile ? 'translate-x-0' : 'translate-x-full lg:translate-x-0'}`}>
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

            <div className="flex items-center gap-2">
              {/* Botón cerrar solo en mobile/tablet */}
              <button
                onClick={() => setMostrarPanelMobile(false)}
                className="lg:hidden p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 transition cursor-pointer"
              >
                <Icon icon="solar:close-circle-bold" className="w-5 h-5" />
              </button>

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
                  className="w-full mb-3 p-2.5 bg-purple-950/40 hover:bg-purple-900/50 border border-purple-500/40 rounded-2xl flex items-center justify-between text-left transition group cursor-pointer shrink-0"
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
              <div className="flex-1 overflow-y-auto space-y-2.5 pr-1 scrollbar-thin relative min-h-0">
                {items.length === 0 ? (
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-center p-6 text-slate-500" style={{ marginTop: '20%' }}>
                    <Icon icon="solar:dish-bold" className="w-12 h-12 mb-3 opacity-30 text-slate-400" />
                    <p className="text-sm font-bold text-slate-400">Comanda vacía</p>
                    <p className="text-xs text-slate-600 mt-1 max-w-62.5">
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
                          <div className="pt-1">
                            <ObservacionesTags observaciones={item.observaciones} size="xs" />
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
                    Total a Enviar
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
                  className="w-full py-2.5 bg-linear-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 disabled:opacity-40 disabled:pointer-events-none text-white font-extrabold rounded-2xl shadow-lg shadow-emerald-600/30 flex items-center justify-center gap-2 text-xs transition-all duration-200 cursor-pointer"
                >
                  <Icon icon="solar:plain-bold" className="w-3.5 h-3.5" />
                  <span>{enviando ? 'Enviando a Cocina/Bar...' : 'Enviar Orden'}</span>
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
                  {user?.rol === USER_ROLES.ADMIN && pedidoActivo && (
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
                        item.estado_item === ITEM_STATES.READY
                          ? item.area === PRODUCT_AREAS.BAR
                            ? 'bg-cyan-950/40 border-cyan-500/60 shadow-md shadow-cyan-950/50 ring-1 ring-cyan-500/50'
                            : 'bg-purple-950/40 border-purple-500/60 shadow-md shadow-purple-950/50 ring-1 ring-purple-500/50'
                          : item.estado_item === ITEM_STATES.SERVED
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
                            <div className="pl-8 pt-1">
                              <ObservacionesTags observaciones={item.observaciones} size="xs" />
                            </div>
                          )}

                          <div className="flex items-center gap-2 mt-1 pl-8">
                            <span className="text-[10px] text-slate-500 uppercase font-bold flex items-center gap-1">
                              <Icon
                                icon={item.area === PRODUCT_AREAS.KITCHEN ? 'solar:chef-hat-bold' : 'solar:wineglass-triangle-bold'}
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
                          {item.estado_item === ITEM_STATES.READY ? (
                            <div className="flex flex-col items-end gap-1">
                              <span
                                className={`text-[9px] font-black uppercase px-2 py-0.5 rounded-md animate-pulse flex items-center gap-1 ${
                                  item.area === PRODUCT_AREAS.BAR
                                    ? 'text-cyan-300 bg-cyan-950/80 border border-cyan-500/50'
                                    : 'text-purple-300 bg-purple-950/80 border border-purple-500/50'
                                }`}
                              >
                                <Icon
                                  icon={item.area === PRODUCT_AREAS.BAR ? 'solar:wineglass-triangle-bold' : 'solar:bell-bing-bold'}
                                  className={`w-3 h-3 ${item.area === PRODUCT_AREAS.BAR ? 'text-cyan-400' : 'text-purple-400'}`}
                                />
                                {item.area === PRODUCT_AREAS.BAR ? 'Bebida en barra' : 'Listo en barra'}
                              </span>
                              <button
                                onClick={() => pedidoActivo && handleLlevarItem(pedidoActivo.id, item.id, item.producto_nombre)}
                                className="py-1 px-3 bg-linear-to-r from-blue-600 to-cyan-600 hover:from-blue-500 hover:to-cyan-500 text-white font-black text-xs rounded-xl shadow-lg shadow-blue-600/30 flex items-center gap-1.5 transition cursor-pointer"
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
                                onClick={() => pedidoActivo && handleEntregarItem(pedidoActivo.id, item.id, item.producto_nombre)}
                                className="py-1 px-3 bg-linear-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-black text-xs rounded-xl shadow-lg shadow-emerald-600/30 flex items-center gap-1.5 transition cursor-pointer animate-pulse"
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
                  <span>Agregar más platillos a esta orden</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Botón flotante para abrir panel en mobile/tablet */}
        <button
          onClick={() => setMostrarPanelMobile(true)}
          className="lg:hidden fixed bottom-6 right-6 w-16 h-16 bg-emerald-600 hover:bg-emerald-500 text-white rounded-full shadow-2xl shadow-emerald-600/40 flex items-center justify-center z-40 transition-all duration-300 hover:scale-110 active:scale-95"
        >
          <div className="relative">
            <Icon icon="solar:cart-bold" className="w-7 h-7" />
            {getItemCount() > 0 && (
              <span className="absolute -top-2 -right-2 w-6 h-6 bg-rose-500 text-white text-xs font-black rounded-full flex items-center justify-center border-2 border-slate-950">
                {getItemCount()}
              </span>
            )}
          </div>
        </button>
      </div>

      {/* Modal de Personalización de Platillo / Bebida */}
      {productoNota && (() => {
        const ingrProducto: string[] = Array.isArray(productoNota.ingredientes)
          ? productoNota.ingredientes
          : typeof productoNota.ingredientes === 'string'
          ? JSON.parse(productoNota.ingredientes || '[]')
          : [];

        const guarProducto: string[] = Array.isArray(productoNota.guarniciones)
          ? productoNota.guarniciones
          : typeof productoNota.guarniciones === 'string'
          ? JSON.parse(productoNota.guarniciones || '[]')
          : [];

        const modsProducto: ModificadoresProducto =
          typeof productoNota.modificadores === 'object' && productoNota.modificadores !== null
            ? productoNota.modificadores
            : typeof productoNota.modificadores === 'string'
            ? JSON.parse(productoNota.modificadores || '{}')
            : {};

        const esCocina = productoNota.area === PRODUCT_AREAS.KITCHEN;

        return (
          <div
            className="fixed inset-0 z-100 flex items-center justify-center bg-black/80 backdrop-blur-sm p-3 sm:p-5 overflow-y-auto"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) {
                setProductoNota(null);
                setNotaTexto('');
                setEditandoItem(null);
              }
            }}
          >
            <div className="modal-comanda-producto m-auto bg-slate-900 border border-slate-800 rounded-2xl md:rounded-3xl w-full shadow-2xl text-white flex flex-col">
              {/* Header */}
              <div className="modal-header-compact flex items-center justify-between pb-2.5 border-b border-slate-800 shrink-0">
                <div className="flex items-center gap-2.5">
                  <div className={`w-8 h-8 md:w-9 md:h-9 rounded-xl flex items-center justify-center text-lg shrink-0 ${
                    esCocina ? 'bg-amber-500/10 text-amber-400 border border-amber-500/30' : 'bg-cyan-500/10 text-cyan-400 border border-cyan-500/30'
                  }`}>
                    <Icon icon={esCocina ? 'solar:chef-hat-bold' : 'solar:cup-hot-bold'} />
                  </div>
                  <div>
                    <div className="flex items-center gap-1.5">
                      <h4 className="font-black text-sm md:text-base text-white leading-tight">{productoNota.nombre}</h4>
                      <span className="text-[9px] px-1.5 py-0.2 rounded-full font-bold bg-slate-800 text-slate-300 border border-slate-700">
                        Personalizar ({esCocina ? 'Cocina' : 'Bar'})
                      </span>
                    </div>
                    <p className="text-[10px] text-slate-400">Excluye ingredientes, agrega guarnición doble o añade notas especiales.</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setProductoNota(null);
                    setNotaTexto('');
                    setEditandoItem(null);
                  }}
                  className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition"
                >
                  <Icon icon="solar:close-circle-bold" className="text-xl" />
                </button>
              </div>

              {/* Contenedor Horizontal: 2 Columnas */}
              <div className="form-section-gap grid grid-cols-1 lg:grid-cols-2 gap-3 flex-1 min-h-0 overflow-y-auto pr-1 py-1">
                {/* COLUMNA 1: INGREDIENTES & INSTRUCCIONES RÁPIDAS */}
                <div className="space-y-2 flex flex-col justify-between">
                  {/* SECCIÓN 1: QUITAR INGREDIENTES */}
                  {ingrProducto.length > 0 && modsProducto.permite_quitar_ingredientes !== false && (
                    <div className="form-card-compact p-2.5 rounded-xl bg-rose-950/20 border border-rose-900/30 space-y-1.5">
                      <p className="text-[11px] font-black text-rose-300 flex items-center gap-1.5">
                        <Icon icon="solar:forbidden-circle-bold" className="text-sm" />
                        Quitar Ingredientes (toca para excluir):
                      </p>
                      <div className="flex flex-wrap gap-1 max-h-20 overflow-y-auto">
                        {ingrProducto.map((ing) => {
                          const yaSin = notaTexto.includes(`[SIN: ${ing}]`);
                          return (
                            <button
                              key={ing}
                              type="button"
                              onClick={() => toggleSinIngrediente(ing)}
                              className={`px-2 py-0.5 rounded-lg text-[11px] font-bold transition cursor-pointer flex items-center gap-1 ${
                                yaSin
                                  ? 'bg-rose-600 text-white shadow-xs scale-95'
                                  : 'bg-slate-800 text-slate-300 hover:bg-slate-700 hover:text-white border border-slate-700'
                              }`}
                            >
                              <Icon icon={yaSin ? 'solar:close-circle-bold' : 'solar:check-circle-bold'} className="text-[10px]" />
                              <span>{yaSin ? `Sin ${ing}` : ing}</span>
                            </button>
                          );
                        })}
                      </div>

                      {/* Cambiar un ingrediente base por otro */}
                      {modsProducto.permite_cambios !== false && ingrProducto.length > 1 && (
                        <div className="pt-1.5 border-t border-rose-900/40 space-y-1">
                          <p className="text-[10px] text-cyan-300 font-bold flex items-center gap-1">
                            <Icon icon="solar:refresh-square-bold" className="text-xs" />
                            Cambiar un ingrediente por otro:
                          </p>
                          <div className="flex items-center gap-1">
                            <select
                              value={cambioIngDe}
                              onChange={(e) => setCambioIngDe(e.target.value)}
                              className="form-input-compact flex-1 bg-slate-950 border border-slate-700 rounded-lg px-2 py-0.5 text-xs text-white outline-none"
                            >
                              <option value="">Quitar...</option>
                              {ingrProducto.map((g) => (
                                <option key={`de-ing-${g}`} value={g}>{g}</option>
                              ))}
                            </select>
                            <Icon icon="solar:arrow-right-bold" className="text-slate-500 text-xs shrink-0" />
                            <input
                              type="text"
                              value={cambioIngA}
                              onChange={(e) => setCambioIngA(e.target.value)}
                              placeholder="Por..."
                              className="form-input-compact flex-1 bg-slate-950 border border-slate-700 rounded-lg px-2 py-0.5 text-xs text-white outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => { agregarCambio(cambioIngDe, cambioIngA); setCambioIngDe(''); setCambioIngA(''); }}
                              disabled={!cambioIngDe || !cambioIngA.trim() || cambioIngDe === cambioIngA}
                              className="px-2.5 py-1 bg-cyan-600 hover:bg-cyan-500 disabled:opacity-40 text-white rounded-lg text-xs font-bold transition cursor-pointer shrink-0"
                            >
                              Cambiar
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Instrucciones rápidas estándar */}
                  <div className="form-card-compact p-2 rounded-xl bg-slate-950/40 border border-slate-800 space-y-1">
                    <p className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">Instrucciones rápidas:</p>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-1">
                      {(esCocina ? [
                        'Poco picante',
                        'Muy picante',
                        'Salsa aparte',
                        'Término medio',
                        'Bien cocido',
                        'Sin sal añadida',
                        'Extra limón',
                        'Para llevar',
                      ] : [
                        'Poco hielo',
                        'Sin hielo',
                        'Bien frío',
                        'Escarchado sal',
                        'Escarchado tajín',
                        'Sin azúcar',
                        'Agua mineral',
                        'Con popote',
                      ]).map((txt) => {
                        const getNotaIcon = (nota: string) => {
                          const n = nota.toLowerCase();
                          if (n.includes('llevar')) return 'solar:box-bold';
                          if (n.includes('hielo')) return 'solar:snowflake-bold';
                          if (n.includes('frío')) return 'solar:thermometer-bold';
                          if (n.includes('sal') || n.includes('tajín')) return 'solar:fire-bold';
                          if (n.includes('azúcar')) return 'solar:close-circle-bold';
                          if (n.includes('agua')) return 'solar:drop-bold';
                          if (n.includes('popote')) return 'solar:cup-hot-bold';
                          return 'solar:add-circle-bold';
                        };
                        return (
                          <button
                            key={txt}
                            type="button"
                            onClick={() => agregarNotaRapida(txt)}
                            className="px-1.5 py-1 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded-md text-[10px] font-bold text-slate-300 hover:text-white transition text-center truncate cursor-pointer flex items-center gap-1"
                          >
                            <Icon icon={getNotaIcon(txt)} className="w-3 h-3 shrink-0" />
                            <span>{txt}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* COLUMNA 2: GUARNICIONES, MODIFICADORES & NOTAS */}
                <div className="space-y-2 flex flex-col justify-between">
                  {/* SECCIÓN 2: GUARNICIÓN DOBLE Y OPCIONES */}
                  {guarProducto.length > 0 && (
                    <div className="form-card-compact p-2.5 rounded-xl bg-amber-950/20 border border-amber-900/30 space-y-1.5">
                      <div className="flex items-center justify-between">
                        <p className="text-[11px] font-black text-amber-300 flex items-center gap-1.5">
                          <Icon icon="solar:plate-bold" className="text-sm" />
                          Guarniciones disponibles:
                        </p>
                        {modsProducto.permite_doble_guarnicion && (
                          <span className="text-[9px] text-amber-400 font-bold bg-amber-950/60 px-1.5 py-0.2 rounded border border-amber-800/40 flex items-center gap-1">
                            <Icon icon="solar:star-fall-bold" className="text-xs" />
                            <span>Doble {modsProducto.precio_doble_guarnicion ? `(+$${modsProducto.precio_doble_guarnicion})` : '(Gratis)'}</span>
                          </span>
                        )}
                      </div>

                      {/* Lista de guarniciones base */}
                      <div className="flex flex-wrap gap-1">
                        {guarProducto.map((g) => (
                          <span key={g} className="text-[10px] bg-amber-950/40 border border-amber-800/40 text-amber-300 px-1.5 py-0.2 rounded-md font-semibold">{g}</span>
                        ))}
                      </div>

                      {/* Guarnición doble toggle */}
                      {modsProducto.permite_doble_guarnicion && (
                        <div className="space-y-1 pt-1 border-t border-amber-950/60">
                          <p className="text-[10px] text-slate-400 font-bold">Pedir guarnición doble (extra):</p>
                          <div className="flex flex-wrap gap-1">
                            {guarProducto.map((guar) => {
                              const yaDoble = notaTexto.includes(`[DOBLE: ${guar}]`);
                              return (
                                <button
                                  key={`doble-${guar}`}
                                  type="button"
                                  onClick={() => toggleDobleGuarnicion(guar)}
                                  className={`px-2 py-0.5 rounded-lg text-[11px] font-bold transition cursor-pointer flex items-center gap-1 ${
                                    yaDoble
                                      ? 'bg-amber-600 text-white shadow-xs'
                                      : 'bg-slate-800 text-amber-300 hover:bg-slate-700 border border-slate-700'
                                  }`}
                                >
                                  <Icon icon="solar:star-fall-bold" className="text-xs" />
                                  <span>{yaDoble ? `Doble ${guar}` : `+ Doble ${guar}`}</span>
                                  {yaDoble && (modsProducto.precio_doble_guarnicion ?? 0) > 0 && (
                                    <span className="text-amber-200 font-mono text-[10px]">+${modsProducto.precio_doble_guarnicion}</span>
                                  )}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {/* Cambiar una guarnición por otra */}
                      {modsProducto.permite_cambios !== false && guarProducto.length >= 1 && (
                        <div className="pt-1.5 border-t border-amber-950/60 space-y-1">
                          <p className="text-[10px] text-cyan-300 font-bold flex items-center gap-1">
                            <Icon icon="solar:refresh-square-bold" className="text-xs" />
                            Cambiar una guarnición por otra:
                          </p>
                          <div className="flex items-center gap-1">
                            <select
                              value={cambioDe}
                              onChange={(e) => setCambioDe(e.target.value)}
                              className="form-input-compact flex-1 bg-slate-950 border border-slate-700 rounded-lg px-2 py-0.5 text-xs text-white outline-none"
                            >
                              <option value="">De...</option>
                              {guarProducto.map((g) => (
                                <option key={`de-${g}`} value={g}>{g}</option>
                              ))}
                            </select>
                            <Icon icon="solar:arrow-right-bold" className="text-slate-500 text-xs shrink-0" />
                            <input
                              type="text"
                              value={cambioA}
                              onChange={(e) => setCambioA(e.target.value)}
                              placeholder="Por..."
                              className="form-input-compact flex-1 bg-slate-950 border border-slate-700 rounded-lg px-2 py-0.5 text-xs text-white outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => { agregarCambio(cambioDe, cambioA); setCambioDe(''); setCambioA(''); }}
                              disabled={!cambioDe || !cambioA.trim() || cambioDe === cambioA}
                              className="px-2.5 py-1 bg-cyan-600 hover:bg-cyan-500 disabled:opacity-40 text-white rounded-lg text-xs font-bold transition cursor-pointer shrink-0"
                            >
                              Cambiar
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Vista previa en vivo con ObservacionesTags */}
                  {notaTexto && (
                    <div className="p-1.5 bg-slate-950 rounded-xl border border-slate-800">
                      <p className="text-[9px] text-slate-500 font-bold uppercase tracking-wider mb-0.5">Vista previa en cocina/ticket:</p>
                      <ObservacionesTags observaciones={notaTexto} size="sm" />
                    </div>
                  )}

                  {/* Textarea de texto libre */}
                  <div>
                    <label className="block text-[10px] text-slate-400 font-bold mb-0.5">Instrucciones o notas adicionales:</label>
                    <textarea
                      rows={1}
                      value={notaTexto}
                      onChange={(e) => setNotaTexto(e.target.value)}
                      placeholder="Instrucciones adicionales o personalizadas..."
                      className="form-textarea-compact w-full p-2 bg-slate-950 border border-slate-800 rounded-xl text-xs placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-amber-500 resize-none font-medium"
                    />
                  </div>
                </div>
              </div>

              {/* Botones de Acción (Footer fijo y centrado) */}
              <div className="modal-footer-compact flex items-center justify-between gap-2.5 pt-2 border-t border-slate-800 shrink-0 mt-auto">
                <span className="text-[10px] text-slate-500 hidden sm:inline">
                  Las notas y modificaciones se imprimirán en el ticket y pantalla de cocina/bar.
                </span>
                <div className="flex items-center gap-2 ml-auto">
                  <button
                    type="button"
                    onClick={() => {
                      setProductoNota(null);
                      setNotaTexto('');
                      setEditandoItem(null);
                    }}
                    className="rounded-lg border border-slate-700 px-3.5 py-1.5 text-xs font-bold text-slate-300 hover:bg-slate-800 transition cursor-pointer flex items-center gap-1.5"
                  >
                    <Icon icon="solar:close-circle-bold" className="text-sm" />
                    <span>Cancelar</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleAgregarConNota}
                    className="rounded-lg bg-amber-600 hover:bg-amber-500 text-white font-extrabold text-xs px-4 py-1.5 transition shadow-md shadow-amber-600/20 cursor-pointer flex items-center gap-1.5"
                  >
                    <Icon icon="solar:check-circle-bold" className="text-sm" />
                    <span>{editandoItem !== null ? 'Actualizar Nota' : 'Agregar con Personalización'}</span>
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
