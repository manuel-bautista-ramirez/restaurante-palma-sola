'use client';

import { useEffect, useState, useCallback, useMemo } from 'react';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
import { api, type InventarioItem, type InsumoAlmacen, type MovimientoInventario } from '@/services/api';
import { useToastStore } from '@/stores/toastStore';
import Icon from '@/components/ui/Icon';
import SelectSearchCreate from '@/components/ui/SelectSearchCreate';
import { usePagination } from '@/components/providers/PaginationProvider';
import PaginationControls from '@/components/ui/PaginationControls';
import { ALMACEN_CATEGORIAS, ALMACEN_MOVIMIENTOS, STOCK_STATES, INVENTARIO_TIPOS, INVENTARIO_ORIGEN, PRODUCT_AREAS } from '@/constants/domain';
import type { StockState, AlmacenCategoria, AlmacenMovimiento, AjusteInventarioTipo, InventarioOrigen } from '@/constants/domain';
import { confirmDialog } from '@/stores/confirmStore';
import {
  FormValidator,
  required,
  isNumeric,
  positive,
  zeroOrMore,
  inRange,
  maxLength,
  matches,
  textoNegocio,
  precioPositivo,
  PATTERNS,
  VALIDATION_MESSAGES,
} from '@/lib/validation';

const insumoValidator = new FormValidator<Record<string, unknown>>()
  .field('nombre', textoNegocio(100), 'string')
  .field('stock_actual', [required(), isNumeric(), zeroOrMore(), inRange(0, 999999)], 'number')
  .field('stock_minimo', [required(), isNumeric(), zeroOrMore(), inRange(0, 999999)], 'number')
  .field('costo_unitario', [required(), isNumeric(), zeroOrMore(), inRange(0, 999999.99)], 'number')
  .field('ubicacion', [required(), maxLength(100)], 'string')
  .field('notas', [maxLength(500)], 'string');

const movimientoInsumoValidator = new FormValidator<{ cantidad: string }>()
  .field('cantidad', [required(), isNumeric(), positive(), inRange(0.01, 999999)], 'number');

const bebidaValidator = new FormValidator<Record<string, unknown>>()
  .field('nombre', textoNegocio(100), 'string')
  .field('codigo', [maxLength(50), matches(PATTERNS.CODIGO_PRODUCTO, VALIDATION_MESSAGES.INVALID_CODIGO)], 'upper')
  .field('precio', precioPositivo(), 'number')
  .field('stock', [required(), isNumeric(), zeroOrMore(), inRange(0, 999999)], 'number')
  .field('stock_minimo', [isNumeric(), zeroOrMore(), inRange(0, 999999)], 'number');

const precioValidator = new FormValidator<{ precio: string }>()
  .field('precio', [required(), isNumeric(), zeroOrMore(), inRange(0, 999999.99)], 'number');

const restockValidator = new FormValidator<{ cantidad: string; motivo: string }>()
  .field('cantidad', [required(), isNumeric(), positive(), inRange(0.01, 999999)], 'number')
  .field('motivo', [maxLength(500)], 'string');

const ajusteValidator = new FormValidator<{ cantidad: string; motivo: string }>()
  .field('cantidad', [required(), isNumeric(), positive(), inRange(0.01, 999999)], 'number')
  .field('motivo', [required(), maxLength(500)], 'string');

const ESTADO_STOCK_CONFIG: Record<
  StockState,
  { label: string; bg: string; border: string; text: string; icon: string }
> = {
  agotado: {
    label: 'Agotado',
    bg: 'bg-rose-950/30',
    border: 'border-rose-500/60',
    text: 'text-rose-400',
    icon: 'solar:danger-circle-bold',
  },
  bajo: {
    label: 'Stock Bajo',
    bg: 'bg-amber-950/30',
    border: 'border-amber-500/60',
    text: 'text-amber-400',
    icon: 'solar:danger-triangle-bold',
  },
  disponible: {
    label: 'Disponible',
    bg: 'bg-emerald-950/30',
    border: 'border-emerald-500/60',
    text: 'text-emerald-400',
    icon: 'solar:check-circle-bold',
  },
};

const TIPO_MOVIMIENTO_CONFIG: Record<
  string,
  { label: string; bg: string; text: string; icon: string }
> = {
  entrada: {
    label: 'Entrada (Compra)',
    bg: 'bg-emerald-500/20 border-emerald-500/40',
    text: 'text-emerald-300',
    icon: 'solar:arrow-down-bold',
  },
  salida: {
    label: 'Salida (Cocina)',
    bg: 'bg-sky-500/20 border-sky-500/40',
    text: 'text-sky-300',
    icon: 'solar:arrow-up-bold',
  },
  salida_venta: {
    label: 'Venta (Mesa)',
    bg: 'bg-blue-500/20 border-blue-500/40',
    text: 'text-blue-300',
    icon: 'solar:cart-bold',
  },
  salida_merma: {
    label: 'Merma',
    bg: 'bg-rose-500/20 border-rose-500/40',
    text: 'text-rose-300',
    icon: 'solar:danger-triangle-bold',
  },
  merma: {
    label: 'Merma / Daño',
    bg: 'bg-rose-500/20 border-rose-500/40',
    text: 'text-rose-300',
    icon: 'solar:danger-triangle-bold',
  },
  ajuste: {
    label: 'Ajuste / Conteo',
    bg: 'bg-amber-500/20 border-amber-500/40',
    text: 'text-amber-300',
    icon: 'solar:settings-bold',
  },
};

export default function InventarioPage() {
  const { addToast } = useToastStore();

  // Pestaña principal: INVENTARIO_ORIGEN.ALMACEN (materia prima fríos y al tiempo) | INVENTARIO_ORIGEN.MENU (platillos/bebidas) | 'movimientos'
  const [tabPrincipal, setTabPrincipal] = useState<InventarioOrigen | 'movimientos'>(INVENTARIO_ORIGEN.ALMACEN);

  // --- ESTADO ALMACÉN E INSUMOS ---
  const [insumos, setInsumos] = useState<InsumoAlmacen[]>([]);
  const [filtroCategoriaAlmacen, setFiltroCategoriaAlmacen] = useState<'todos' | AlmacenCategoria>('todos');
  const [busquedaAlmacen, setBusquedaAlmacen] = useState('');
  const [loadingAlmacen, setLoadingAlmacen] = useState(true);

  // Modal Crear / Editar Insumo
  const [modalInsumoAbierto, setModalInsumoAbierto] = useState(false);
  const [insumoEditando, setInsumoEditando] = useState<InsumoAlmacen | null>(null);
  const [formInsumo, setFormInsumo] = useState({
    nombre: '',
    categoria: ALMACEN_CATEGORIAS.COLD as AlmacenCategoria,
    unidad_medida: 'cajas',
    stock_actual: '',
    stock_minimo: '',
    costo_unitario: '',
    ubicacion: '',
    notas: '',
  });
  const [fieldErrorsInsumo, setFieldErrorsInsumo] = useState<Record<string, string>>({});

  // Modal Movimiento Rápido en Insumo (+ Entrada / - Salida)
  const [modalMovimientoInsumo, setModalMovimientoInsumo] = useState<InsumoAlmacen | null>(null);
  const [movInsumoTipo, setMovInsumoTipo] = useState<AlmacenMovimiento>(ALMACEN_MOVIMIENTOS.ENTRY);
  const [movInsumoCantidad, setMovInsumoCantidad] = useState('');

  // --- ESTADO INVENTARIO MENÚ ---
  const [inventario, setInventario] = useState<InventarioItem[]>([]);
  const [movimientos, setMovimientos] = useState<MovimientoInventario[]>([]);
  const [filtroMovimientos, setFiltroMovimientos] = useState<'todos' | InventarioOrigen>('todos');
  const [loadingMenu, setLoadingMenu] = useState(true);
  const [modalRestock, setModalRestock] = useState<InventarioItem | null>(null);
  const [modalAjuste, setModalAjuste] = useState<InventarioItem | null>(null);
  const [cantidad, setCantidad] = useState('');
  const [motivo, setMotivo] = useState('');
  const [tipoAjuste, setTipoAjuste] = useState<AjusteInventarioTipo>(INVENTARIO_TIPOS.WASTE_EXIT);

  // Modal Editar Precio Bebida / Menú
  const [modalEditarPrecio, setModalEditarPrecio] = useState<InventarioItem | null>(null);
  const [nuevoPrecio, setNuevoPrecio] = useState('');
  const [guardandoPrecio, setGuardandoPrecio] = useState(false);

  // Modal Crear Bebida Embotellada
  const [modalNuevaBebida, setModalNuevaBebida] = useState(false);
  const [categoriasMenu, setCategoriasMenu] = useState<any[]>([]);
  const [formBebida, setFormBebida] = useState({
    nombre: '',
    codigo: '',
    categoria_id: 4,
    precio: '',
    stock: '',
    stock_minimo: '10',
  });
  const [fieldErrorsBebida, setFieldErrorsBebida] = useState<Record<string, string>>({});

  // Cargar Almacén
  const cargarAlmacen = useCallback(async () => {
    try {
      setLoadingAlmacen(true);
      const data = await api.getInsumosAlmacen();
      setInsumos(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error('Error al cargar insumos:', err);
      setInsumos([]);
      addToast({
        title: 'Error',
        description: 'No se pudo cargar el almacén de insumos.',
        type: 'warning',
        duration: 3000,
      });
    } finally {
      setLoadingAlmacen(false);
    }
  }, [addToast]);

  // Cargar Menú
  const cargarInventario = useCallback(async () => {
    try {
      setLoadingMenu(true);
      const data = await api.getInventario();
      setInventario(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error('Error al cargar inventario:', err);
      setInventario([]);
    } finally {
      setLoadingMenu(false);
    }
  }, []);

  // Cargar Movimientos
  const cargarMovimientos = useCallback(async () => {
    try {
      const data = await api.getMovimientosInventario();
      setMovimientos(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error('Error al cargar movimientos:', err);
      setMovimientos([]);
    }
  }, []);

  // Cargar Categorías del Menú
  const cargarCategoriasMenu = useCallback(async () => {
    try {
      const data = await api.getCategorias();
      setCategoriasMenu(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error('Error al cargar categorías:', err);
      setCategoriasMenu([]);
    }
  }, []);

  useEffect(() => {
    cargarAlmacen();
    cargarInventario();
    cargarMovimientos();
    cargarCategoriasMenu();
  }, [cargarAlmacen, cargarInventario, cargarMovimientos, cargarCategoriasMenu]);

  // Bloquear scroll de fondo cuando cualquier modal esté abierto
  useEffect(() => {
    const hayModal = modalInsumoAbierto || modalMovimientoInsumo !== null || modalRestock !== null || modalAjuste !== null || modalNuevaBebida || modalEditarPrecio !== null;
    if (hayModal) {
      const prevBody = document.body.style.overflow;
      const prevHtml = document.documentElement.style.overflow;
      document.body.style.overflow = 'hidden';
      document.documentElement.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = prevBody;
        document.documentElement.style.overflow = prevHtml;
      };
    }
  }, [modalInsumoAbierto, modalMovimientoInsumo, modalRestock, modalAjuste, modalNuevaBebida, modalEditarPrecio]);

  // --- ACCIONES ALMACÉN ---
  const abrirModalNuevoInsumo = (categoriaDefault: AlmacenCategoria = ALMACEN_CATEGORIAS.COLD) => {
    setInsumoEditando(null);
    setFormInsumo({
      nombre: '',
      categoria: categoriaDefault,
      unidad_medida: categoriaDefault === ALMACEN_CATEGORIAS.COLD ? 'cajas' : 'piezas',
      stock_actual: '',
      stock_minimo: '2',
      costo_unitario: '',
      ubicacion: categoriaDefault === ALMACEN_CATEGORIAS.COLD ? 'Congelador Principal' : 'Almacén Secos',
      notas: '',
    });
    setFieldErrorsInsumo({});
    setModalInsumoAbierto(true);
  };

  const abrirModalEditarInsumo = (item: InsumoAlmacen) => {
    setInsumoEditando(item);
    setFormInsumo({
      nombre: item.nombre,
      categoria: item.categoria,
      unidad_medida: item.unidad_medida,
      stock_actual: item.stock_actual.toString(),
      stock_minimo: item.stock_minimo.toString(),
      costo_unitario: item.costo_unitario ? item.costo_unitario.toString() : '',
      ubicacion: item.ubicacion || '',
      notas: item.notas || '',
    });
    setFieldErrorsInsumo({});
    setModalInsumoAbierto(true);
  };

  // Validar un campo individual en tiempo real - Formulario Insumo
  const validateFieldInsumo = (fieldName: string, value: unknown) => {
    const tempForm = { ...formInsumo, [fieldName]: value };
    const result = insumoValidator.validate(tempForm);
    
    setFieldErrorsInsumo((prev) => {
      const newErrors = { ...prev };
      if (result.errors[fieldName]) {
        newErrors[fieldName] = result.errors[fieldName]!;
      } else {
        delete newErrors[fieldName];
      }
      return newErrors;
    });
  };

  // Validar un campo individual en tiempo real - Formulario Bebida
  const validateFieldBebida = (fieldName: string, value: unknown) => {
    const tempForm = { ...formBebida, [fieldName]: value };
    const result = bebidaValidator.validate(tempForm);
    
    setFieldErrorsBebida((prev) => {
      const newErrors = { ...prev };
      if (result.errors[fieldName]) {
        newErrors[fieldName] = result.errors[fieldName]!;
      } else {
        delete newErrors[fieldName];
      }
      return newErrors;
    });
  };

  const handleGuardarInsumo = async (e: React.FormEvent) => {
    e.preventDefault();

    const result = insumoValidator.validate(formInsumo);
    if (!result.ok) {
      setFieldErrorsInsumo(result.errors);
      addToast({
        title: 'Datos inválidos',
        description: result.firstError || 'Revise los datos del formulario',
        type: 'warning',
        duration: 3500,
      });
      return;
    }
    const d = result.data;
    setFieldErrorsInsumo({});

    try {
      const payload = {
        nombre: String(d.nombre),
        categoria: formInsumo.categoria,
        unidad_medida: formInsumo.unidad_medida,
        stock_actual: Number(d.stock_actual) || 0,
        stock_minimo: Number(d.stock_minimo) || 1,
        costo_unitario: Number(d.costo_unitario) || 0,
        ubicacion: String(d.ubicacion || ''),
        notas: String(d.notas || ''),
      };

      if (insumoEditando) {
        await api.updateInsumoAlmacen(insumoEditando.id, payload);
        addToast({
          title: 'Insumo Actualizado',
          description: `"${payload.nombre}" se actualizó correctamente.`,
          type: 'success',
          duration: 3000,
        });
      } else {
        await api.createInsumoAlmacen(payload);
        addToast({
          title: 'Insumo Agregado',
          description: `"${payload.nombre}" fue registrado en almacén.`,
          type: 'success',
          duration: 3000,
        });
      }

      setModalInsumoAbierto(false);
      cargarAlmacen();
    } catch (err: any) {
      console.error('Error al guardar insumo:', err);
      addToast({
        title: 'Error al Guardar',
        description: err.message || 'No se pudo guardar el insumo.',
        type: 'warning',
        duration: 3500,
      });
    }
  };

  const handleEliminarInsumo = async (item: InsumoAlmacen) => {
    if (!(await confirmDialog(`¿Eliminar permanentemente "${item.nombre}" del almacén?`))) return;

    try {
      await api.deleteInsumoAlmacen(item.id);
      addToast({
        title: 'Insumo Eliminado',
        description: `"${item.nombre}" fue retirado del almacén.`,
        type: 'info',
        duration: 3000,
      });
      cargarAlmacen();
    } catch (err: any) {
      console.error('Error al eliminar insumo:', err);
      addToast({
        title: 'Error',
        description: err.message || 'No se pudo eliminar el insumo.',
        type: 'warning',
        duration: 3500,
      });
    }
  };

  const handleRegistrarMovimientoInsumo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modalMovimientoInsumo) return;

    const result = movimientoInsumoValidator.validate({ cantidad: movInsumoCantidad });
    if (!result.ok) {
      addToast({
        title: 'Cantidad inválida',
        description: result.firstError || 'Revise los datos del formulario',
        type: 'warning',
        duration: 3000,
      });
      return;
    }
    const cant = Number(result.data.cantidad);

    try {
      const motivoDesc =
        movInsumoTipo === ALMACEN_MOVIMIENTOS.ENTRY ? 'Entrada (Compra de proveedor)' :
        movInsumoTipo === ALMACEN_MOVIMIENTOS.EXIT ? 'Salida a cocina' :
        movInsumoTipo === ALMACEN_MOVIMIENTOS.WASTE ? 'Merma / Daño' :
        'Fijar conteo físico';

      await api.movimientoInsumoAlmacen(modalMovimientoInsumo.id, movInsumoTipo, cant, motivoDesc);
      addToast({
        title: 'Stock Actualizado',
        description: `Se registró ${movInsumoTipo} de ${cant} ${modalMovimientoInsumo.unidad_medida} en ${modalMovimientoInsumo.nombre}.`,
        type: 'success',
        duration: 3000,
      });
      setModalMovimientoInsumo(null);
      setMovInsumoCantidad('');
      cargarAlmacen();
      cargarMovimientos();
    } catch (err: any) {
      console.error('Error en movimiento de insumo:', err);
      addToast({
        title: 'Error',
        description: err.message || 'No se pudo actualizar el stock.',
        type: 'warning',
        duration: 3500,
      });
    }
  };

  // --- ACCIONES MENÚ ---
  const handleRestock = async () => {
    if (!modalRestock) return;
    const result = restockValidator.validate({ cantidad, motivo });
    if (!result.ok) {
      addToast({
        title: 'Datos inválidos',
        description: result.firstError || 'Revise los datos del formulario',
        type: 'warning',
        duration: 3000,
      });
      return;
    }
    try {
      const cant = Number(result.data.cantidad);
      const mot = result.data.motivo ? String(result.data.motivo) : 'Restock manual';
      await api.restockInventario(modalRestock.producto_id, cant, mot);
      addToast({
        title: 'Stock Actualizado',
        description: `+${cant} unidades agregadas a ${modalRestock.producto_nombre}`,
        type: 'success',
        duration: 3000,
      });
      setModalRestock(null);
      setCantidad('');
      setMotivo('');
      cargarInventario();
      cargarMovimientos();
    } catch (err: any) {
      console.error('Error en restock:', err);
      addToast({
        title: 'Error en restock',
        description: err.message || 'No se pudo actualizar el stock',
        type: 'warning',
        duration: 3000,
      });
    }
  };

  const handleAjuste = async () => {
    if (!modalAjuste) return;
    const result = ajusteValidator.validate({ cantidad, motivo });
    if (!result.ok) {
      addToast({
        title: 'Datos inválidos',
        description: result.firstError || 'Revise los datos del formulario',
        type: 'warning',
        duration: 3000,
      });
      return;
    }
    try {
      const cant = Number(result.data.cantidad);
      const mot = String(result.data.motivo);
      await api.ajusteInventario(modalAjuste.producto_id, tipoAjuste, cant, mot);
      addToast({
        title: 'Ajuste Registrado',
        description: `${tipoAjuste === INVENTARIO_TIPOS.WASTE_EXIT ? 'Merma' : 'Ajuste'} de ${cant} unidades registrado`,
        type: 'info',
        duration: 3000,
      });
      setModalAjuste(null);
      setCantidad('');
      setMotivo('');
      cargarInventario();
      cargarMovimientos();
    } catch (err: any) {
      console.error('Error en ajuste:', err);
      addToast({
        title: 'Error en ajuste',
        description: err.message || 'No se pudo registrar el ajuste',
        type: 'warning',
        duration: 3000,
      });
    }
  };

  // Crear nueva bebida enbotellada
  const handleCrearBebida = async (e: React.FormEvent) => {
    e.preventDefault();

    const result = bebidaValidator.validate(formBebida);
    if (!result.ok) {
      addToast({
        title: 'Datos inválidos',
        description: result.firstError || 'Revise los datos del formulario',
        type: 'warning',
        duration: 3500,
      });
      return;
    }
    const d = result.data;

    try {
      // Generar código automático si está vacío
      const codigo = (d.codigo ? String(d.codigo) : `BEB-${Math.floor(10 + Math.random() * 89)}`).toUpperCase();

      await api.createProducto({
        categoria_id: Number(formBebida.categoria_id),
        codigo,
        nombre: String(d.nombre),
        descripcion: 'Bebida enbotellada con control de inventario',
        precio: Number(d.precio),
        area: PRODUCT_AREAS.BAR,
        disponible: true,
        controla_inventario: true,
        stock: Number(d.stock),
        stock_minimo: Number(d.stock_minimo),
        ingredientes: [],
        guarniciones: [],
        modificadores: { permite_quitar_ingredientes: false, permite_cambios: false },
      });

      addToast({
        title: 'Bebida Agregada',
        description: `"${String(d.nombre)}" fue registrada en el inventario.`,
        type: 'success',
        duration: 3000,
      });

      setModalNuevaBebida(false);
      setFormBebida({
        nombre: '',
        codigo: '',
        categoria_id: 4,
        precio: '',
        stock: '',
        stock_minimo: '10',
      });
      cargarInventario();
    } catch (err: any) {
      addToast({
        title: 'Error al crear bebida',
        description: err.message || 'No se pudo crear la bebida',
        type: 'warning',
        duration: 3500,
      });
    }
  };

  const abrirModalNuevaBebida = () => {
    const numRandom = Math.floor(10 + Math.random() * 89);
    setFormBebida({
      nombre: '',
      codigo: `BEB-${numRandom}`,
      categoria_id: 4,
      precio: '',
      stock: '',
      stock_minimo: '10',
    });
    setModalNuevaBebida(true);
  };

  // Editar Precio de Bebida / Producto
  const abrirModalEditarPrecio = (item: InventarioItem) => {
    setModalEditarPrecio(item);
    setNuevoPrecio(item.precio.toString());
  };

  const handleGuardarPrecio = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!modalEditarPrecio) return;

    const result = precioValidator.validate({ precio: nuevoPrecio });
    if (!result.ok) {
      addToast({
        title: 'Precio inválido',
        description: result.firstError || 'Ingresa un valor numérico válido mayor o igual a 0',
        type: 'warning',
        duration: 3000,
      });
      return;
    }
    const precioNum = Number(result.data.precio);

    try {
      setGuardandoPrecio(true);
      await api.updateProducto(modalEditarPrecio.producto_id, {
        precio: precioNum,
      });

      addToast({
        title: 'Precio Actualizado',
        description: `El precio de "${modalEditarPrecio.producto_nombre}" ahora es $${precioNum.toFixed(2)}`,
        type: 'success',
        duration: 3000,
      });

      setModalEditarPrecio(null);
      setNuevoPrecio('');
      cargarInventario();
    } catch (err: any) {
      console.error('Error al actualizar precio:', err);
      addToast({
        title: 'Error al cambiar precio',
        description: err.message || 'No se pudo actualizar el precio',
        type: 'warning',
        duration: 3500,
      });
    } finally {
      setGuardandoPrecio(false);
    }
  };

  // Eliminar producto del menú (solo cuando stock es 0)
  const handleEliminarProducto = async (item: InventarioItem) => {
    if (item.existencia_actual > 0) {
      addToast({
        title: 'No se puede eliminar',
        description: 'Solo puedes eliminar productos con stock en 0. Primero ajusta el stock a 0.',
        type: 'warning',
        duration: 4000,
      });
      return;
    }

    if (!(await confirmDialog(`¿Eliminar permanentemente "${item.producto_nombre}" del menú?`))) return;

    try {
      await api.deleteProducto(item.producto_id);
      addToast({
        title: 'Producto Eliminado',
        description: `"${item.producto_nombre}" fue eliminado del menú.`,
        type: 'info',
        duration: 3000,
      });
      cargarInventario();
    } catch (err: any) {
      addToast({
        title: 'Error al eliminar',
        description: err.message || 'No se pudo eliminar el producto',
        type: 'warning',
        duration: 3500,
      });
    }
  };

  // Filtrado de insumos de almacén
  const insumosSeguros = Array.isArray(insumos) ? insumos : [];
  const insumosFiltrados = insumosSeguros.filter((item) => {
    if (filtroCategoriaAlmacen !== 'todos' && item.categoria !== filtroCategoriaAlmacen) {
      return false;
    }
    if (busquedaAlmacen.trim()) {
      const q = busquedaAlmacen.toLowerCase().trim();
      const matchNombre = (item.nombre || '').toLowerCase().includes(q);
      const matchUbicacion = (item.ubicacion || '').toLowerCase().includes(q);
      const matchUnidad = (item.unidad_medida || '').toLowerCase().includes(q);
      return matchNombre || matchUbicacion || matchUnidad;
    }
    return true;
  });

  // Estadísticas del Almacén
  const statsAlmacen = {
    total: insumosSeguros.length,
    frios: insumosSeguros.filter((i) => i.categoria === ALMACEN_CATEGORIAS.COLD).length,
    tiempo: insumosSeguros.filter((i) => i.categoria === ALMACEN_CATEGORIAS.ROOM_TEMP).length,
    alertaStock: insumosSeguros.filter((i) => i.estado_stock === STOCK_STATES.OUT || i.estado_stock === STOCK_STATES.LOW).length,
  };

  // Estadísticas del Menú y Movimientos
  const inventarioSeguro = Array.isArray(inventario) ? inventario : [];
  const movimientosSeguros = Array.isArray(movimientos) ? movimientos : [];
  const movimientosFiltrados = useMemo(() => {
    if (filtroMovimientos === INVENTARIO_ORIGEN.ALMACEN) {
      return movimientosSeguros.filter((m) => m.origen === INVENTARIO_ORIGEN.ALMACEN);
    }
    if (filtroMovimientos === INVENTARIO_ORIGEN.MENU) {
      return movimientosSeguros.filter((m) => m.origen === INVENTARIO_ORIGEN.MENU);
    }
    return movimientosSeguros;
  }, [movimientosSeguros, filtroMovimientos]);

  const stockStats = {
    total: inventarioSeguro.length,
    agotado: inventarioSeguro.filter((i) => i.estado_stock === STOCK_STATES.OUT).length,
    bajo: inventarioSeguro.filter((i) => i.estado_stock === STOCK_STATES.LOW).length,
    disponible: inventarioSeguro.filter((i) => i.estado_stock === STOCK_STATES.AVAILABLE).length,
  };

  const insumosPagination = usePagination<InsumoAlmacen>({
    data: insumosFiltrados,
    initialPageSize: 15,
    pageSizeOptions: [10, 15, 25, 50, 100],
  });

  const platillosPagination = usePagination<InventarioItem>({
    data: inventarioSeguro,
    initialPageSize: 15,
    pageSizeOptions: [10, 15, 25, 50, 100],
  });

  const movimientosPagination = usePagination<MovimientoInventario>({
    data: movimientosFiltrados,
    initialPageSize: 15,
    pageSizeOptions: [10, 15, 25, 50, 100],
  });

  return (
    <div className="flex h-screen flex-col bg-slate-950 text-slate-100 overflow-hidden">
      <Navbar />

      <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col p-2 pb-2 sm:p-3 sm:pb-3 lg:px-5 lg:pb-20 lg:pt-2 overflow-y-auto">
        {/* Header Principal — compacto */}
        <div className="mb-1.5 shrink-0 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5">
            <span className="p-1 rounded-lg bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
              <Icon icon="solar:box-minimalistic-bold-duotone" className="text-base" />
            </span>
            <div>
              <h1 className="text-sm font-black text-white font-display leading-tight">
                Almacén e Inventario General
              </h1>
              <p className="text-[9px] text-slate-500 hidden sm:block">
                Control de insumos fríos, al tiempo y existencias
              </p>
            </div>
          </div>

        </div>

     {/* Tabs de Navegación Principal + Botones de acción — fila única */}
<div className="mb-1.5 flex shrink-0 items-center gap-2">

  {/* Contenedor de Tabs */}
  <div className="flex flex-1 rounded-lg border border-slate-800 bg-slate-900/90 p-0.5 gap-0.5 min-w-0">
    <button
      onClick={() => setTabPrincipal(INVENTARIO_ORIGEN.ALMACEN)}
      className={`flex-1 py-1.5 px-2 rounded-md text-[11px] font-black flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
        tabPrincipal === INVENTARIO_ORIGEN.ALMACEN
          ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/30'
          : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
      }`}
    >
      <Icon icon="solar:shop-2-bold" className="text-sm" />
      <span className="hidden sm:inline">Almacén General</span>
      <span className="hidden sm:inline px-1 py-0 rounded-full bg-black/30 text-[9px] font-bold">
        {statsAlmacen.total}
      </span>
    </button>

    <button
      onClick={() => setTabPrincipal(INVENTARIO_ORIGEN.MENU)}
      className={`flex-1 py-1.5 px-2 rounded-md text-[11px] font-black flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
        tabPrincipal === INVENTARIO_ORIGEN.MENU
          ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/30'
          : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
      }`}
    >
      <Icon icon="solar:chef-hat-bold" className="text-sm" />
      <span className="hidden sm:inline">Platillos y Bebidas</span>
      <span className="hidden sm:inline px-1 py-0 rounded-full bg-black/30 text-[9px] font-bold">
        {stockStats.total}
      </span>
    </button>

    <button
      onClick={() => setTabPrincipal('movimientos')}
      className={`flex-1 py-1.5 px-2 rounded-md text-[11px] font-black flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
        tabPrincipal === 'movimientos'
          ? 'bg-purple-600 text-white shadow-md shadow-purple-600/30'
          : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
      }`}
    >
      <Icon icon="solar:clock-circle-bold" className="text-sm" />
      <span className="hidden sm:inline">Movimientos</span>
    </button>
  </div>

  {/* Botones agregar — al final de la fila, sólo visibles en tab almacén */}
  {tabPrincipal === INVENTARIO_ORIGEN.ALMACEN && (
    <div className="flex items-center gap-1.5 shrink-0">
      <button
        onClick={() => abrirModalNuevoInsumo(ALMACEN_CATEGORIAS.COLD)}
        className="inline-flex items-center gap-0.5 rounded-lg border border-slate-700 bg-slate-950 px-1.5 py-0.5 text-[9px] font-bold text-slate-200 hover:border-sky-500 hover:text-sky-300 transition cursor-pointer"
      >
        <Icon icon="solar:snowflake-bold" className="text-[9px]" />
        <span className="hidden sm:inline">+ Frío</span>
      </button>
      <button
        onClick={() => abrirModalNuevoInsumo(ALMACEN_CATEGORIAS.ROOM_TEMP)}
        className="inline-flex items-center gap-0.5 rounded-lg border border-slate-700 bg-slate-950 px-1.5 py-0.5 text-[9px] font-bold text-slate-200 hover:border-amber-500 hover:text-amber-300 transition cursor-pointer"
      >
        <Icon icon="solar:box-bold" className="text-[9px]" />
        <span className="hidden sm:inline">+ Al Tiempo</span>
      </button>
    </div>
  )}
</div>

        {/* ============================================================== */}
        {/* PESTAÑA 1: ALMACÉN GENERAL DE INSUMOS (FRÍOS Y AL TIEMPO)      */}
        {/* ============================================================== */}
        {tabPrincipal === INVENTARIO_ORIGEN.ALMACEN && (
          <div className="flex flex-col flex-1 space-y-1.5">
            {/* Filtros y Buscador — fila única compacta */}
            <div className="flex items-center gap-1.5 shrink-0">
              <div className="flex items-center gap-1 bg-slate-900/60 border border-slate-800/80 rounded-lg p-0.5">
                <button
                  onClick={() => setFiltroCategoriaAlmacen('todos')}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition cursor-pointer ${
                    filtroCategoriaAlmacen === 'todos'
                      ? 'bg-slate-700 text-white'
                      : 'text-slate-400 hover:text-white hover:bg-slate-800'
                  }`}
                >
                  Todos ({statsAlmacen.total})
                </button>
                <button
                  onClick={() => setFiltroCategoriaAlmacen(ALMACEN_CATEGORIAS.COLD)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition cursor-pointer flex items-center gap-1 ${
                    filtroCategoriaAlmacen === ALMACEN_CATEGORIAS.COLD
                      ? 'bg-sky-600 text-white'
                      : 'text-sky-400/80 hover:text-sky-300 hover:bg-sky-950/30'
                  }`}
                >
                  <Icon icon="solar:snowflake-bold" className="text-xs" />
                  <span>({statsAlmacen.frios})</span>
                </button>
                <button
                  onClick={() => setFiltroCategoriaAlmacen(ALMACEN_CATEGORIAS.ROOM_TEMP)}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition cursor-pointer flex items-center gap-1 ${
                    filtroCategoriaAlmacen === ALMACEN_CATEGORIAS.ROOM_TEMP
                      ? 'bg-amber-600 text-white'
                      : 'text-amber-400/80 hover:text-amber-300 hover:bg-amber-950/30'
                  }`}
                >
                  <Icon icon="solar:box-bold" className="text-xs" />
                  <span>({statsAlmacen.tiempo})</span>
                </button>
              </div>

              <div className="relative flex-1 min-w-0 flex items-center">
                {!busquedaAlmacen && (
                  <Icon
                    icon="solar:magnifer-linear"
                    width={13}
                    height={13}
                    className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-500 pointer-events-none"
                  />
                )}
                <input
                  type="text"
                  value={busquedaAlmacen}
                  onChange={(e) => setBusquedaAlmacen(e.target.value)}
                  placeholder="Buscar insumo..."
                  className={`w-full ${
                    busquedaAlmacen ? 'pl-2.5 pr-7' : 'pl-7 pr-3'
                  } py-1 bg-slate-950 border border-slate-700 rounded-lg text-[11px] text-white outline-none transition-all`}
                />
                {busquedaAlmacen && (
                  <button
                    type="button"
                    onClick={() => setBusquedaAlmacen('')}
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white cursor-pointer"
                    title="Limpiar búsqueda"
                  >
                    <Icon icon="solar:close-circle-bold" width={13} height={13} className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            {/* Listado de Insumos */}
            <div className="flex-1 min-h-0 overflow-hidden rounded-xl border border-slate-800 bg-slate-900/90 flex flex-col">
              {loadingAlmacen ? (
                <div className="flex items-center justify-center py-10">
                  <div className="inline-block animate-spin rounded-full h-6 w-6 border-b-2 border-emerald-500"></div>
                </div>
              ) : insumosFiltrados.length === 0 ? (
                <div className="text-center py-10 text-slate-500 m-auto">
                  <Icon icon="solar:box-minimalistic-bold-duotone" className="w-8 h-8 mx-auto mb-1.5 opacity-30 text-slate-400" />
                  <p className="text-xs font-bold text-slate-400">No se encontraron productos en el almacén</p>
                </div>
              ) : (
                <>
                  {/* Cards para móvil y tablet */}
                  <div className="lg:hidden overflow-auto flex-1">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 p-2">
                      {insumosPagination.paginatedData.map((item) => {
                        const estado = ESTADO_STOCK_CONFIG[item.estado_stock];
                        const esFrio = item.categoria === ALMACEN_CATEGORIAS.COLD;

                        return (
                          <div
                            key={item.id}
                            className="rounded-xl border border-slate-800 bg-slate-950/60 p-3 space-y-2"
                          >
                            {/* Header de la card */}
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex items-center gap-2 flex-1 min-w-0">
                                <span className={`p-1 rounded-lg shrink-0 text-xs ${
                                  esFrio ? 'bg-sky-500/15 text-sky-400 border border-sky-500/25' : 'bg-amber-500/15 text-amber-400 border border-amber-500/25'
                                }`}>
                                  <Icon icon={esFrio ? 'solar:snowflake-bold' : 'solar:box-bold'} />
                                </span>
                                <div className="min-w-0">
                                  <p className="font-bold text-white text-xs leading-tight truncate">{item.nombre}</p>
                                  {item.notas && (
                                    <p className="text-[9px] text-slate-500 line-clamp-1">{item.notas}</p>
                                  )}
                                </div>
                              </div>
                              <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[9px] font-black border shrink-0 ${estado.bg} ${estado.border} ${estado.text}`}>
                                <Icon icon={estado.icon} className="text-[9px]" />
                                {estado.label}
                              </span>
                            </div>

                            {/* Info principal */}
                            <div className="grid grid-cols-2 gap-2 text-xs">
                              <div>
                                <p className="text-[10px] text-slate-500">Categoría</p>
                                <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[9px] font-bold border ${
                                  esFrio
                                    ? 'bg-sky-950/40 text-sky-300 border-sky-800/50'
                                    : 'bg-amber-950/40 text-amber-300 border-amber-800/50'
                                }`}>
                                  <Icon icon={esFrio ? 'solar:snowflake-bold' : 'solar:box-bold'} className="text-[9px]" />
                                  {esFrio ? 'Frío' : 'Al Tiempo'}
                                </span>
                              </div>
                              <div>
                                <p className="text-[10px] text-slate-500">Ubicación</p>
                                <p className="font-semibold text-slate-400 text-[10px] truncate">{item.ubicacion || '—'}</p>
                              </div>
                              <div>
                                <p className="text-[10px] text-slate-500">Existencia</p>
                                <div className="flex items-baseline gap-1">
                                  <span className="font-black text-white text-sm">{item.stock_actual}</span>
                                  <span className="text-[9px] text-slate-400 font-semibold uppercase">{item.unidad_medida}</span>
                                </div>
                              </div>
                              <div>
                                <p className="text-[10px] text-slate-500">Mínimo</p>
                                <p className="font-semibold text-slate-400">{item.stock_minimo} {item.unidad_medida}</p>
                              </div>
                            </div>

                            {/* Acciones */}
                            <div className="flex gap-1.5 pt-2 border-t border-slate-800">
                              <button
                                onClick={() => {
                                  setModalMovimientoInsumo(item);
                                  setMovInsumoTipo(ALMACEN_MOVIMIENTOS.ENTRY);
                                  setMovInsumoCantidad('');
                                }}
                                className="inline-flex items-center gap-0.5 rounded-lg border border-slate-700 bg-slate-950 px-1.5 py-0.5 text-[9px] font-bold text-slate-200 hover:border-emerald-500 hover:text-emerald-300 transition cursor-pointer flex-1 justify-center"
                              >
                                <Icon icon="solar:refresh-circle-bold" className="text-[9px]" />
                                <span>Mover</span>
                              </button>
                              <button
                                onClick={() => abrirModalEditarInsumo(item)}
                                className="inline-flex items-center gap-0.5 rounded-lg border border-slate-700 bg-slate-950 px-1.5 py-0.5 text-[9px] font-bold text-slate-200 hover:border-emerald-500 hover:text-emerald-300 transition cursor-pointer flex-1 justify-center"
                              >
                                <Icon icon="solar:pen-bold" className="text-[9px]" />
                                <span>Editar</span>
                              </button>
                              <button
                                onClick={() => handleEliminarInsumo(item)}
                                className="inline-flex items-center rounded-lg border border-slate-700 bg-slate-950 p-1.5 text-slate-200 hover:border-rose-500 hover:text-rose-300 transition cursor-pointer"
                              >
                                <Icon icon="solar:trash-bin-trash-bold" className="text-[9px]" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Tabla para desktop */}
                  <div className="hidden lg:block overflow-auto flex-1 rounded-xl border border-slate-800 bg-slate-900/90">
                    <table className="w-full min-w-175 text-left text-xs">
                      <thead className="sticky top-0 z-10 bg-slate-950 text-[9px] uppercase font-bold text-slate-400 tracking-wider">
                        <tr>
                          <th className="px-3 py-2">Insumo / Materia Prima</th>
                          <th className="px-3 py-2">Categoría</th>
                          <th className="px-3 py-2">Existencia</th>
                          <th className="px-3 py-2">Mínimo</th>
                          <th className="px-3 py-2">Ubicación</th>
                          <th className="px-3 py-2">Estado</th>
                          <th className="px-3 py-2 text-right">Acciones</th>
                        </tr>
                      </thead>
                      <tbody>
                        {insumosPagination.paginatedData.map((item) => {
                          const estado = ESTADO_STOCK_CONFIG[item.estado_stock];
                          const esFrio = item.categoria === ALMACEN_CATEGORIAS.COLD;

                          return (
                            <tr key={item.id} className="border-t border-slate-800/60 hover:bg-slate-800/30 transition">
                              {/* Nombre */}
                              <td className="px-3 py-1.5">
                                <div className="flex items-center gap-2">
                                  <span className={`p-1 rounded-lg shrink-0 text-xs ${
                                    esFrio ? 'bg-sky-500/15 text-sky-400 border border-sky-500/25' : 'bg-amber-500/15 text-amber-400 border border-amber-500/25'
                                  }`}>
                                    <Icon icon={esFrio ? 'solar:snowflake-bold' : 'solar:box-bold'} />
                                  </span>
                                  <div>
                                    <p className="font-bold text-white text-xs leading-tight">{item.nombre}</p>
                                    {item.notas && (
                                      <p className="text-[9px] text-slate-500 line-clamp-1">{item.notas}</p>
                                    )}
                                  </div>
                                </div>
                              </td>

                              {/* Categoría */}
                              <td className="px-3 py-1.5">
                                <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[9px] font-bold border ${
                                  esFrio
                                    ? 'bg-sky-950/40 text-sky-300 border-sky-800/50'
                                    : 'bg-amber-950/40 text-amber-300 border-amber-800/50'
                                }`}>
                                  <Icon icon={esFrio ? 'solar:snowflake-bold' : 'solar:box-bold'} className="text-[9px]" />
                                  {esFrio ? 'Frío' : 'Al Tiempo'}
                                </span>
                              </td>

                              {/* Stock */}
                              <td className="px-3 py-1.5">
                                <div className="flex items-baseline gap-1">
                                  <span className="font-black text-white text-sm">{item.stock_actual}</span>
                                  <span className="text-[9px] text-slate-400 font-semibold uppercase">{item.unidad_medida}</span>
                                </div>
                              </td>

                              {/* Mínimo */}
                              <td className="px-3 py-1.5 text-slate-400 text-[11px]">
                                {item.stock_minimo} {item.unidad_medida}
                              </td>

                              {/* Ubicación */}
                              <td className="px-3 py-1.5">
                                <span className="text-slate-400 text-[10px] flex items-center gap-1">
                                  <Icon icon="solar:map-point-linear" className="text-slate-500 shrink-0 text-xs" />
                                  {item.ubicacion || '—'}
                                </span>
                              </td>

                              {/* Estado */}
                              <td className="px-3 py-1.5">
                                <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[9px] font-black border ${estado.bg} ${estado.border} ${estado.text}`}>
                                  <Icon icon={estado.icon} className="text-[9px]" />
                                  {estado.label}
                                </span>
                              </td>

                              {/* Acciones */}
                              <td className="px-3 py-1.5 text-right">
                                <div className="inline-flex items-center justify-end gap-1">
                                  <button
                                    onClick={() => {
                                      setModalMovimientoInsumo(item);
                                      setMovInsumoTipo(ALMACEN_MOVIMIENTOS.ENTRY);
                                      setMovInsumoCantidad('');
                                    }}
                                    title="Entrada / Salida"
                                    className="inline-flex items-center gap-0.5 rounded-lg border border-slate-700 bg-slate-950 px-1.5 py-0.5 text-[9px] font-bold text-slate-200 hover:border-emerald-500 hover:text-emerald-300 transition cursor-pointer"
                                  >
                                    <Icon icon="solar:refresh-circle-bold" className="text-[9px]" />
                                    <span className="hidden sm:inline">Mover</span>
                                  </button>
                                  <button
                                    onClick={() => abrirModalEditarInsumo(item)}
                                    title="Editar"
                                    className="inline-flex items-center gap-0.5 rounded-lg border border-slate-700 bg-slate-950 px-1.5 py-0.5 text-[9px] font-bold text-slate-200 hover:border-emerald-500 hover:text-emerald-300 transition cursor-pointer"
                                  >
                                    <Icon icon="solar:pen-bold" className="text-[9px]" />
                                    <span className="hidden sm:inline">Editar</span>
                                  </button>
                                  <button
                                    onClick={() => handleEliminarInsumo(item)}
                                    title="Eliminar"
                                    className="inline-flex items-center rounded-lg border border-slate-700 bg-slate-950 p-1.5 text-slate-200 hover:border-rose-500 hover:text-rose-300 transition cursor-pointer"
                                  >
                                    <Icon icon="solar:trash-bin-trash-bold" className="text-[9px]" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                  <PaginationControls pagination={insumosPagination} itemLabel="insumos" />
                </>
              )}
            </div>
          </div>
        )}

        {/* ============================================================== */}
        {/* PESTAÑA 2: PRODUCTOS DEL MENÚ (CARTA / POS)                    */}
        {/* ============================================================== */}
        {tabPrincipal === INVENTARIO_ORIGEN.MENU && (
          <div className="flex flex-col flex-1 min-h-0 space-y-2">
            {/* Stats Cards Menú */}
            <div className="grid shrink-0 grid-cols-2 gap-1.5 sm:grid-cols-4 lg:gap-2">
              <div className="bg-slate-900/80 border border-slate-800 rounded-xl p-1.5 lg:p-2">
                <div className="flex items-center gap-1.5 lg:gap-2">
                  <div className="w-7 h-7 rounded-lg bg-slate-800 flex items-center justify-center">
                    <Icon icon="solar:box-bold" className="text-slate-400 text-sm" />
                  </div>
                  <div>
                    <p className="text-[9px] text-slate-400 font-bold">Total Productos Menú</p>
                    <p className="text-sm sm:text-base font-black text-white">{stockStats.total}</p>
                  </div>
                </div>
              </div>
              <div className="bg-rose-950/20 border border-rose-500/30 rounded-xl p-1.5 lg:p-2">
                <div className="flex items-center gap-1.5 lg:gap-2">
                  <div className="w-7 h-7 rounded-lg bg-rose-500/20 flex items-center justify-center">
                    <Icon icon="solar:danger-circle-bold" className="text-rose-400 text-sm" />
                  </div>
                  <div>
                    <p className="text-[9px] text-rose-300 font-bold">Agotados</p>
                    <p className="text-sm sm:text-base font-black text-rose-400">{stockStats.agotado}</p>
                  </div>
                </div>
              </div>
              <div className="bg-amber-950/20 border border-amber-500/30 rounded-xl p-1.5 lg:p-2">
                <div className="flex items-center gap-1.5 lg:gap-2">
                  <div className="w-7 h-7 rounded-lg bg-amber-500/20 flex items-center justify-center">
                    <Icon icon="solar:danger-triangle-bold" className="text-amber-400 text-sm" />
                  </div>
                  <div>
                    <p className="text-[9px] text-amber-300 font-bold">Stock Bajo</p>
                    <p className="text-sm sm:text-base font-black text-amber-400">{stockStats.bajo}</p>
                  </div>
                </div>
              </div>
              <div className="bg-emerald-950/20 border border-emerald-500/30 rounded-xl p-1.5 lg:p-2">
                <div className="flex items-center gap-1.5 lg:gap-2">
                  <div className="w-7 h-7 rounded-lg bg-emerald-500/20 flex items-center justify-center">
                    <Icon icon="solar:check-circle-bold" className="text-emerald-400 text-sm" />
                  </div>
                  <div>
                    <p className="text-[9px] text-emerald-300 font-bold">Disponibles</p>
                    <p className="text-sm sm:text-base font-black text-emerald-400">{stockStats.disponible}</p>
                  </div>
                </div>
              </div>
            </div>

            {/* Botón Agregar Bebida Enbotellada */}
            <div className="flex justify-end">
              <button
                onClick={abrirModalNuevaBebida}
                className="inline-flex items-center gap-0.5 rounded-lg border border-slate-700 bg-slate-950 px-1.5 py-0.5 text-[9px] font-bold text-slate-200 hover:border-cyan-500 hover:text-cyan-300 transition cursor-pointer"
              >
                <Icon icon="solar:cup-hot-bold" className="text-[9px]" />
                <span>+ Nueva Bebida</span>
              </button>
            </div>

            {/* Listado Menú */}
            <div className="flex flex-col flex-1 min-h-0 overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/90 p-2 sm:p-3">
              {loadingMenu ? (
                <div className="flex items-center justify-center py-12">
                  <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-emerald-500"></div>
                </div>
              ) : inventario.length === 0 ? (
                <div className="text-center py-12 text-slate-500 m-auto">
                  <Icon icon="solar:box-bold" className="w-12 h-12 mx-auto mb-2 opacity-30" />
                  <p className="text-xs font-bold text-slate-400">No hay productos en inventario de menú</p>
                </div>
              ) : (
                <>
                  {/* Cards para móvil y tablet */}
                  <div className="lg:hidden overflow-auto flex-1">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 p-2">
                      {platillosPagination.paginatedData.map((item) => {
                        const estadoConfig = ESTADO_STOCK_CONFIG[item.estado_stock];
                        return (
                          <div
                            key={item.id}
                            className="rounded-xl border border-slate-800 bg-slate-950/60 p-3 space-y-2"
                          >
                            {/* Header de la card */}
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex-1 min-w-0">
                                <p className="font-bold text-white text-sm truncate">{item.producto_nombre}</p>
                                <p className="text-[10px] text-slate-500">{item.codigo} · {item.categoria_nombre}</p>
                              </div>
                              <span className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[9px] font-bold shrink-0 ${estadoConfig.bg} ${estadoConfig.border} ${estadoConfig.text}`}>
                                <Icon icon={estadoConfig.icon} />
                                {estadoConfig.label}
                              </span>
                            </div>

                            {/* Info principal */}
                            <div className="grid grid-cols-2 gap-2 text-xs">
                              <div>
                                <p className="text-[10px] text-slate-500">Área</p>
                                <p className="font-semibold text-slate-300 capitalize">{item.area}</p>
                              </div>
                              <div>
                                <p className="text-[10px] text-slate-500">Precio</p>
                                <button
                                  type="button"
                                  onClick={() => abrirModalEditarPrecio(item)}
                                  className="inline-flex items-center gap-1 font-semibold text-emerald-300 hover:text-emerald-200 cursor-pointer"
                                  title="Editar precio"
                                >
                                  <span>${item.precio.toFixed(2)}</span>
                                  <Icon icon="solar:pen-bold" className="text-[10px] text-emerald-400" />
                                </button>
                              </div>
                              <div>
                                <p className="text-[10px] text-slate-500">Existencia</p>
                                <p className={`font-bold ${item.existencia_actual === 0 ? 'text-rose-400' : 'text-white'}`}>{item.existencia_actual}</p>
                              </div>
                              <div>
                                <p className="text-[10px] text-slate-500">Mínimo</p>
                                <p className="font-semibold text-slate-400">{item.existencia_minima}</p>
                              </div>
                            </div>

                            {/* Acciones */}
                            <div className="flex flex-wrap gap-1.5 pt-2 border-t border-slate-800">
                              <button
                                onClick={() => { setModalRestock(item); setCantidad(''); setMotivo(''); }}
                                className="inline-flex items-center gap-0.5 rounded-lg border border-slate-700 bg-slate-950 px-1.5 py-0.5 text-[9px] font-bold text-slate-200 hover:border-emerald-500 hover:text-emerald-300 transition cursor-pointer flex-1 justify-center"
                              >
                                <Icon icon="solar:add-circle-bold" className="text-[9px]" />
                                <span>Restock</span>
                              </button>
                              <button
                                onClick={() => { setModalAjuste(item); setCantidad(''); setMotivo(''); setTipoAjuste(INVENTARIO_TIPOS.WASTE_EXIT); }}
                                className="inline-flex items-center gap-0.5 rounded-lg border border-slate-700 bg-slate-950 px-1.5 py-0.5 text-[9px] font-bold text-slate-200 hover:border-amber-500 hover:text-amber-300 transition cursor-pointer flex-1 justify-center"
                              >
                                <Icon icon="solar:settings-bold" className="text-[9px]" />
                                <span>Ajustar</span>
                              </button>
                              <button
                                onClick={() => abrirModalEditarPrecio(item)}
                                className="inline-flex items-center gap-1 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border border-amber-500/30 px-2 py-1.5 text-[10px] font-bold transition cursor-pointer flex-1 justify-center"
                                title="Editar precio"
                              >
                                <Icon icon="solar:tag-price-bold" />
                                <span>Precio</span>
                              </button>
                              {item.existencia_actual === 0 && (
                                <button
                                  onClick={() => handleEliminarProducto(item)}
                                  className="inline-flex items-center gap-1 rounded-lg bg-rose-950/30 hover:bg-rose-900/50 border border-rose-900/60 px-2 py-1.5 text-[10px] font-bold text-rose-400 transition cursor-pointer"
                                >
                                  <Icon icon="solar:trash-bin-trash-bold" />
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Tabla para desktop */}
                  <div className="hidden lg:block overflow-auto flex-1 rounded-xl border border-slate-800 bg-slate-900/90">
                    <table className="w-full min-w-200 text-left text-xs">
                      <thead className="sticky top-0 z-10 bg-slate-950 text-[9px] uppercase font-bold text-slate-400">
                        <tr>
                          <th className="px-3 py-2">Producto</th>
                          <th className="px-3 py-2">Área</th>
                          <th className="px-3 py-2">Existencia</th>
                          <th className="px-3 py-2">Mínimo</th>
                          <th className="px-3 py-2">Precio</th>
                          <th className="px-3 py-2">Estado</th>
                          <th className="px-3 py-2 text-right">Acciones</th>
                        </tr>
                      </thead>
                      <tbody>
                        {platillosPagination.paginatedData.map((item) => {
                          const estadoConfig = ESTADO_STOCK_CONFIG[item.estado_stock];
                          return (
                            <tr key={item.id} className="border-t border-slate-800 hover:bg-slate-800/30 transition">
                              <td className="px-3 py-2">
                                <p className="font-bold text-white">{item.producto_nombre}</p>
                                <p className="text-[10px] text-slate-500">{item.codigo} · {item.categoria_nombre}</p>
                              </td>
                              <td className="px-3 py-2 capitalize text-slate-300">{item.area}</td>
                              <td className="px-3 py-2 font-bold text-white">{item.existencia_actual}</td>
                              <td className="px-3 py-2 text-slate-400">{item.existencia_minima}</td>
                              <td className="px-3 py-2">
                                <button
                                  type="button"
                                  onClick={() => abrirModalEditarPrecio(item)}
                                  className="group inline-flex items-center gap-1.5 font-semibold text-emerald-300 hover:text-emerald-200 bg-emerald-950/40 hover:bg-emerald-900/60 border border-emerald-800/50 hover:border-emerald-600/60 px-2 py-1 rounded-lg transition cursor-pointer"
                                  title="Haz clic para modificar precio"
                                >
                                  <span>${item.precio.toFixed(2)}</span>
                                  <Icon icon="solar:pen-bold" className="text-[11px] text-emerald-400 opacity-60 group-hover:opacity-100 transition" />
                                </button>
                              </td>
                              <td className="px-3 py-2">
                                <span className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-[10px] font-bold ${estadoConfig.bg} ${estadoConfig.border} ${estadoConfig.text}`}>
                                  <Icon icon={estadoConfig.icon} />
                                  {estadoConfig.label}
                                </span>
                              </td>
                              <td className="px-3 py-2">
                                <div className="flex justify-end gap-1.5">
                                  <button
                                    onClick={() => { setModalRestock(item); setCantidad(''); setMotivo(''); }}
                                    className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-2 py-1 text-[10px] font-bold text-white hover:bg-emerald-500 transition cursor-pointer"
                                  >
                                    <Icon icon="solar:add-circle-bold" />
                                    <span>Restock</span>
                                  </button>
                                  <button
                                    onClick={() => { setModalAjuste(item); setCantidad(''); setMotivo(''); setTipoAjuste(INVENTARIO_TIPOS.WASTE_EXIT); }}
                                    className="inline-flex items-center gap-1 rounded-xl bg-slate-800 hover:bg-slate-700 px-2 py-1 text-[10px] font-bold text-slate-300 transition cursor-pointer border border-slate-700"
                                  >
                                    <Icon icon="solar:settings-bold" />
                                    <span>Ajustar</span>
                                  </button>
                                  <button
                                    onClick={() => abrirModalEditarPrecio(item)}
                                    title="Modificar precio de venta"
                                    className="inline-flex items-center gap-1 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border border-amber-500/30 px-2 py-1 text-[10px] font-bold transition cursor-pointer"
                                  >
                                    <Icon icon="solar:tag-price-bold" />
                                    <span>Precio</span>
                                  </button>
                                  {item.existencia_actual === 0 && (
                                    <button
                                      onClick={() => handleEliminarProducto(item)}
                                      title="Eliminar producto (solo con stock 0)"
                                      className="inline-flex items-center gap-1 rounded-xl bg-rose-950/30 hover:bg-rose-900/50 border border-rose-900/60 px-2 py-1 text-[10px] font-bold text-rose-400 transition cursor-pointer"
                                    >
                                      <Icon icon="solar:trash-bin-trash-bold" />
                                      <span>Eliminar</span>
                                    </button>
                                  )}
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                  <PaginationControls pagination={platillosPagination} itemLabel="platillos" />
                </>
              )}
            </div>
          </div>
        )}

        {/* ============================================================== */}
        {/* PESTAÑA 3: MOVIMIENTOS HISTÓRICOS                              */}
        {/* ============================================================== */}
        {tabPrincipal === 'movimientos' && (
          <div className="flex flex-col flex-1 min-h-0 overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/90 p-2 sm:p-3">
            {/* Barra de Filtros de Movimientos */}
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
              <div className="flex items-center gap-1.5 p-0.5 rounded-xl bg-slate-950 border border-slate-800">
                <button
                  type="button"
                  onClick={() => setFiltroMovimientos('todos')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
                    filtroMovimientos === 'todos'
                      ? 'bg-purple-600 text-white shadow-md shadow-purple-950'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Icon icon="solar:history-bold" className="w-3.5 h-3.5" />
                  <span>Todos ({movimientosSeguros.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setFiltroMovimientos(INVENTARIO_ORIGEN.ALMACEN)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
                    filtroMovimientos === INVENTARIO_ORIGEN.ALMACEN
                      ? 'bg-emerald-600 text-white shadow-md shadow-emerald-950'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Icon icon="solar:shop-2-bold" className="w-3.5 h-3.5" />
                  <span>Almacén General ({movimientosSeguros.filter((m) => m.origen === INVENTARIO_ORIGEN.ALMACEN).length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setFiltroMovimientos(INVENTARIO_ORIGEN.MENU)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
                    filtroMovimientos === INVENTARIO_ORIGEN.MENU
                      ? 'bg-blue-600 text-white shadow-md shadow-blue-950'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <Icon icon="solar:chef-hat-bold" className="w-3.5 h-3.5" />
                  <span>Menú / Venta ({movimientosSeguros.filter((m) => m.origen === INVENTARIO_ORIGEN.MENU).length})</span>
                </button>
              </div>

              <button
                type="button"
                onClick={cargarMovimientos}
                className="px-2 py-1 rounded-lg border border-slate-800 bg-slate-800/60 hover:bg-slate-700 text-slate-300 text-xs font-bold transition cursor-pointer flex items-center gap-1"
                title="Actualizar movimientos"
              >
                <Icon icon="solar:restart-bold" className="w-3.5 h-3.5 text-purple-400" />
                <span className="hidden sm:inline">Refrescar</span>
              </button>
            </div>

            {movimientosFiltrados.length === 0 ? (
              <div className="text-center py-12 text-slate-500 m-auto">
                <Icon icon="solar:clock-circle-bold" className="w-12 h-12 mx-auto mb-2 opacity-30" />
                <p className="text-xs font-bold text-slate-400">No hay movimientos registrados</p>
                <p className="text-[11px] text-slate-500 mt-1">
                  {filtroMovimientos === INVENTARIO_ORIGEN.ALMACEN
                    ? 'Usa el botón "Mover" en los insumos del almacén para registrar entradas o salidas.'
                    : 'Los movimientos aparecerán aquí conforme se registren compras, salidas a cocina o ventas.'}
                </p>
              </div>
            ) : (
              <>
                {/* Cards para móvil y tablet */}
                <div className="lg:hidden rounded-xl border border-slate-800 bg-slate-900/90 overflow-y-auto">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 p-2">
                    {movimientosPagination.paginatedData.map((m) => {
                      const tipoConfig = TIPO_MOVIMIENTO_CONFIG[m.tipo_movimiento] || {
                        label: m.tipo_movimiento,
                        bg: 'bg-slate-800 border-slate-700',
                        text: 'text-slate-300',
                        icon: 'solar:info-circle-bold',
                      };
                      const fecha = new Date(m.fecha);
                      const esEntrada = m.tipo_movimiento === ALMACEN_MOVIMIENTOS.ENTRY;
                      return (
                        <div
                          key={`${m.origen || 'mov'}-${m.id}`}
                          className="rounded-xl border border-slate-800 bg-slate-950/60 p-3 space-y-2 shadow-sm"
                        >
                          {/* Header de la card */}
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-1.5 mb-0.5">
                                <span
                                  className={`px-1.5 py-0.2 rounded text-[9px] font-black uppercase ${
                                    m.origen === INVENTARIO_ORIGEN.ALMACEN
                                      ? 'bg-emerald-950 text-emerald-400 border border-emerald-500/30'
                                      : 'bg-purple-950 text-purple-400 border border-purple-500/30'
                                  }`}
                                >
                                  {m.origen === INVENTARIO_ORIGEN.ALMACEN ? 'Almacén' : 'Menú'}
                                </span>
                                {m.codigo && (
                                  <span className="text-[10px] text-slate-400 font-bold">{m.codigo}</span>
                                )}
                              </div>
                              <p className="font-extrabold text-white text-sm truncate">{m.producto_nombre}</p>
                            </div>
                            <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold shrink-0 border ${tipoConfig.bg} ${tipoConfig.text}`}>
                              <Icon icon={tipoConfig.icon} />
                              {tipoConfig.label}
                            </span>
                          </div>

                          {/* Info principal */}
                          <div className="grid grid-cols-2 gap-2 text-xs pt-1 border-t border-slate-900">
                            <div>
                              <p className="text-[10px] text-slate-500">Fecha y Hora</p>
                              <p className="font-semibold text-slate-300 text-[10px]">{fecha.toLocaleDateString()}</p>
                              <p className="text-[9px] text-slate-500">{fecha.toLocaleTimeString()}</p>
                            </div>
                            <div>
                              <p className="text-[10px] text-slate-500">Cantidad</p>
                              <p className={`font-black text-sm ${esEntrada ? 'text-emerald-400' : 'text-rose-400'}`}>
                                {esEntrada ? '+' : '-'}{m.cantidad} {m.unidad_medida || 'unidades'}
                              </p>
                            </div>
                          </div>

                          {/* Motivo */}
                          {m.motivo && (
                            <div className="pt-1.5 border-t border-slate-900">
                              <p className="text-[10px] text-slate-500">Motivo</p>
                              <p className="font-semibold text-slate-300 text-[10px]">{m.motivo}</p>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Tabla para desktop */}
                <div className="hidden lg:block rounded-xl border border-slate-800 bg-slate-900/90 overflow-y-auto">
                  <table className="w-full min-w-175 text-left text-xs">
                    <thead className="sticky top-0 z-10 bg-slate-950 text-[9px] uppercase font-bold text-slate-400">
                      <tr>
                        <th className="px-3 py-2">Fecha y Hora</th>
                        <th className="px-3 py-2">Origen</th>
                        <th className="px-3 py-2">Insumo / Producto</th>
                        <th className="px-3 py-2">Tipo de Movimiento</th>
                        <th className="px-3 py-2">Cantidad</th>
                        <th className="px-3 py-2">Motivo</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60">
                      {movimientosPagination.paginatedData.map((m) => {
                        const tipoConfig = TIPO_MOVIMIENTO_CONFIG[m.tipo_movimiento] || {
                          label: m.tipo_movimiento,
                          bg: 'bg-slate-800 border-slate-700',
                          text: 'text-slate-300',
                          icon: 'solar:info-circle-bold',
                        };
                        const esEntrada = m.tipo_movimiento === ALMACEN_MOVIMIENTOS.ENTRY;
                        return (
                          <tr key={`${m.origen || 'mov'}-${m.id}`} className="hover:bg-slate-800/30 transition">
                            <td className="px-3 py-2 text-slate-400 text-[10px] whitespace-nowrap">
                              {new Date(m.fecha).toLocaleString()}
                            </td>
                            <td className="px-3 py-2 whitespace-nowrap">
                              <span
                                className={`px-2 py-0.5 rounded-md text-[9px] font-black uppercase ${
                                  m.origen === INVENTARIO_ORIGEN.ALMACEN
                                    ? 'bg-emerald-950 text-emerald-400 border border-emerald-500/30'
                                    : 'bg-purple-950 text-purple-400 border border-purple-500/30'
                                }`}
                              >
                                {m.origen === INVENTARIO_ORIGEN.ALMACEN ? 'Almacén General' : 'Platillos / Menú'}
                              </span>
                            </td>
                            <td className="px-3 py-2 font-bold text-white">
                              {m.producto_nombre}{' '}
                              {m.codigo && <span className="text-[10px] text-slate-500">({m.codigo})</span>}
                            </td>
                            <td className="px-3 py-2 whitespace-nowrap">
                              <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold border ${tipoConfig.bg} ${tipoConfig.text}`}>
                                <Icon icon={tipoConfig.icon} />
                                {tipoConfig.label}
                              </span>
                            </td>
                            <td className={`px-3 py-2 font-black whitespace-nowrap ${esEntrada ? 'text-emerald-400' : 'text-rose-400'}`}>
                              {esEntrada ? '+' : '-'}{m.cantidad} {m.unidad_medida || 'unidades'}
                            </td>
                            <td className="px-3 py-2 text-slate-400 text-[11px]">{m.motivo || '—'}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <PaginationControls pagination={movimientosPagination} itemLabel="movimientos" />
              </>
            )}
          </div>
        )}
      </main>

      {/* ============================================================== */}
      {/* MODAL CREAR / EDITAR INSUMO DE ALMACÉN                         */}
      {/* ============================================================== */}
      {modalInsumoAbierto && (
        <div
          className="fixed inset-0 z-100 flex items-center justify-center bg-black/80 backdrop-blur-sm p-3 sm:p-5 overflow-y-auto"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setModalInsumoAbierto(false);
          }}
        >
          <div className="bg-slate-900 border border-slate-700 rounded-3xl max-w-lg w-full p-4 sm:p-6 shadow-2xl text-white flex flex-col">
            {/* Header */}
            <div className="flex items-center justify-between pb-3 border-b border-slate-800 mb-4">
              <div className="flex items-center gap-2.5">
                <span className={`p-2 rounded-2xl text-lg ${
                  formInsumo.categoria === ALMACEN_CATEGORIAS.COLD ? 'bg-sky-500/20 text-sky-400 border border-sky-500/30' : 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                }`}>
                  <Icon icon={formInsumo.categoria === ALMACEN_CATEGORIAS.COLD ? 'solar:snowflake-bold' : 'solar:box-bold'} />
                </span>
                <div>
                  <h3 className="text-base sm:text-lg font-black text-white">
                    {insumoEditando ? 'Modificar Insumo' : 'Registrar Nuevo Insumo'}
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    Almacén de materia prima (cajas, kilos, unidades)
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setModalInsumoAbierto(false)}
                className="rounded-xl p-1 text-slate-400 hover:bg-slate-800 hover:text-white transition"
              >
                <Icon icon="solar:close-circle-bold" className="text-2xl" />
              </button>
            </div>

            {/* Formulario */}
            <form onSubmit={handleGuardarInsumo} className="space-y-3">
              {/* Tipo de Almacenamiento */}
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1.5">Tipo de Almacenamiento *</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setFormInsumo({ ...formInsumo, categoria: ALMACEN_CATEGORIAS.COLD })}
                    className={`py-2 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-2 transition cursor-pointer ${
                      formInsumo.categoria === ALMACEN_CATEGORIAS.COLD
                        ? 'bg-blue-500 border-blue-500 text-white shadow-md shadow-blue-950'
                        : 'bg-slate-950/60 border-slate-700 text-slate-400 hover:text-white'
                    }`}
                  >
                    <Icon icon="solar:snowflake-bold" className="text-base" />
                    <span>❄️ Frío / Congelador</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setFormInsumo({ ...formInsumo, categoria: ALMACEN_CATEGORIAS.ROOM_TEMP })}
                    className={`py-2 px-3 rounded-xl border text-xs font-bold flex items-center justify-center gap-2 transition cursor-pointer ${
                      formInsumo.categoria === ALMACEN_CATEGORIAS.ROOM_TEMP
                        ? 'bg-amber-600 border-amber-500 text-white shadow-md shadow-amber-950'
                        : 'bg-slate-950/60 border-slate-700 text-slate-400 hover:text-white'
                    }`}
                  >
                    <Icon icon="solar:box-bold" className="text-base" />
                    <span>📦 Al Tiempo / Secos</span>
                  </button>
                </div>
              </div>

              {/* Nombre del Producto */}
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">
                  Nombre del Insumo / Producto *
                </label>
                <input
                  type="text"
                  value={formInsumo.nombre}
                  onChange={(e) => {
                    setFormInsumo({ ...formInsumo, nombre: e.target.value });
                    validateFieldInsumo('nombre', e.target.value);
                  }}
                  placeholder={
                    formInsumo.categoria === ALMACEN_CATEGORIAS.COLD
                      ? 'Ej. Cajas de Camarones 16/20, Kilos de Pescado Robalo, Carne para Ceviche...'
                      : 'Ej. Cajas de Leche Carnation, Cajas de Mayonesa McCormick, Clamatos 1L...'
                  }
                  className={`w-full rounded-xl border bg-slate-950 px-3 py-2 text-xs sm:text-sm text-white outline-none transition-colors ${
                    fieldErrorsInsumo.nombre
                      ? 'border-rose-500'
                      : formInsumo.nombre.trim()
                      ? 'border-blue-500'
                      : 'border-emerald-500'
                  }`}
                />
                {fieldErrorsInsumo.nombre && (
                  <p className="text-[10px] text-rose-400 mt-1">{fieldErrorsInsumo.nombre}</p>
                )}
              </div>

              {/* Unidad de Medida, Stock Actual y Mínimo */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">Unidad de Medida *</label>
                  <SelectSearchCreate
                    size="md"
                    multiple={false}
                    allowCreate={true}
                    createLabelPrefix="Usar unidad"
                    themeColor="sky"
                    value={formInsumo.unidad_medida}
                    onChange={(val) => setFormInsumo({ ...formInsumo, unidad_medida: String(val) })}
                    className="border-blue-500!"
                    options={[
                      { value: 'cajas', label: 'Cajas' },
                      { value: 'kilos', label: 'Kilos (kg)' },
                      { value: 'litros', label: 'Litros (L)' },
                      { value: 'piezas', label: 'Piezas / Unidades' },
                      { value: 'paquetes', label: 'Paquetes' },
                      { value: 'botes', label: 'Botes / Galones' },
                      { value: 'latas', label: 'Latas' },
                    ]}
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">Stock Actual</label>
                  <input
                    type="number"
                    step="any"
                    min="0"
                    value={formInsumo.stock_actual}
                    onChange={(e) => {
                      setFormInsumo({ ...formInsumo, stock_actual: e.target.value });
                      validateFieldInsumo('stock_actual', e.target.value);
                    }}
                    placeholder="0"
                    className={`w-full rounded-xl border bg-slate-950 px-3 py-2 text-xs text-white outline-none transition-colors ${
                      fieldErrorsInsumo.stock_actual
                        ? 'border-rose-500'
                        : formInsumo.stock_actual.trim()
                        ? 'border-blue-500'
                        : 'border-emerald-500'
                    }`}
                  />
                  {fieldErrorsInsumo.stock_actual && (
                    <p className="text-[10px] text-rose-400 mt-1">{fieldErrorsInsumo.stock_actual}</p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">Alerta Mínima</label>
                  <input
                    type="number"
                    step="any"
                    min="1"
                    value={formInsumo.stock_minimo}
                    onChange={(e) => {
                      setFormInsumo({ ...formInsumo, stock_minimo: e.target.value });
                      validateFieldInsumo('stock_minimo', e.target.value);
                    }}
                    placeholder="2"
                    className={`w-full rounded-xl border bg-slate-950 px-3 py-2 text-xs text-white outline-none transition-colors ${
                      fieldErrorsInsumo.stock_minimo
                        ? 'border-rose-500'
                        : formInsumo.stock_minimo.trim()
                        ? 'border-blue-500'
                        : 'border-emerald-500'
                    }`}
                  />
                  {fieldErrorsInsumo.stock_minimo && (
                    <p className="text-[10px] text-rose-400 mt-1">{fieldErrorsInsumo.stock_minimo}</p>
                  )}
                </div>
              </div>

              {/* Ubicación y Costo Estimado */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">Ubicación Física</label>
                  <input
                    type="text"
                    value={formInsumo.ubicacion}
                    onChange={(e) => {
                      setFormInsumo({ ...formInsumo, ubicacion: e.target.value });
                      validateFieldInsumo('ubicacion', e.target.value);
                    }}
                    placeholder={formInsumo.categoria === ALMACEN_CATEGORIAS.COLD ? 'Ej. Congelador 1 - Charola 2' : 'Ej. Almacén Secos - Estante A'}
                    className={`w-full rounded-xl border bg-slate-950 px-3 py-2 text-xs text-white outline-none transition-colors ${
                      fieldErrorsInsumo.ubicacion
                        ? 'border-rose-500'
                        : formInsumo.ubicacion.trim()
                        ? 'border-blue-500'
                        : 'border-emerald-500'
                    }`}
                  />
                  {fieldErrorsInsumo.ubicacion && (
                    <p className="text-[10px] text-rose-400 mt-1">{fieldErrorsInsumo.ubicacion}</p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1">Costo Unitario Aprox ($ MXN)</label>
                  <input
                    type="number"
                    step="any"
                    min="0"
                    value={formInsumo.costo_unitario}
                    onChange={(e) => {
                      setFormInsumo({ ...formInsumo, costo_unitario: e.target.value });
                      validateFieldInsumo('costo_unitario', e.target.value);
                    }}
                    placeholder="0.00"
                    className={`w-full rounded-xl border bg-slate-950 px-3 py-2 text-xs text-white outline-none transition-colors ${
                      fieldErrorsInsumo.costo_unitario
                        ? 'border-rose-500'
                        : formInsumo.costo_unitario.trim()
                        ? 'border-blue-500'
                        : 'border-emerald-500'
                    }`}
                  />
                  {fieldErrorsInsumo.costo_unitario && (
                    <p className="text-[10px] text-rose-400 mt-1">{fieldErrorsInsumo.costo_unitario}</p>
                  )}
                </div>
              </div>

              {/* Notas */}
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">Notas u Observaciones</label>
                <textarea
                  rows={2}
                  value={formInsumo.notas}
                  onChange={(e) => {
                    setFormInsumo({ ...formInsumo, notas: e.target.value });
                    validateFieldInsumo('notas', e.target.value);
                  }}
                  placeholder="Proveedor, marca preferida, instrucciones de conservación..."
                  className={`w-full rounded-xl border bg-slate-950 px-3 py-2 text-xs text-white outline-none transition-colors resize-none ${
                    fieldErrorsInsumo.notas
                      ? 'border-rose-500'
                      : formInsumo.notas.trim()
                      ? 'border-blue-500'
                      : 'border-emerald-500'
                  }`}
                />
                {fieldErrorsInsumo.notas && (
                  <p className="text-[10px] text-rose-400 mt-1">{fieldErrorsInsumo.notas}</p>
                )}
              </div>

              {/* Footer Botones */}
              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setModalInsumoAbierto(false)}
                  className="rounded-xl border border-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-300 hover:bg-rose-600 hover:border-rose-500 hover:text-white transition cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-emerald-600 hover:bg-emerald-500 px-4 py-2 text-xs font-bold text-white transition cursor-pointer shadow-md shadow-emerald-950/50 flex items-center gap-1.5"
                >
                  <Icon icon="solar:check-circle-bold" className="text-sm" />
                  <span>{insumoEditando ? 'Guardar Cambios' : 'Registrar en Almacén'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODAL MOVIMIENTO RÁPIDO DE INSUMO (+ Entrada / - Salida)       */}
      {/* ============================================================== */}
      {modalMovimientoInsumo && (
        <div
          className="fixed inset-0 z-100 flex items-center justify-center bg-black/80 backdrop-blur-sm p-3 sm:p-5 overflow-y-auto"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setModalMovimientoInsumo(null);
          }}
        >
          <div className="bg-slate-900 border border-slate-700 rounded-3xl max-w-sm w-full p-4 sm:p-5 shadow-2xl text-white">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800 mb-3">
              <div>
                <h4 className="font-extrabold text-sm text-white">Mover Stock de Insumo</h4>
                <p className="text-[11px] text-emerald-400 font-bold">{modalMovimientoInsumo.nombre}</p>
                <p className="text-[10px] text-slate-400 mt-0.5">
                  Stock actual: {modalMovimientoInsumo.stock_actual} {modalMovimientoInsumo.unidad_medida}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalMovimientoInsumo(null)}
                className="rounded-xl p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <Icon icon="solar:close-circle-bold" className="text-xl" />
              </button>
            </div>

            <form onSubmit={handleRegistrarMovimientoInsumo} className="space-y-3">
              <div>
                <label className="text-xs font-bold text-slate-300 mb-1.5 block">Tipo de Movimiento</label>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setMovInsumoTipo(ALMACEN_MOVIMIENTOS.ENTRY)}
                    className={`py-1.5 px-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                      movInsumoTipo === ALMACEN_MOVIMIENTOS.ENTRY
                        ? 'bg-emerald-600 text-white shadow-md shadow-emerald-950'
                        : 'bg-slate-950 border border-slate-800 text-slate-400'
                    }`}
                  >
                    <Icon icon="solar:arrow-down-bold" />
                    <span>+ Entrada (Compra)</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setMovInsumoTipo(ALMACEN_MOVIMIENTOS.EXIT)}
                    className={`py-1.5 px-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                      movInsumoTipo === ALMACEN_MOVIMIENTOS.EXIT
                        ? 'bg-sky-600 text-white shadow-md shadow-sky-950'
                        : 'bg-slate-950 border border-slate-800 text-slate-400'
                    }`}
                  >
                    <Icon icon="solar:arrow-up-bold" />
                    <span>- Salida (Cocina)</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setMovInsumoTipo(ALMACEN_MOVIMIENTOS.WASTE)}
                    className={`py-1.5 px-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                      movInsumoTipo === ALMACEN_MOVIMIENTOS.WASTE
                        ? 'bg-rose-600 text-white shadow-md shadow-rose-950'
                        : 'bg-slate-950 border border-slate-800 text-slate-400'
                    }`}
                  >
                    <Icon icon="solar:danger-triangle-bold" />
                    <span>Merma / Daño</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setMovInsumoTipo(ALMACEN_MOVIMIENTOS.ADJUSTMENT)}
                    className={`py-1.5 px-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                      movInsumoTipo === ALMACEN_MOVIMIENTOS.ADJUSTMENT
                        ? 'bg-amber-600 text-white shadow-md shadow-amber-950'
                        : 'bg-slate-950 border border-slate-800 text-slate-400'
                    }`}
                  >
                    <Icon icon="solar:settings-bold" />
                    <span>Fijar Conteo</span>
                  </button>
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-300 mb-1 block">
                  {movInsumoTipo === ALMACEN_MOVIMIENTOS.ADJUSTMENT ? 'Nuevo Total en Almacén' : 'Cantidad a Mover'} ({modalMovimientoInsumo.unidad_medida})
                </label>
                <input
                  type="number"
                  step="any"
                  min="0"
                  value={movInsumoCantidad}
                  onChange={(e) => setMovInsumoCantidad(e.target.value)}
                  placeholder={`Ej. 5 ${modalMovimientoInsumo.unidad_medida}`}
                  className="w-full rounded-xl border bg-slate-950 px-3 py-2 text-xs text-white outline-none focus:border-emerald-500 font-bold"
                />
              </div>

              <div className="flex gap-2 pt-2 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setModalMovimientoInsumo(null)}
                  className="flex-1 py-2 rounded-xl border border-slate-700 bg-slate-800 text-slate-300 font-bold text-xs hover:bg-rose-600 hover:border-rose-500 hover:text-white transition cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={!movInsumoCantidad}
                  className="flex-1 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white font-black text-xs transition shadow-md shadow-emerald-950 cursor-pointer"
                >
                  Aplicar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ============================================================== */}
      {/* MODALES ANTIGUOS MENÚ (Restock y Ajuste de platillos directos) */}
      {/* ============================================================== */}
      {modalRestock && (
        <div className="fixed inset-0 z-100 flex items-center justify-center bg-black/80 backdrop-blur-sm p-3 sm:p-5 overflow-y-auto">
          <div className="bg-slate-900 border border-slate-700 rounded-3xl max-w-sm w-full p-4 sm:p-5 shadow-2xl text-white">
            <div className="flex items-center gap-2 mb-3">
              <div className="w-8 h-8 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
                <Icon icon="solar:add-circle-bold" className="text-lg" />
              </div>
              <div>
                <h4 className="font-extrabold text-sm text-white">Restock: {modalRestock.producto_nombre}</h4>
                <p className="text-[10px] text-slate-400">Stock actual: {modalRestock.existencia_actual}</p>
              </div>
            </div>

            <div className="space-y-3 mb-3">
              <div>
                <label className="text-xs font-bold text-slate-400 mb-1 block">Cantidad a agregar</label>
                <input
                  type="number"
                  value={cantidad}
                  onChange={(e) => setCantidad(e.target.value)}
                  min="1"
                  className="w-full px-3 py-2 bg-slate-950 border rounded-xl text-xs text-white focus:outline-none focus:border-emerald-500 font-medium"
                  placeholder="Cantidad"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-400 mb-1 block">Motivo (opcional)</label>
                <input
                  type="text"
                  value={motivo}
                  onChange={(e) => setMotivo(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-xs placeholder-slate-500 focus:outline-none font-medium"
                  placeholder="Ej: Compra mensual, reposición..."
                />
              </div>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setModalRestock(null)}
                className="flex-1 py-2 rounded-xl border border-slate-700 bg-slate-800 text-slate-300 font-bold text-xs hover:bg-rose-600 hover:border-rose-500 hover:text-white transition cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleRestock}
                disabled={!cantidad}
                className="flex-1 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 text-white font-extrabold text-xs transition shadow-md shadow-emerald-950 cursor-pointer"
              >
                Agregar Stock
              </button>
            </div>
          </div>
        </div>
      )}

      {modalAjuste && (
        <div className="fixed inset-0 z-100 flex items-center justify-center bg-black/80 backdrop-blur-sm p-3 sm:p-5 overflow-y-auto">
          <div className="bg-slate-900 border border-slate-700 rounded-3xl max-w-sm w-full p-4 sm:p-5 shadow-2xl text-white">
            <div className="flex items-center gap-2 mb-3">
              <div className="w-8 h-8 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400">
                <Icon icon="solar:settings-bold" className="text-lg" />
              </div>
              <div>
                <h4 className="font-extrabold text-sm text-white">Ajustar: {modalAjuste.producto_nombre}</h4>
                <p className="text-[10px] text-slate-400">Stock actual: {modalAjuste.existencia_actual}</p>
              </div>
            </div>

            <div className="space-y-3 mb-3">
              <div>
                <label className="text-xs font-bold text-slate-400 mb-1 block">Tipo de ajuste</label>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => setTipoAjuste(INVENTARIO_TIPOS.WASTE_EXIT)}
                    className={`flex-1 py-1.5 rounded-xl font-bold text-xs transition cursor-pointer ${
                      tipoAjuste === INVENTARIO_TIPOS.WASTE_EXIT
                        ? 'bg-rose-600 text-white shadow-md shadow-rose-950'
                        : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                    }`}
                  >
                    Merma
                  </button>
                  <button
                    type="button"
                    onClick={() => setTipoAjuste(ALMACEN_MOVIMIENTOS.ADJUSTMENT)}
                    className={`flex-1 py-1.5 rounded-xl font-bold text-xs transition cursor-pointer ${
                      tipoAjuste === ALMACEN_MOVIMIENTOS.ADJUSTMENT
                        ? 'bg-amber-600 text-white shadow-md shadow-amber-950'
                        : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                    }`}
                  >
                    Ajuste Manual
                  </button>
                </div>
              </div>
              <div>
                <label className="text-xs font-bold text-slate-400 mb-1 block">Cantidad</label>
                <input
                  type="number"
                  value={cantidad}
                  onChange={(e) => setCantidad(e.target.value)}
                  min="1"
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-xs placeholder-slate-500 focus:outline-none font-medium"
                  placeholder="Cantidad"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-400 mb-1 block">Motivo</label>
                <input
                  type="text"
                  value={motivo}
                  onChange={(e) => setMotivo(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-950 border rounded-xl text-xs text-white focus:outline-none focus:border-amber-500 font-medium"
                  placeholder="Ej: Producto dañado, error de conteo..."
                />
              </div>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setModalAjuste(null)}
                className="flex-1 py-2 rounded-xl border border-slate-700 bg-slate-800 text-slate-300 font-bold text-xs hover:bg-rose-600 hover:border-rose-500 hover:text-white transition cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleAjuste}
                disabled={!cantidad || !motivo}
                className="flex-1 py-2 rounded-xl bg-amber-600 hover:bg-amber-500 disabled:opacity-40 text-white font-extrabold text-xs transition shadow-md shadow-amber-950 cursor-pointer"
              >
                Registrar Ajuste
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL EDITAR PRECIO DE BEBIDA / PRODUCTO */}
      {modalEditarPrecio && (
        <div
          className="fixed inset-0 z-100 flex items-center justify-center bg-black/80 backdrop-blur-sm p-3 sm:p-5 overflow-y-auto"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !guardandoPrecio) setModalEditarPrecio(null);
          }}
        >
          <div className="bg-slate-900 border border-slate-700 rounded-3xl max-w-sm w-full p-4 sm:p-5 shadow-2xl text-white">
            {/* Header */}
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-amber-500/10 text-amber-400 border border-amber-500/30 flex items-center justify-center">
                  <Icon icon="solar:tag-price-bold" className="text-xl" />
                </div>
                <div>
                  <h4 className="font-extrabold text-sm text-white">Editar Precio de Venta</h4>
                  <p className="text-[10px] text-slate-400 truncate max-w-50" title={modalEditarPrecio.producto_nombre}>
                    {modalEditarPrecio.producto_nombre}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => !guardandoPrecio && setModalEditarPrecio(null)}
                className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition cursor-pointer"
              >
                <Icon icon="solar:close-circle-bold" className="text-xl" />
              </button>
            </div>

            <form onSubmit={handleGuardarPrecio} className="space-y-4">
              {/* Resumen de Producto & Precio Actual */}
              <div className="rounded-2xl border border-slate-800 bg-slate-950/70 p-3 space-y-2">
                <div className="flex justify-between items-center text-xs">
                  <span className="text-slate-400 font-medium">Código:</span>
                  <span className="font-mono text-slate-200 bg-slate-800 px-1.5 py-0.5 rounded text-[10px] font-bold">
                    {modalEditarPrecio.codigo}
                  </span>
                </div>
                <div className="flex justify-between items-center text-xs">
                  <span className="text-slate-400 font-medium">Precio Actual:</span>
                  <span className="font-bold text-slate-300 text-sm">
                    ${modalEditarPrecio.precio.toFixed(2)}
                  </span>
                </div>
              </div>

              {/* Input Nuevo Precio */}
              <div>
                <label className="text-xs font-bold text-slate-300 mb-1.5 block">
                  Nuevo Precio ($ MXN)
                </label>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-base font-bold text-emerald-400">$</span>
                  <input
                    type="number"
                    step="0.5"
                    min="0"
                    autoFocus
                    value={nuevoPrecio}
                    onChange={(e) => setNuevoPrecio(e.target.value)}
                    placeholder="0.00"
                    className="w-full pl-8 pr-3 py-2.5 bg-slate-950 border border-slate-700 rounded-xl text-lg font-black placeholder-slate-600 focus:outline-none transition"
                  />
                </div>

                {/* Botones rápidos de ajuste */}
                <div className="flex items-center gap-1.5 mt-2 flex-wrap">
                  <span className="text-[10px] text-slate-500 font-medium">Ajuste rápido:</span>
                  {[-5, -1, 1, 5, 10].map((delta) => (
                    <button
                      key={delta}
                      type="button"
                      onClick={() => {
                        const actual = Number(nuevoPrecio) || modalEditarPrecio.precio;
                        const calc = Math.max(0, actual + delta);
                        setNuevoPrecio(calc.toString());
                      }}
                      className="px-2 py-0.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[10px] font-bold text-slate-300 transition cursor-pointer"
                    >
                      {delta > 0 ? `+${delta}` : delta}
                    </button>
                  ))}
                </div>

                {/* Indicador de cambio (Subió o Bajó) */}
                {nuevoPrecio !== '' && !isNaN(Number(nuevoPrecio)) && (
                  <div className="mt-2.5">
                    {(() => {
                      const diff = Number(nuevoPrecio) - modalEditarPrecio.precio;
                      if (diff > 0) {
                        const pct = ((diff / modalEditarPrecio.precio) * 100).toFixed(1);
                        return (
                          <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-400 bg-emerald-950/40 border border-emerald-900/60 rounded-xl px-2.5 py-1.5">
                            <Icon icon="solar:arrow-up-bold" className="text-sm" />
                            <span>Sube +${diff.toFixed(2)} (+{pct}%)</span>
                          </div>
                        );
                      }
                      if (diff < 0) {
                        const pct = ((Math.abs(diff) / modalEditarPrecio.precio) * 100).toFixed(1);
                        return (
                          <div className="flex items-center gap-1.5 text-xs font-bold text-rose-400 bg-rose-950/40 border border-rose-900/60 rounded-xl px-2.5 py-1.5">
                            <Icon icon="solar:arrow-down-bold" className="text-sm" />
                            <span>Baja -${Math.abs(diff).toFixed(2)} (-{pct}%)</span>
                          </div>
                        );
                      }
                      return (
                        <div className="text-[11px] text-slate-400 bg-slate-950 px-2.5 py-1.5 rounded-xl border border-slate-800">
                          Mismo precio actual (sin cambio)
                        </div>
                      );
                    })()}
                  </div>
                )}
              </div>

              {/* Botones de acción */}
              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  disabled={guardandoPrecio}
                  onClick={() => setModalEditarPrecio(null)}
                  className="flex-1 py-2.5 rounded-xl border border-slate-700 bg-slate-800 text-slate-300 font-bold text-xs hover:bg-rose-600 hover:border-rose-500 hover:text-white transition cursor-pointer disabled:opacity-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={guardandoPrecio || !nuevoPrecio || Number(nuevoPrecio) === modalEditarPrecio.precio}
                  className="flex-1 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-white font-extrabold text-xs transition shadow-lg shadow-amber-950/50 flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {guardandoPrecio ? (
                    <>
                      <div className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      <span>Guardando...</span>
                    </>
                  ) : (
                    <>
                      <Icon icon="solar:diskette-bold" className="text-sm" />
                      <span>Guardar Precio</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL CREAR NUEVA BEBIDA ENBOTELLADA */}
      {modalNuevaBebida && (
        <div
          className="fixed inset-0 z-100 flex items-center justify-center bg-black/80 backdrop-blur-sm p-3 sm:p-5 overflow-y-auto"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setModalNuevaBebida(false);
          }}
        >
          <div className="bg-slate-900 border border-slate-700 rounded-3xl max-w-md w-full p-5 sm:p-6 shadow-2xl text-white">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-cyan-500/20 text-cyan-400 border border-cyan-500/30 flex items-center justify-center">
                  <Icon icon="solar:cup-hot-bold" className="text-lg" />
                </div>
                <div>
                  <h4 className="font-extrabold text-sm text-white">Nueva Bebida Enbotellada</h4>
                  <p className="text-[10px] text-slate-400">Agrega al inventario del refrigerador</p>
                </div>
              </div>
              <button
                onClick={() => setModalNuevaBebida(false)}
                className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition"
              >
                <Icon icon="solar:close-circle-bold" className="text-xl" />
              </button>
            </div>

            <form onSubmit={handleCrearBebida} className="space-y-3">
              <div>
                <label className="text-xs font-bold text-slate-300 mb-1 block">Nombre de la Bebida *</label>
                <input
                  type="text"
                  value={formBebida.nombre}
                  onChange={(e) => setFormBebida({ ...formBebida, nombre: e.target.value })}
                  placeholder="Ej. Cerveza Victoria 355ml"
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-xs placeholder-slate-500 focus:outline-none font-medium"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-xs font-bold text-slate-300 mb-1 block">Código</label>
                  <input
                    type="text"
                    value={formBebida.codigo}
                    onChange={(e) => setFormBebida({ ...formBebida, codigo: e.target.value.toUpperCase() })}
                    placeholder="BEB-XX"
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-xs placeholder-slate-500 focus:outline-none font-mono"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-300 mb-1 block">Categoría</label>
                  <SelectSearchCreate
                    size="sm"
                    multiple={false}
                    allowCreate={false}
                    themeColor="cyan"
                    value={formBebida.categoria_id}
                    onChange={(val) => setFormBebida({ ...formBebida, categoria_id: Number(val) })}
                    options={categoriasMenu.map((cat) => ({
                      value: cat.id,
                      label: cat.nombre,
                      icon: 'solar:folder-with-files-bold',
                    }))}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-xs font-bold text-slate-300 mb-1 block">Precio ($ MXN) *</label>
                  <div className="relative">
                    <span className="absolute left-3 top-2 text-slate-500 font-bold text-xs">$</span>
                    <input
                      type="number"
                      step="0.5"
                      min="0"
                      value={formBebida.precio}
                      onChange={(e) => setFormBebida({ ...formBebida, precio: e.target.value })}
                      placeholder="0.00"
                      className="w-full pl-6 pr-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-xs placeholder-slate-500 focus:outline-none font-mono"
                    />
                  </div>
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-300 mb-1 block">Stock Actual *</label>
                  <input
                    type="number"
                    min="0"
                    value={formBebida.stock}
                    onChange={(e) => setFormBebida({ ...formBebida, stock: e.target.value })}
                    placeholder="Cantidad"
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-xs placeholder-slate-500 focus:outline-none font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-300 mb-1 block">Stock Mínimo (Alerta)</label>
                <input
                  type="number"
                  min="1"
                  value={formBebida.stock_minimo}
                  onChange={(e) => setFormBebida({ ...formBebida, stock_minimo: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-xs placeholder-slate-500 focus:outline-none font-mono"
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalNuevaBebida(false)}
                  className="flex-1 py-2 rounded-xl border border-slate-700 bg-slate-800 text-slate-300 font-bold text-xs hover:bg-rose-600 hover:border-rose-500 hover:text-white transition cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-extrabold text-xs transition shadow-md shadow-cyan-950 cursor-pointer"
                >
                  Agregar Bebida
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <Footer />
    </div>
  );
}
