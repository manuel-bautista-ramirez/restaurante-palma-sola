'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Icon from '@/components/ui/Icon';
import {
  api,
  isNetworkOrServerError,
  type Producto,
  type Categoria,
  type CreateProductoInput,
  type ModificadoresProducto,
} from '@/services/api';
import SelectSearchCreate from '@/components/ui/SelectSearchCreate';
import { getCategoriaIcon } from '@/views/ComanderoPage';
import { usePagination } from '@/components/providers/PaginationProvider';
import PaginationControls from '@/components/ui/PaginationControls';
import { PRODUCT_AREAS, type ProductArea } from '@/constants/domain';
import {
  FormValidator,
  required,
  isInteger,
  positive,
  zeroOrMore,
  inRange,
  maxLength,
  codigoProducto,
  textoNegocio,
  precioPositivo,
} from '@/lib/validation';

const productoValidator = new FormValidator<Record<string, unknown>>()
  .field('categoria_id', [required(), isInteger(), positive()], 'integer')
  .field('codigo', codigoProducto(), 'upper')
  .field('nombre', textoNegocio(100), 'string')
  .field('descripcion', [maxLength(500)], 'string')
  .field('precio', precioPositivo(), 'number')
  .field('stock', [zeroOrMore(), inRange(0, 999999)], 'integer')
  .field('stock_minimo', [zeroOrMore(), inRange(0, 999999)], 'integer')
  .field('precio_doble_guarnicion', [zeroOrMore(), inRange(0, 999999.99)], 'number');

const categoriaValidator = new FormValidator<{ nombre: string; descripcion: string }>()
  .field('nombre', textoNegocio(50), 'string')
  .field('descripcion', [maxLength(500)], 'string');

const INGREDIENTES_COCINA_COMUNES = [
  'Cebolla',
  'Cilantro',
  'Jitomate',
  'Aguacate',
  'Queso',
  'Chile',
  'Mayonesa',
  'Ajo',
  'Tocino',
  'Lechuga',
  'Frijoles',
  'Crema',
  'Mostaza',
  'Mantequilla',
];

const INGREDIENTES_BAR_COMUNES = [
  'Hielo',
  'Limón',
  'Hierbabuena',
  'Azúcar',
  'Sal',
  'Agua mineral',
  'Canela',
  'Chía',
  'Jarabe natural',
  'Tajín',
  'Menta',
];

const GUARNICIONES_COMUNES = [
  'Papas a la francesa',
  'Arroz blanco',
  'Frijoles refritos',
  'Ensalada fresca',
  'Puré de papa',
  'Totopos de maíz',
  'Aros de cebolla',
  'Papas gajo',
  'Verduras al vapor',
];

export default function MenuAdminTab() {
  const [productos, setProductos] = useState<Producto[]>([]);
  const [categorias, setCategorias] = useState<Categoria[]>([]);
  const [loading, setLoading] = useState(true);
  const [filtroArea, setFiltroArea] = useState<'todos' | ProductArea>('todos');
  const [filtroCategoria, setFiltroCategoria] = useState<number | 'todas'>('todas');
  const [busqueda, setBusqueda] = useState('');

  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  // Validación en tiempo real
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  // Modal Crear / Editar Producto
  const [modalAbierto, setModalAbierto] = useState(false);
  const [productoEditando, setProductoEditando] = useState<Producto | null>(null);
  const [pasoActual, setPasoActual] = useState<1 | 2 | 3 | 4>(1);

  // Modal Nueva Categoría
  const [modalCategoriaAbierto, setModalCategoriaAbierto] = useState(false);
  const [nuevaCatNombre, setNuevaCatNombre] = useState('');
  const [nuevaCatDesc, setNuevaCatDesc] = useState('');
  const [fieldErrorsCategoria, setFieldErrorsCategoria] = useState<Record<string, string>>({});

  // Modal Confirmar Eliminación
  const [modalEliminarAbierto, setModalEliminarAbierto] = useState(false);
  const [productoEliminar, setProductoEliminar] = useState<Producto | null>(null);

  // Formulario Producto
  const [formData, setFormData] = useState({
    categoria_id: 1,
    codigo: '',
    nombre: '',
    descripcion: '',
    precio: '',
    area: PRODUCT_AREAS.KITCHEN as ProductArea,
    disponible: true,
    controla_inventario: false,
    stock: 0,
    stock_minimo: 5,
    permite_doble_guarnicion: true,
    precio_doble_guarnicion: 0,
    permite_quitar_ingredientes: true,
    permite_cambios: true,
  });

  const [ingredientesList, setIngredientesList] = useState<string[]>([]);
  const [guarnicionesList, setGuarnicionesList] = useState<string[]>([]);
  const [tieneGuarniciones, setTieneGuarniciones] = useState(true);

  // Opciones combinadas: Sugerencias base + ingredientes de productos existentes
  const todasOpcionesIngredientes = useMemo(() => {
    const set = new Set<string>(
      formData.area === PRODUCT_AREAS.KITCHEN ? INGREDIENTES_COCINA_COMUNES : INGREDIENTES_BAR_COMUNES
    );
    productos.forEach((p) => {
      const ingrs = Array.isArray(p.ingredientes)
        ? p.ingredientes
        : typeof p.ingredientes === 'string'
        ? JSON.parse(p.ingredientes || '[]')
        : [];
      ingrs.forEach((i: string) => {
        if (i && typeof i === 'string') set.add(i.trim());
      });
    });
    return Array.from(set);
  }, [formData.area, productos]);

  // Opciones combinadas: Sugerencias base + guarniciones de productos existentes
  const todasOpcionesGuarniciones = useMemo(() => {
    const set = new Set<string>(GUARNICIONES_COMUNES);
    productos.forEach((p) => {
      const guars = Array.isArray(p.guarniciones)
        ? p.guarniciones
        : typeof p.guarniciones === 'string'
        ? JSON.parse(p.guarniciones || '[]')
        : [];
      guars.forEach((g: string) => {
        if (g && typeof g === 'string') set.add(g.trim());
      });
    });
    return Array.from(set);
  }, [productos]);

  // Bloquear scroll de la página de fondo cuando cualquier modal esté abierto
  useEffect(() => {
    if (modalAbierto || modalCategoriaAbierto) {
      const prevBodyOverflow = document.body.style.overflow;
      const prevHtmlOverflow = document.documentElement.style.overflow;
      document.body.style.overflow = 'hidden';
      document.documentElement.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = prevBodyOverflow;
        document.documentElement.style.overflow = prevHtmlOverflow;
      };
    }
  }, [modalAbierto, modalCategoriaAbierto]);

  const cargarDatos = async () => {
    try {
      setLoading(true);
      const [prods, cats] = await Promise.all([
        api.getProductos(),
        api.getCategorias(),
      ]);
      setProductos(prods);
      setCategorias(cats);
    } catch (err: any) {
      if (!isNetworkOrServerError(err)) {
        setError(err?.message || 'Error al cargar el catálogo de productos');
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void cargarDatos();
  }, []);

  const abrirModalNuevo = (areaDefault: ProductArea = PRODUCT_AREAS.KITCHEN) => {
    setProductoEditando(null);
    const catDefault = categorias.find((c) =>
      areaDefault === PRODUCT_AREAS.BAR
        ? c.nombre.toLowerCase().includes('bebida') || c.nombre.toLowerCase().includes('bar')
        : !c.nombre.toLowerCase().includes('bebida') && !c.nombre.toLowerCase().includes('bar')
    )?.id || categorias[0]?.id || 1;

    // Generar sugerencia de código
    const prefijo = areaDefault === PRODUCT_AREAS.KITCHEN ? 'PLA' : 'BEB';
    const numRandom = Math.floor(10 + Math.random() * 89);
    const codigoSugerido = `${prefijo}-${numRandom}`;

    setFormData({
      categoria_id: catDefault,
      codigo: codigoSugerido,
      nombre: '',
      descripcion: '',
      precio: '',
      area: areaDefault,
      disponible: true,
      controla_inventario: areaDefault === PRODUCT_AREAS.BAR,
      stock: areaDefault === PRODUCT_AREAS.BAR ? 24 : 0,
      stock_minimo: 5,
      permite_doble_guarnicion: areaDefault === PRODUCT_AREAS.KITCHEN,
      precio_doble_guarnicion: areaDefault === PRODUCT_AREAS.KITCHEN ? 30 : 0,
      permite_quitar_ingredientes: true,
      permite_cambios: true,
    });

    setIngredientesList([]);
    setGuarnicionesList(
      areaDefault === PRODUCT_AREAS.KITCHEN
        ? ['Papas a la francesa', 'Arroz blanco', 'Ensalada fresca']
        : []
    );
    setTieneGuarniciones(areaDefault === PRODUCT_AREAS.KITCHEN);
    setPasoActual(1);
    setModalAbierto(true);
    setError('');
    setFieldErrors({});
  };

  const abrirModalCategoria = () => {
    setNuevaCatNombre('');
    setNuevaCatDesc('');
    setFieldErrorsCategoria({});
    setModalCategoriaAbierto(true);
    setError('');
  };

  const abrirModalEditar = (prod: Producto) => {
    setProductoEditando(prod);

    const ingr = Array.isArray(prod.ingredientes)
      ? prod.ingredientes
      : typeof prod.ingredientes === 'string'
      ? JSON.parse(prod.ingredientes || '[]')
      : [];

    const guar = Array.isArray(prod.guarniciones)
      ? prod.guarniciones
      : typeof prod.guarniciones === 'string'
      ? JSON.parse(prod.guarniciones || '[]')
      : [];

    const mods: ModificadoresProducto =
      typeof prod.modificadores === 'object' && prod.modificadores !== null
        ? prod.modificadores
        : typeof prod.modificadores === 'string'
        ? JSON.parse(prod.modificadores || '{}')
        : {};

    setFormData({
      categoria_id: prod.categoria_id,
      codigo: prod.codigo,
      nombre: prod.nombre,
      descripcion: prod.descripcion || '',
      precio: prod.precio.toString(),
      area: prod.area,
      disponible: Boolean(prod.disponible),
      controla_inventario: Boolean(prod.controla_inventario),
      stock: prod.stock || 0,
      stock_minimo: prod.stock_minimo || 5,
      permite_doble_guarnicion: Boolean(mods.permite_doble_guarnicion),
      precio_doble_guarnicion: mods.precio_doble_guarnicion || 0,
      permite_quitar_ingredientes: mods.permite_quitar_ingredientes !== false,
      permite_cambios: mods.permite_cambios !== false,
    });

    setIngredientesList(ingr);
    setGuarnicionesList(guar);
    setTieneGuarniciones(guar.length > 0 || Boolean(mods.permite_doble_guarnicion));
    setModalAbierto(true);
    setError('');
    setFieldErrors({});
  };

  const handleToggleDisponible = async (prod: Producto) => {
    try {
      const nuevoEstado = !prod.disponible;
      await api.updateProducto(prod.id, { disponible: nuevoEstado });
      setProductos((prev) =>
        prev.map((p) => (p.id === prod.id ? { ...p, disponible: nuevoEstado } : p))
      );
      setMessage(`"${prod.nombre}" ahora está ${nuevoEstado ? 'DISPONIBLE' : 'AGOTADO'}`);
      setTimeout(() => setMessage(''), 3000);
    } catch (err: any) {
      if (!isNetworkOrServerError(err)) {
        setError(err?.message || 'Error al cambiar disponibilidad');
      }
    }
  };

  const handleEliminarProducto = (prod: Producto) => {
    setProductoEliminar(prod);
    setModalEliminarAbierto(true);
  };

  // Validar un campo individual en tiempo real
  const validateField = (fieldName: string, value: unknown) => {
    const tempFormData = { ...formData, [fieldName]: value };
    const result = productoValidator.validate(tempFormData as unknown as Record<string, unknown>);

    setFieldErrors((prev) => {
      const newErrors = { ...prev };
      if (result.errors[fieldName]) {
        newErrors[fieldName] = result.errors[fieldName]!;
      } else {
        delete newErrors[fieldName];
      }
      return newErrors;
    });
  };

  // Validar campo de categoría en tiempo real
  const validateFieldCategoria = (fieldName: string, value: unknown) => {
    const tempForm = { nombre: fieldName === 'nombre' ? value : nuevaCatNombre, descripcion: fieldName === 'descripcion' ? value : nuevaCatDesc };
    const result = categoriaValidator.validate(tempForm);

    setFieldErrorsCategoria((prev) => {
      const newErrors = { ...prev };
      if (result.errors[fieldName]) {
        newErrors[fieldName] = result.errors[fieldName]!;
      } else {
        delete newErrors[fieldName];
      }
      return newErrors;
    });
  };

  const confirmarEliminarProducto = async () => {
    if (!productoEliminar) return;
    try {
      const res = await api.deleteProducto(productoEliminar.id);
      setMessage(res.message);
      await cargarDatos();
      setModalEliminarAbierto(false);
      setProductoEliminar(null);
      setTimeout(() => setMessage(''), 4000);
    } catch (err: any) {
      if (!isNetworkOrServerError(err)) {
        setError(err?.message || 'Error al eliminar el producto');
      }
    }
  };

  // Guardar Producto
  const handleGuardarProducto = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setMessage('');

    const result = productoValidator.validate(formData as unknown as Record<string, unknown>);
    if (!result.ok) {
      setError(result.firstError || 'Revise los datos del formulario');
      setFieldErrors(result.errors as Record<string, string>);
      return;
    }
    const d = result.data;
    setFieldErrors({});

    const payload: CreateProductoInput = {
      categoria_id: Number(d.categoria_id),
      codigo: String(d.codigo),
      nombre: String(d.nombre),
      descripcion: d.descripcion ? String(d.descripcion) : undefined,
      precio: Number(d.precio),
      area: formData.area,
      disponible: formData.disponible,
      controla_inventario: formData.controla_inventario,
      stock: formData.controla_inventario ? Number(d.stock) : undefined,
      stock_minimo: formData.controla_inventario ? Number(d.stock_minimo) : undefined,
      ingredientes: ingredientesList,
      guarniciones: tieneGuarniciones ? guarnicionesList : [],
      modificadores: {
        permite_doble_guarnicion: tieneGuarniciones ? formData.permite_doble_guarnicion : false,
        precio_doble_guarnicion: tieneGuarniciones ? Number(formData.precio_doble_guarnicion) : 0,
        permite_quitar_ingredientes: formData.permite_quitar_ingredientes,
        permite_cambios: formData.permite_cambios,
      },
    };

    try {
      if (productoEditando) {
        await api.updateProducto(productoEditando.id, payload);
        setMessage(`"${payload.nombre}" actualizado correctamente.`);
      } else {
        await api.createProducto(payload);
        setMessage(`"${payload.nombre}" creado exitosamente.`);
      }
      setModalAbierto(false);
      await cargarDatos();
      setTimeout(() => setMessage(''), 3500);
    } catch (err: any) {
      if (!isNetworkOrServerError(err)) {
        setError(err?.message || 'Error al guardar el producto');
      }
    }
  };

  // Crear Categoría rápida on-the-fly desde SelectSearchCreate
  const handleCrearCategoriaDirecto = async (nombre: string): Promise<number | void> => {
    const result = categoriaValidator.validate({ nombre, descripcion: '' });
    if (!result.ok) {
      setError(result.firstError || 'Revise los datos del formulario');
      return;
    }
    try {
      const res = await api.createCategoria(result.data.nombre!, '');
      setMessage(`Categoría "${res.categoria.nombre}" creada con éxito.`);
      await cargarDatos();
      setFormData((prev) => ({ ...prev, categoria_id: res.categoria.id }));
      validateField('categoria_id', res.categoria.id);
      setTimeout(() => setMessage(''), 3000);
      return res.categoria.id;
    } catch (err: any) {
      if (!isNetworkOrServerError(err)) {
        setError(err?.message || 'Error al crear categoría');
      }
    }
  };

  // Crear Categoría desde modal extendido
  const handleCrearCategoria = async (e: React.FormEvent) => {
    e.preventDefault();
    const result = categoriaValidator.validate({ nombre: nuevaCatNombre, descripcion: nuevaCatDesc });
    if (!result.ok) {
      setError(result.firstError || 'Revise los datos del formulario');
      setFieldErrorsCategoria(result.errors);
      return;
    }
    setFieldErrorsCategoria({});
    try {
      const res = await api.createCategoria(result.data.nombre!, result.data.descripcion || '');
      setMessage(`Categoría "${res.categoria.nombre}" creada.`);
      setNuevaCatNombre('');
      setNuevaCatDesc('');
      setModalCategoriaAbierto(false);
      await cargarDatos();
      setFormData((prev) => ({ ...prev, categoria_id: res.categoria.id }));
      setTimeout(() => setMessage(''), 3000);
    } catch (err: any) {
      if (!isNetworkOrServerError(err)) {
        setError(err?.message || 'Error al crear categoría');
      }
    }
  };

  // Productos filtrados
  const productosFiltrados = useMemo(() => {
    return productos.filter((prod) => {
      // Filtro área
      if (filtroArea === PRODUCT_AREAS.KITCHEN && prod.area !== PRODUCT_AREAS.KITCHEN) return false;
      if (filtroArea === PRODUCT_AREAS.BAR && prod.area !== PRODUCT_AREAS.BAR) return false;

      // Filtro categoría
      if (filtroCategoria !== 'todas' && prod.categoria_id !== filtroCategoria) return false;

      // Búsqueda
      if (busqueda.trim()) {
        const q = busqueda.toLowerCase().trim();
        const enNombre = prod.nombre.toLowerCase().includes(q);
        const enCodigo = prod.codigo.toLowerCase().includes(q);
        const enDesc = prod.descripcion?.toLowerCase().includes(q);
        const enCat = prod.categoria_nombre?.toLowerCase().includes(q);
        const enIng = Array.isArray(prod.ingredientes)
          ? prod.ingredientes.some((i) => i.toLowerCase().includes(q))
          : false;
        const enGuar = Array.isArray(prod.guarniciones)
          ? prod.guarniciones.some((g) => g.toLowerCase().includes(q))
          : false;

        return enNombre || enCodigo || enDesc || enCat || enIng || enGuar;
      }

      return true;
    });
  }, [productos, filtroArea, filtroCategoria, busqueda]);

  const totalCocina = productos.filter((p) => p.area === PRODUCT_AREAS.KITCHEN).length;
  const totalBar = productos.filter((p) => p.area === PRODUCT_AREAS.BAR).length;

  const pagination = usePagination<Producto>({
    data: productosFiltrados,
    initialPageSize: 15,
    pageSizeOptions: [10, 15, 25, 50, 100],
  });

  return (
    <div className="flex flex-col h-full space-y-1 min-h-0">
      {/* Notificaciones */}
      {(message || (error && !isNetworkOrServerError(error))) && (
        <div
          className={`rounded border px-2 py-1 text-[9px] font-semibold flex items-center justify-between shadow shrink-0 ${
            error
              ? 'border-rose-800 bg-rose-950/70 text-rose-300'
              : 'border-emerald-800 bg-emerald-950/70 text-emerald-300'
          }`}
        >
          <div className="flex items-center gap-1">
            <Icon icon={error ? 'solar:danger-triangle-bold' : 'solar:check-circle-bold'} className="text-[9px]" />
            <span>{error || message}</span>
          </div>
          <button onClick={() => { setError(''); setMessage(''); }} className="text-slate-400 hover:text-white">
            <Icon icon="solar:close-circle-bold" className="text-[9px]" />
          </button>
        </div>
      )}

      {/* Barra de Acciones y Estadísticas */}
      <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:justify-between bg-slate-900/60 border border-slate-800 p-1.5 rounded-lg shrink-0">
        <div className="flex items-center gap-1.5">
          <div className="w-6 h-6 rounded-md bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
            <Icon icon="solar:chef-hat-bold" className="text-sm" />
          </div>
          <div>
            <h2 className="text-[10px] font-black text-white">Catálogo</h2>
            <p className="text-[9px] text-slate-400">
              {productos.length} · {totalCocina} cocina · {totalBar} bar
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1">
          <button
            onClick={abrirModalCategoria}
            className="flex items-center gap-0.5 rounded-md border border-slate-700 bg-slate-950 px-1.5 py-0.5 text-[9px] font-bold text-slate-200 hover:border-emerald-500 hover:text-emerald-300 transition cursor-pointer"
          >
            <Icon icon="solar:folder-with-files-bold" className="text-[9px]" />
            <span>+ Cat</span>
          </button>

          <button
            onClick={() => abrirModalNuevo(PRODUCT_AREAS.KITCHEN)}
            className="flex items-center gap-0.5 rounded-md border border-slate-700 bg-slate-950 px-1.5 py-0.5 text-[9px] font-black text-slate-200 hover:border-amber-500 hover:text-amber-300 transition cursor-pointer"
          >
            <Icon icon="solar:chef-hat-bold" className="text-[9px]" />
            <span>+ Pla</span>
          </button>

          <button
            onClick={() => abrirModalNuevo(PRODUCT_AREAS.BAR)}
            className="flex items-center gap-0.5 rounded-md border border-slate-700 bg-slate-950 px-1.5 py-0.5 text-[9px] font-black text-slate-200 hover:border-cyan-500 hover:text-cyan-300 transition cursor-pointer"
          >
            <Icon icon="solar:cup-hot-bold" className="text-[9px]" />
            <span>+ Beb</span>
          </button>
        </div>
      </div>

      {/* Filtros y Buscador */}
      <div className="grid grid-cols-1 md:grid-cols-[auto_1fr_auto] gap-1.5 items-center bg-slate-900/40 border border-slate-800/80 p-1 rounded-md shrink-0">
        {/* Toggle Área */}
        <div className="flex bg-slate-950 p-0.5 rounded-md border border-slate-800">
          <button
            onClick={() => setFiltroArea('todos')}
            className={`px-1.5 py-0.5 rounded text-[9px] font-bold transition cursor-pointer flex items-center gap-0.5 ${
              filtroArea === 'todos' ? 'bg-slate-800 text-white shadow-xs' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <span>Todos ({productos.length})</span>
          </button>
          <button
            onClick={() => setFiltroArea(PRODUCT_AREAS.KITCHEN)}
            className={`px-1.5 py-0.5 rounded text-[9px] font-bold transition cursor-pointer flex items-center gap-0.5 ${
              filtroArea === PRODUCT_AREAS.KITCHEN ? 'bg-amber-600 text-white shadow-xs' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Icon icon="solar:chef-hat-bold" className="text-[9px]" />
            <span className="hidden sm:inline">Platillos</span>
            <span className="sm:hidden">Pla</span>
            <span className="text-[8px] opacity-70">({totalCocina})</span>
          </button>
          <button
            onClick={() => setFiltroArea(PRODUCT_AREAS.BAR)}
            className={`px-1.5 py-0.5 rounded text-[9px] font-bold transition cursor-pointer flex items-center gap-0.5 ${
              filtroArea === PRODUCT_AREAS.BAR ? 'bg-cyan-600 text-white shadow-xs' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Icon icon="solar:cup-hot-bold" className="text-[9px]" />
            <span className="hidden sm:inline">Bebidas</span>
            <span className="sm:hidden">Beb</span>
            <span className="text-[8px] opacity-70">({totalBar})</span>
          </button>
        </div>

        {/* Buscador */}
        <label className="flex items-center gap-1 rounded-md border border-slate-700 bg-slate-950 px-1.5 py-0.5 text-[9px] text-slate-400 focus-within:border-emerald-500 transition-colors">
          {!busqueda && (
            <Icon icon="solar:magnifer-linear" width={11} height={11} className="text-slate-500 shrink-0" />
          )}
          <input
            type="text"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar..."
            className="min-w-0 flex-1 bg-transparent outline-none placeholder:text-slate-500 text-white text-[9px]"
          />
          {busqueda && (
            <button
              type="button"
              onClick={() => setBusqueda('')}
              className="text-slate-500 hover:text-white shrink-0 cursor-pointer"
              title="Limpiar búsqueda"
            >
              <Icon icon="solar:close-circle-bold" width={11} height={11} className="w-3 h-3" />
            </button>
          )}
        </label>

        {/* Selector de Categoría (Filtro con búsqueda, crear deshabilitado) */}
        <div className="w-36 sm:w-52">
          <SelectSearchCreate
            size="xs"
            multiple={false}
            allowCreate={false}
            themeColor="slate"
            value={filtroCategoria}
            onChange={(val) => setFiltroCategoria(val === 'todas' ? 'todas' : Number(val))}
            options={[
              { value: 'todas', label: `Todas (${categorias.length})`, icon: 'solar:widget-2-bold' },
              ...categorias.map((cat) => ({
                value: cat.id,
                label: cat.nombre,
                icon: getCategoriaIcon(cat.nombre),
              })),
            ]}
          />
        </div>
      </div>

      {/* Grid de Productos */}
      {loading ? (
        <div className="flex items-center justify-center py-20 text-slate-400 gap-2">
          <Icon icon="solar:spinner-line" className="animate-spin text-2xl text-emerald-400" />
          <span className="text-sm font-semibold">Cargando catálogo...</span>
        </div>
      ) : productosFiltrados.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-800 p-12 text-center text-slate-400 space-y-3">
          <Icon icon="solar:chef-hat-broken" className="text-4xl mx-auto text-slate-600" />
          <p className="text-sm font-bold text-slate-300">No se encontraron productos</p>
          <p className="text-xs text-slate-500">Prueba ajustando los filtros o añade un nuevo platillo o bebida.</p>
        </div>
      ) : (
        <>
          {/* Cards para móvil y tablet */}
          <div className="lg:hidden flex-1 min-h-0 overflow-hidden rounded-xl border border-slate-800 bg-slate-900/90 flex flex-col">
            <div className="overflow-auto flex-1 pr-1">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {pagination.paginatedData.map((prod) => {
            const ingr: string[] = Array.isArray(prod.ingredientes)
              ? prod.ingredientes
              : typeof prod.ingredientes === 'string'
              ? JSON.parse(prod.ingredientes || '[]')
              : [];

            const guar: string[] = Array.isArray(prod.guarniciones)
              ? prod.guarniciones
              : typeof prod.guarniciones === 'string'
              ? JSON.parse(prod.guarniciones || '[]')
              : [];

            const mods: ModificadoresProducto =
              typeof prod.modificadores === 'object' && prod.modificadores !== null
                ? prod.modificadores
                : typeof prod.modificadores === 'string'
                ? JSON.parse(prod.modificadores || '{}')
                : {};

            const esCocina = prod.area === PRODUCT_AREAS.KITCHEN;

            return (
              <div
                key={prod.id}
                className={`relative flex flex-col justify-between rounded-xl border bg-slate-900/80 p-3 transition shadow-md hover:border-slate-700 ${
                  prod.disponible ? 'border-slate-800' : 'border-rose-900/40 bg-slate-950/60 opacity-80'
                }`}
              >
                <div>
                  {/* Encabezado de la Card */}
                  <div className="flex items-start justify-between gap-2 mb-1.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider ${
                          esCocina
                            ? 'bg-amber-950/60 text-amber-300 border border-amber-800/60'
                            : 'bg-cyan-950/60 text-cyan-300 border border-cyan-800/60'
                        }`}
                      >
                        <Icon icon={esCocina ? 'solar:chef-hat-bold' : 'solar:cup-hot-bold'} className="text-xs" />
                        {esCocina ? 'Platillo' : 'Bebida'}
                      </span>
                      <span className="text-[10px] font-mono font-bold text-slate-400 bg-slate-950 px-1.5 py-0.5 rounded border border-slate-800">
                        {prod.codigo}
                      </span>
                      <span className="text-[11px] text-slate-400 truncate max-w-32.5">
                        {prod.categoria_nombre}
                      </span>
                    </div>

                    {/* Switch de Disponibilidad */}
                    <button
                      onClick={() => handleToggleDisponible(prod)}
                      title={prod.disponible ? 'Click para marcar como agotado' : 'Click para marcar como disponible'}
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black transition cursor-pointer ${
                        prod.disponible
                          ? 'bg-emerald-950 text-emerald-300 border border-emerald-700/60 hover:bg-emerald-900'
                          : 'bg-rose-950 text-rose-300 border border-rose-700/60 hover:bg-rose-900'
                      }`}
                    >
                      <span className={`w-1.5 h-1.5 rounded-full ${prod.disponible ? 'bg-emerald-400' : 'bg-rose-400'}`} />
                      {prod.disponible ? 'Activo' : 'Agotado'}
                    </button>
                  </div>

                  {/* Nombre y Precio */}
                  <div className="flex items-baseline justify-between gap-2 mb-1.5">
                    <h3 className="text-sm font-extrabold text-white leading-tight">{prod.nombre}</h3>
                    <span className="text-base font-black text-emerald-400 font-mono shrink-0">
                      ${Number(prod.precio).toFixed(2)}
                    </span>
                  </div>

                  {/* Descripción */}
                  {prod.descripcion && (
                    <p className="text-xs text-slate-400 line-clamp-2 mb-3">{prod.descripcion}</p>
                  )}

                  {/* Ingredientes configurados */}
                  <div className="space-y-1.5 my-3 pt-2.5 border-t border-slate-800/80">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-bold text-slate-300 flex items-center gap-1">
                        <Icon icon="solar:leaf-bold" className="text-emerald-400" />
                        Ingredientes base ({ingr.length}):
                      </span>
                      {mods.permite_quitar_ingredientes && (
                        <span className="text-[9px] text-emerald-400 font-bold bg-emerald-950/40 px-1 rounded">
                          Permite "Sin..."
                        </span>
                      )}
                    </div>
                    {ingr.length > 0 ? (
                      <div className="flex flex-wrap gap-1">
                        {ingr.map((item, idx) => (
                          <span
                            key={idx}
                            className="inline-flex items-center gap-1 rounded-md bg-slate-950 px-1.5 py-0.5 text-[10px] font-medium text-slate-300 border border-slate-800"
                          >
                            <span className="w-1 h-1 rounded-full bg-slate-500" />
                            {item}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <p className="text-[10px] text-slate-500 italic">Sin ingredientes configurados</p>
                    )}
                  </div>

                  {/* Guarniciones y Modificadores */}
                  {(guar.length > 0 || mods.permite_doble_guarnicion || mods.permite_cambios) && (
                    <div className="space-y-1.5 my-2 pt-2 border-t border-slate-800/80">
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-bold text-amber-300 flex items-center gap-1">
                          <Icon icon="solar:plate-bold" className="text-amber-400" />
                          Guarniciones / Extras:
                        </span>
                        {mods.permite_doble_guarnicion && (
                          <span className="text-[9px] text-amber-300 font-black bg-amber-950/60 border border-amber-800/60 px-1.5 py-0.5 rounded-full flex items-center gap-0.5">
                            <Icon icon="solar:star-fall-bold" />
                            Doble (+${mods.precio_doble_guarnicion || 0})
                          </span>
                        )}
                      </div>

                      {guar.length > 0 && (
                        <div className="flex flex-wrap gap-1">
                          {guar.map((item, idx) => (
                            <span
                              key={idx}
                              className="inline-flex items-center gap-1 rounded-md bg-amber-950/30 px-1.5 py-0.5 text-[10px] font-bold text-amber-300 border border-amber-800/40"
                            >
                              <Icon icon="solar:check-circle-bold" className="text-[9px] text-amber-400" />
                              {item}
                            </span>
                          ))}
                        </div>
                      )}

                      {mods.permite_cambios && (
                        <p className="text-[10px] text-cyan-400 font-medium flex items-center gap-1 mt-1">
                          <Icon icon="solar:refresh-square-bold" className="text-xs" />
                          Permite sustituir o cambiar guarnición por otra
                        </p>
                      )}
                    </div>
                  )}

                  {/* Control de inventario si aplica */}
                  {prod.controla_inventario && (
                    <div className="mt-2 pt-2 border-t border-slate-800/80 flex items-center justify-between text-[11px] text-slate-400">
                      <span className="flex items-center gap-1">
                        <Icon icon="solar:box-bold" className="text-slate-500" />
                        Control de Stock:
                      </span>
                      <span className="font-mono font-bold text-slate-200">
                        {prod.stock || 0} disponibles (Mín: {prod.stock_minimo || 5})
                      </span>
                    </div>
                  )}
                </div>

                {/* Acciones de la Card */}
                <div className="mt-4 pt-3 border-t border-slate-800 flex items-center justify-end gap-2">
                  <button
                    onClick={() => handleToggleDisponible(prod)}
                    title={prod.disponible ? 'Suspender platillo (falta de ingredientes)' : 'Activar platillo'}
                    className={`p-1.5 rounded-lg transition cursor-pointer ${
                      prod.disponible
                        ? 'text-slate-500 hover:text-amber-400 hover:bg-amber-950/40'
                        : 'text-amber-400 hover:text-emerald-400 hover:bg-emerald-950/40'
                    }`}
                  >
                    <Icon icon={prod.disponible ? 'solar:pause-circle-bold' : 'solar:play-circle-bold'} className="text-base" />
                  </button>
                  <button
                    onClick={() => handleEliminarProducto(prod)}
                    title="Eliminar o retirar del menú"
                    className="p-1.5 rounded-lg text-slate-500 hover:text-rose-400 hover:bg-rose-950/40 transition cursor-pointer"
                  >
                    <Icon icon="solar:trash-bin-trash-bold" className="text-base" />
                  </button>
                  <button
                    onClick={() => abrirModalEditar(prod)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 text-xs font-bold text-slate-200 hover:border-emerald-500 hover:text-emerald-300 transition cursor-pointer"
                  >
                    <Icon icon="solar:pen-bold" className="text-xs" />
                    <span>Editar y Personalizar</span>
                  </button>
                </div>
              </div>
            );
          })}
              </div>
            </div>
          </div>

          {/* Tabla para desktop */}
          <div className="hidden lg:block overflow-auto flex-1 rounded-xl border border-slate-800 bg-slate-900/90">
            <table className="w-full min-w-200 text-left text-xs">
              <thead className="sticky top-0 z-10 bg-slate-950 text-[9px] uppercase font-bold text-slate-400">
                <tr>
                  <th className="px-2 py-1.5">Producto</th>
                  <th className="px-2 py-1.5">Código</th>
                  <th className="px-2 py-1.5">Categoría</th>
                  <th className="px-2 py-1.5">Área</th>
                  <th className="px-2 py-1.5">Precio</th>
                  <th className="px-2 py-1.5">Estado</th>
                  <th className="px-2 py-1.5 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody>
                {pagination.paginatedData.map((prod) => {
                  const esCocina = prod.area === PRODUCT_AREAS.KITCHEN;

                  return (
                    <tr key={prod.id} className="border-t border-slate-800 hover:bg-slate-800/30 transition">
                      <td className="px-2 py-1.5">
                        <p className="font-bold text-white text-[11px]">{prod.nombre}</p>
                        {prod.descripcion && (
                          <p className="text-[9px] text-slate-500 line-clamp-1">{prod.descripcion}</p>
                        )}
                      </td>
                      <td className="px-2 py-1.5 text-[9px] font-mono text-slate-400">{prod.codigo}</td>
                      <td className="px-2 py-1.5 text-[9px] text-slate-400">{prod.categoria_nombre}</td>
                      <td className="px-2 py-1.5">
                        <span className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[8px] font-bold ${
                          esCocina
                            ? 'bg-amber-950/40 text-amber-300 border border-amber-800/40'
                            : 'bg-cyan-950/40 text-cyan-300 border border-cyan-800/40'
                        }`}>
                          <Icon icon={esCocina ? 'solar:chef-hat-bold' : 'solar:cup-hot-bold'} className="text-[8px]" />
                          {esCocina ? 'Cocina' : 'Bar'}
                        </span>
                      </td>
                      <td className="px-2 py-1.5 font-semibold text-emerald-300 text-[11px]">${prod.precio.toFixed(2)}</td>
                      <td className="px-2 py-1.5">
                        <button
                          onClick={() => handleToggleDisponible(prod)}
                          className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[8px] font-bold transition cursor-pointer ${
                            prod.disponible
                              ? 'bg-emerald-950 text-emerald-300 border border-emerald-700/60 hover:bg-emerald-900'
                              : 'bg-rose-950 text-rose-300 border border-rose-700/60 hover:bg-rose-900'
                          }`}
                        >
                          <span className={`w-1 h-1 rounded-full ${prod.disponible ? 'bg-emerald-400' : 'bg-rose-400'}`} />
                          {prod.disponible ? 'Activo' : 'Agotado'}
                        </button>
                      </td>
                      <td className="px-2 py-1.5 text-right">
                        <div className="inline-flex items-center justify-end gap-1">
                          <button
                            onClick={() => handleEliminarProducto(prod)}
                            title="Eliminar o retirar del menú"
                            className="inline-flex items-center gap-0.5 rounded-lg border border-slate-700 bg-slate-950 px-1.5 py-0.5 text-[9px] font-bold text-slate-200 hover:border-rose-500 hover:text-rose-300 transition cursor-pointer"
                          >
                            <Icon icon="solar:trash-bin-trash-bold" className="text-[9px]" />
                            <span>Eliminar</span>
                          </button>
                          <button
                            onClick={() => abrirModalEditar(prod)}
                            className="inline-flex items-center gap-0.5 rounded-lg border border-slate-700 bg-slate-950 px-1.5 py-0.5 text-[9px] font-bold text-slate-200 hover:border-emerald-500 hover:text-emerald-300 transition cursor-pointer"
                          >
                            <Icon icon="solar:pen-bold" className="text-[9px]" />
                            <span>Editar</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <PaginationControls pagination={pagination} itemLabel="platillos y bebidas" />
        </>
      )}

      {/* MODAL CREAR / EDITAR PRODUCTO (WIZARD 4 PASOS) */}
      {modalAbierto && (
        <div
          className="fixed inset-0 z-100 flex items-center justify-center bg-black/80 backdrop-blur-sm p-2 sm:p-4 overflow-y-auto"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setModalAbierto(false);
          }}
        >
          <div className="modal-form-producto m-auto bg-slate-900 border border-slate-700 rounded-2xl md:rounded-3xl w-full max-w-3xl shadow-2xl text-white flex flex-col max-h-[92vh] overflow-hidden">
            {/* Header Modal con Stepper Info */}
            <div className="p-3 sm:p-4 border-b border-slate-800 shrink-0 bg-slate-950/50">
              <div className="flex items-center justify-between gap-3 mb-2">
                <div className="flex items-center gap-2.5">
                  <div
                    className={`w-9 h-9 rounded-xl flex items-center justify-center text-lg shrink-0 ${
                      formData.area === PRODUCT_AREAS.KITCHEN
                        ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                        : 'bg-cyan-500/20 text-cyan-400 border border-cyan-500/30'
                    }`}
                  >
                    <Icon icon={formData.area === PRODUCT_AREAS.KITCHEN ? 'solar:chef-hat-bold' : 'solar:cup-hot-bold'} />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-black uppercase tracking-wider text-emerald-400">
                        {productoEditando ? `Editar #${productoEditando.codigo}` : 'Catálogo del Restaurante'}
                      </span>
                      <span className="text-[9px] px-1.5 py-0.2 rounded-full font-bold bg-slate-800 text-slate-300 border border-slate-700">
                        Paso {pasoActual} de 4
                      </span>
                    </div>
                    <h3 className="text-sm md:text-base font-black text-white leading-tight">
                      {productoEditando ? `Modificar: ${productoEditando.nombre}` : 'Nuevo Platillo o Bebida'}
                    </h3>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setModalAbierto(false)}
                  className="text-slate-400 hover:text-white p-1.5 rounded-xl hover:bg-slate-800 transition cursor-pointer"
                >
                  <Icon icon="solar:close-circle-bold" className="text-xl" />
                </button>
              </div>

              {/* BARRA DE NAVEGACIÓN POR PASOS (STEPPER TABS) */}
              <div className="grid grid-cols-4 gap-1.5 pt-1">
                {[
                  { step: 1 as const, label: '1. Básicos', icon: 'solar:notes-bold' },
                  { step: 2 as const, label: '2. Ingredientes', icon: 'solar:leaf-bold' },
                  { step: 3 as const, label: '3. Guarniciones', icon: 'solar:plate-bold' },
                  { step: 4 as const, label: '4. Vista Previa', icon: 'solar:eye-bold' },
                ].map((s) => {
                  const isActive = pasoActual === s.step;
                  const isCompleted = pasoActual > s.step;
                  const canNavigate =
                    Boolean(formData.nombre.trim() && formData.codigo.trim() && Number(formData.precio) > 0) ||
                    s.step < pasoActual;

                  return (
                    <button
                      key={s.step}
                      type="button"
                      onClick={() => {
                        if (canNavigate) {
                          setPasoActual(s.step);
                        }
                      }}
                      className={`flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                        isActive
                          ? 'bg-emerald-500/20 border-emerald-500 text-emerald-300 shadow-xs'
                          : isCompleted
                          ? 'bg-slate-800/80 border-slate-700 text-slate-200 hover:border-slate-600'
                          : 'bg-slate-950/40 border-slate-800/80 text-slate-500'
                      }`}
                    >
                      <Icon
                        icon={isCompleted ? 'solar:check-circle-bold' : s.icon}
                        className={`text-sm shrink-0 ${
                          isActive
                            ? 'text-emerald-400'
                            : isCompleted
                            ? 'text-emerald-400'
                            : 'text-slate-500'
                        }`}
                      />
                      <span className="hidden sm:inline truncate">{s.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (pasoActual < 4) {
                  if (pasoActual === 1) {
                    if (!formData.nombre.trim() || !formData.codigo.trim() || Number(formData.precio) <= 0) {
                      setError('Por favor completa el nombre, código y precio.');
                      return;
                    }
                  }
                  setPasoActual((prev) => ((prev + 1) as 1 | 2 | 3 | 4));
                } else {
                  handleGuardarProducto(e);
                }
              }}
              className="flex-1 flex flex-col min-h-0 overflow-hidden"
            >
              {/* CUERPO DEL PASO ACTUAL */}
              <div className="p-3 sm:p-5 flex-1 min-h-0 overflow-y-auto space-y-3">
                {/* ================= PASO 1: DATOS BÁSICOS Y PRECIOS ================= */}
                {pasoActual === 1 && (
                  <div className="space-y-3 animate-fade-in">
                    {/* Selector de Tipo (Cocina o Bar) */}
                    <div>
                      <label className="block text-xs font-bold text-slate-300 mb-1">
                        Área de Preparación *
                      </label>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setFormData({ ...formData, area: PRODUCT_AREAS.KITCHEN });
                            setTieneGuarniciones(true);
                          }}
                          className={`p-2.5 rounded-xl border flex items-center justify-center gap-2 text-xs font-black transition cursor-pointer ${
                            formData.area === PRODUCT_AREAS.KITCHEN
                              ? 'border-amber-500 bg-amber-950/60 text-amber-300 shadow-xs'
                              : 'border-slate-800 bg-slate-950/60 text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          <Icon icon="solar:chef-hat-bold" className="text-base" />
                          <span>Platillo de Cocina</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            setFormData({ ...formData, area: PRODUCT_AREAS.BAR });
                            setTieneGuarniciones(false);
                          }}
                          className={`p-2.5 rounded-xl border flex items-center justify-center gap-2 text-xs font-black transition cursor-pointer ${
                            formData.area === PRODUCT_AREAS.BAR
                              ? 'border-cyan-500 bg-cyan-950/60 text-cyan-300 shadow-xs'
                              : 'border-slate-800 bg-slate-950/60 text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          <Icon icon="solar:cup-hot-bold" className="text-base" />
                          <span>Bebida / Coctelería de Bar</span>
                        </button>
                      </div>
                    </div>

                    {/* Nombre del Producto */}
                    <div>
                      <label className="block text-xs font-bold text-slate-300 mb-1">
                        Nombre del {formData.area === PRODUCT_AREAS.KITCHEN ? 'Platillo' : 'Bebida'} *
                      </label>
                      <input
                        type="text"
                        value={formData.nombre}
                        onChange={(e) => {
                          setFormData({ ...formData, nombre: e.target.value });
                          validateField('nombre', e.target.value);
                        }}
                        placeholder={
                          formData.area === PRODUCT_AREAS.KITCHEN
                            ? 'Ej. Tacos Gobernador, Ceviche de Camarón, Hamburguesa Palma Sola'
                            : 'Ej. Mojito Cubano, Margarita Clásica, Limonada Mineral'
                        }
                        className={`w-full rounded-xl border bg-slate-950 px-3 py-2 text-xs sm:text-sm text-white outline-none transition-colors ${
                          fieldErrors.nombre
                            ? 'border-rose-500'
                            : formData.nombre.trim()
                            ? 'border-blue-500'
                            : 'border-slate-700'
                        }`}
                      />
                      {fieldErrors.nombre && (
                        <p className="text-[10px] text-rose-400 mt-1">{fieldErrors.nombre}</p>
                      )}
                    </div>

                    {/* Fila de 3: Código, Categoría y Precio */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <div>
                        <label className="block text-xs font-bold text-slate-300 mb-1">Código *</label>
                        <input
                          type="text"
                          value={formData.codigo}
                          onChange={(e) => {
                            const upperValue = e.target.value.toUpperCase();
                            setFormData({ ...formData, codigo: upperValue });
                            validateField('codigo', upperValue);
                          }}
                          placeholder="PLA-01"
                          className={`w-full rounded-xl border bg-slate-950 px-3 py-2 text-xs sm:text-sm text-white font-mono uppercase outline-none transition-colors ${
                            fieldErrors.codigo
                              ? 'border-rose-500'
                              : formData.codigo.trim()
                              ? 'border-blue-500'
                              : 'border-slate-700'
                          }`}
                        />
                        {fieldErrors.codigo && (
                          <p className="text-[10px] text-rose-400 mt-1">{fieldErrors.codigo}</p>
                        )}
                      </div>

                      <div>
                        <div className="flex items-center justify-between mb-1">
                          <label className="block text-xs font-bold text-slate-300">Categoría *</label>
                          <button
                            type="button"
                            onClick={() => setModalCategoriaAbierto(true)}
                            className="text-[10px] text-emerald-400 hover:underline"
                            title="Nueva categoría detallada"
                          >
                            + Avanzado
                          </button>
                        </div>
                        <SelectSearchCreate
                          size="sm"
                          multiple={false}
                          allowCreate={true}
                          createLabelPrefix="Crear categoría"
                          onCreate={handleCrearCategoriaDirecto}
                          themeColor="emerald"
                          value={formData.categoria_id}
                          onChange={(val) => {
                            setFormData({ ...formData, categoria_id: Number(val) });
                            validateField('categoria_id', Number(val));
                          }}
                          options={categorias.map((cat) => ({
                            value: cat.id,
                            label: cat.nombre,
                            icon: getCategoriaIcon(cat.nombre),
                          }))}
                          placeholder="Seleccionar o escribir..."
                        />
                        {fieldErrors.categoria_id && (
                          <p className="text-[10px] text-rose-400 mt-1">{fieldErrors.categoria_id}</p>
                        )}
                      </div>

                      <div>
                        <label className="block text-xs font-bold text-slate-300 mb-1">Precio ($ MXN) *</label>
                        <div className="relative">
                          <span className="absolute left-3 top-2 text-slate-500 font-bold text-xs">$</span>
                          <input
                            type="number"
                            step="0.5"
                            min="0"
                            value={formData.precio}
                            onChange={(e) => {
                              setFormData({ ...formData, precio: e.target.value });
                              validateField('precio', e.target.value);
                            }}
                            placeholder="0.00"
                            className={`w-full rounded-xl border bg-slate-950 pl-6 pr-3 py-2 text-xs sm:text-sm text-white font-mono outline-none transition-colors font-bold ${
                              fieldErrors.precio
                                ? 'border-rose-500'
                                : formData.precio && Number(formData.precio) > 0
                                ? 'border-blue-500'
                                : 'border-slate-700'
                            }`}
                          />
                        </div>
                        {fieldErrors.precio && (
                          <p className="text-[10px] text-rose-400 mt-1">{fieldErrors.precio}</p>
                        )}
                      </div>
                    </div>

                    {/* Descripción / Notas de la Carta */}
                    <div>
                      <label className="block text-xs font-bold text-slate-300 mb-1">
                        Descripción / Presentación en Carta (Opcional)
                      </label>
                      <textarea
                        rows={2}
                        value={formData.descripcion}
                        onChange={(e) => setFormData({ ...formData, descripcion: e.target.value })}
                        placeholder="Breve reseña para comensales, porciones o detalles de preparación..."
                        className="w-full rounded-xl border bg-slate-950 px-3 py-2 text-xs text-white outline-none focus:border-emerald-500 resize-none"
                      />
                    </div>
                  </div>
                )}

                {/* ================= PASO 2: INGREDIENTES Y MODIFICADORES ("SIN...") ================= */}
                {pasoActual === 2 && (
                  <div className="space-y-3 animate-fade-in">
                    <div className="p-3 rounded-xl border border-emerald-950 bg-emerald-950/20 space-y-3">
                      <div className="flex items-center justify-between flex-wrap gap-2 pb-2 border-b border-emerald-900/40">
                        <div className="flex items-center gap-2">
                          <div className="w-7 h-7 rounded-lg bg-emerald-500/20 text-emerald-400 flex items-center justify-center text-sm">
                            <Icon icon="solar:leaf-bold" />
                          </div>
                          <div>
                            <h4 className="text-xs sm:text-sm font-black text-white">
                              Ingredientes Base ({ingredientesList.length})
                            </h4>
                            <p className="text-[10px] text-slate-400">
                              Ingredientes principales que componen la receta de este producto.
                            </p>
                          </div>
                        </div>

                        <label className="flex items-center gap-1.5 text-xs text-emerald-300 font-bold cursor-pointer bg-slate-900/80 px-2.5 py-1 rounded-lg border border-emerald-900/60">
                          <input
                            type="checkbox"
                            checked={formData.permite_quitar_ingredientes}
                            onChange={(e) =>
                              setFormData({ ...formData, permite_quitar_ingredientes: e.target.checked })
                            }
                            className="h-3.5 w-3.5 accent-emerald-500 rounded"
                          />
                          <span>Permitir "Sin..." en Comanda</span>
                        </label>
                      </div>

                      <SelectSearchCreate
                        value={ingredientesList}
                        onChange={setIngredientesList}
                        options={todasOpcionesIngredientes}
                        placeholder="Buscar ingrediente o escribir nuevo..."
                        themeColor="emerald"
                        helperText="Haz clic en sugerencias o escribe uno nuevo y presiona Enter."
                      />

                      <div className="p-2 rounded-lg bg-slate-950/60 border border-slate-800 text-[11px] text-slate-400 flex items-start gap-2">
                        <Icon icon="solar:info-circle-bold" className="text-emerald-400 text-sm shrink-0 mt-0.5" />
                        <span>
                          Al levantar una comanda, el mesero podrá pulsar sobre cualquier ingrediente para marcarlo como <strong>"Sin {ingredientesList[0] || 'Cebolla'}"</strong>, enviando la indicación a cocina o barra.
                        </span>
                      </div>
                    </div>
                  </div>
                )}

                {/* ================= PASO 3: GUARNICIONES, EXTRAS E INVENTARIO ================= */}
                {pasoActual === 3 && (
                  <div className="space-y-3 animate-fade-in">
                    {/* Sección Guarniciones */}
                    <div className="p-3 rounded-xl border border-amber-950 bg-amber-950/20 space-y-3">
                      <div className="flex items-center justify-between pb-2 border-b border-amber-900/40">
                        <div className="flex items-center gap-2">
                          <div className="w-7 h-7 rounded-lg bg-amber-500/20 text-amber-400 flex items-center justify-center text-sm">
                            <Icon icon="solar:plate-bold" />
                          </div>
                          <div>
                            <h4 className="text-xs sm:text-sm font-black text-white">
                              Guarniciones y Acompañamientos
                            </h4>
                            <p className="text-[10px] text-slate-400">
                              Opciones que el comensal puede elegir con su platillo.
                            </p>
                          </div>
                        </div>

                        <label className="flex items-center gap-1.5 text-xs font-bold text-amber-300 cursor-pointer bg-slate-900/80 px-2.5 py-1 rounded-lg border border-amber-900/60">
                          <input
                            type="checkbox"
                            checked={tieneGuarniciones}
                            onChange={(e) => setTieneGuarniciones(e.target.checked)}
                            className="h-3.5 w-3.5 accent-amber-500 rounded"
                          />
                          <span>¿Lleva guarnición?</span>
                        </label>
                      </div>

                      {tieneGuarniciones ? (
                        <div className="space-y-3">
                          <SelectSearchCreate
                            value={guarnicionesList}
                            onChange={setGuarnicionesList}
                            options={todasOpcionesGuarniciones}
                            placeholder="Buscar guarnición o escribir nueva..."
                            themeColor="amber"
                            helperText="Guarniciones disponibles que el comensal puede elegir o cambiar."
                          />

                          {/* Opciones extras: Guarnición Doble y Sustituciones */}
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-2 border-t border-amber-950/60 text-xs">
                            <div className="p-2 rounded-lg bg-slate-950/80 border border-slate-800 flex items-center justify-between">
                              <label className="flex items-center gap-2 font-bold text-white cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={formData.permite_doble_guarnicion}
                                  onChange={(e) =>
                                    setFormData({ ...formData, permite_doble_guarnicion: e.target.checked })
                                  }
                                  className="h-3.5 w-3.5 accent-amber-500 rounded"
                                />
                                <span className="flex items-center gap-1">
                                  <Icon icon="solar:star-fall-bold" className="text-amber-400" />
                                  <span>Permitir Doble Guarnición</span>
                                </span>
                              </label>

                              {formData.permite_doble_guarnicion && (
                                <div className="flex items-center gap-1">
                                  <span className="text-[10px] text-slate-400 font-bold">+$</span>
                                  <input
                                    type="number"
                                    min="0"
                                    step="5"
                                    value={formData.precio_doble_guarnicion}
                                    onChange={(e) =>
                                      setFormData({ ...formData, precio_doble_guarnicion: Number(e.target.value) })
                                    }
                                    className="w-16 rounded-lg border border-slate-700 bg-slate-900 px-2 py-1 text-xs text-white font-mono text-center font-bold"
                                  />
                                </div>
                              )}
                            </div>

                            <div className="p-2 rounded-lg bg-slate-950/80 border border-slate-800 flex items-center justify-between">
                              <label className="flex items-center gap-2 font-bold text-white cursor-pointer">
                                <input
                                  type="checkbox"
                                  checked={formData.permite_cambios}
                                  onChange={(e) => setFormData({ ...formData, permite_cambios: e.target.checked })}
                                  className="h-3.5 w-3.5 accent-cyan-500 rounded"
                                />
                                <span className="flex items-center gap-1">
                                  <Icon icon="solar:refresh-circle-bold" className="text-cyan-400" />
                                  <span>Permitir Cambios / Sustitución</span>
                                </span>
                              </label>
                            </div>
                          </div>
                        </div>
                      ) : (
                        <p className="text-xs text-slate-400 py-1">
                          Este producto no incluye guarnición de acompañamiento por defecto.
                        </p>
                      )}
                    </div>

                    {/* Control de Inventario Físico (Stock) */}
                    <div className="p-3 rounded-xl border border-slate-800 bg-slate-950/60 space-y-2">
                      <div className="flex items-center justify-between">
                        <label className="flex items-center gap-2 text-xs font-bold text-slate-200 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={formData.controla_inventario}
                            onChange={(e) => setFormData({ ...formData, controla_inventario: e.target.checked })}
                            className="h-3.5 w-3.5 accent-emerald-500 rounded"
                          />
                          <Icon icon="solar:box-minimalistic-bold" className="text-slate-400" />
                          <span>Controlar inventario físico de porciones / piezas en stock</span>
                        </label>
                      </div>

                      {formData.controla_inventario && (
                        <div className="grid grid-cols-2 gap-3 pl-6 pt-1">
                          <div>
                            <label className="block text-[10px] text-slate-400 font-bold mb-1">
                              Stock Actual Disponible
                            </label>
                            <input
                              type="number"
                              min="0"
                              value={formData.stock}
                              onChange={(e) => {
                                setFormData({ ...formData, stock: Number(e.target.value) });
                                validateField('stock', Number(e.target.value));
                              }}
                              className={`w-full rounded-lg border bg-slate-900 px-3 py-1.5 text-xs text-white font-mono font-bold transition-colors ${
                                fieldErrors.stock
                                  ? 'border-rose-500'
                                  : formData.stock >= 0
                                  ? 'border-blue-500'
                                  : 'border-slate-700'
                              }`}
                            />
                            {fieldErrors.stock && (
                              <p className="text-[10px] text-rose-400 mt-1">{fieldErrors.stock}</p>
                            )}
                          </div>
                          <div>
                            <label className="block text-[10px] text-slate-400 font-bold mb-1">
                              Stock Mínimo (Alerta de Agotamiento)
                            </label>
                            <input
                              type="number"
                              min="1"
                              value={formData.stock_minimo}
                              onChange={(e) => {
                                setFormData({ ...formData, stock_minimo: Number(e.target.value) });
                                validateField('stock_minimo', Number(e.target.value));
                              }}
                              className={`w-full rounded-lg border bg-slate-900 px-3 py-1.5 text-xs text-white font-mono font-bold transition-colors ${
                                fieldErrors.stock_minimo
                                  ? 'border-rose-500'
                                  : formData.stock_minimo >= 0
                                  ? 'border-blue-500'
                                  : 'border-slate-700'
                              }`}
                            />
                            {fieldErrors.stock_minimo && (
                              <p className="text-[10px] text-rose-400 mt-1">{fieldErrors.stock_minimo}</p>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}

                {/* ================= PASO 4: VISTA PREVIA Y CONFIRMACIÓN ================= */}
                {pasoActual === 4 && (
                  <div className="space-y-4 animate-fade-in">
                    <div className="text-center pb-1">
                      <h4 className="text-sm font-black text-white flex items-center justify-center gap-2">
                        <Icon icon="solar:stars-bold" className="text-amber-400 text-base" />
                        Vista Previa del Platillo en Comandero
                      </h4>
                      <p className="text-xs text-slate-400">
                        Así es exactamente como se visualizará en la pantalla táctil de los meseros y la carta digital.
                      </p>
                    </div>

                    {/* LIVE CARD PREVIEW */}
                    <div className="max-w-md mx-auto rounded-2xl border-2 border-emerald-500/50 bg-slate-950 p-4 shadow-xl shadow-emerald-950/40 space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span
                              className={`text-[9px] font-black uppercase px-2 py-0.5 rounded-md border ${
                                formData.area === PRODUCT_AREAS.KITCHEN
                                  ? 'bg-amber-950/80 text-amber-300 border-amber-700/60'
                                  : 'bg-cyan-950/80 text-cyan-300 border-cyan-700/60'
                              }`}
                            >
                              {formData.area === PRODUCT_AREAS.KITCHEN ? 'Cocina' : 'Bar'}
                            </span>
                            <span className="text-[10px] font-mono text-slate-400 bg-slate-800 px-2 py-0.5 rounded border border-slate-700">
                              #{formData.codigo || 'PLA-01'}
                            </span>
                            {categorias.find((c) => c.id === formData.categoria_id) && (
                              <span className="text-[10px] font-bold text-emerald-400 flex items-center gap-1">
                                <Icon
                                  icon={getCategoriaIcon(
                                    categorias.find((c) => c.id === formData.categoria_id)?.nombre || ''
                                  )}
                                />
                                <span>{categorias.find((c) => c.id === formData.categoria_id)?.nombre}</span>
                              </span>
                            )}
                          </div>

                          <h3 className="text-base sm:text-lg font-black text-white">
                            {formData.nombre || 'Nombre del Platillo'}
                          </h3>

                          {formData.descripcion && (
                            <p className="text-xs text-slate-400 italic">
                              "{formData.descripcion}"
                            </p>
                          )}
                        </div>

                        <div className="text-right shrink-0">
                          <span className="text-lg sm:text-xl font-black text-emerald-400 font-mono">
                            ${Number(formData.precio || 0).toFixed(2)}
                          </span>
                          <span className="block text-[9px] text-slate-500 uppercase font-black">MXN</span>
                        </div>
                      </div>

                      {/* Ingredientes chips preview */}
                      {ingredientesList.length > 0 && (
                        <div className="pt-2 border-t border-slate-800/80 space-y-1">
                          <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 flex items-center gap-1">
                            <Icon icon="solar:leaf-bold" className="text-emerald-400 text-xs" />
                            Ingredientes personalizables:
                          </span>
                          <div className="flex flex-wrap gap-1">
                            {ingredientesList.map((ing) => (
                              <span
                                key={ing}
                                className="text-[10px] font-bold bg-emerald-950/80 text-emerald-200 border border-emerald-700/60 px-2 py-0.5 rounded-md"
                              >
                                {ing}
                              </span>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Guarniciones chips preview */}
                      {tieneGuarniciones && guarnicionesList.length > 0 && (
                        <div className="pt-2 border-t border-slate-800/80 space-y-1">
                          <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 flex items-center gap-1">
                            <Icon icon="solar:plate-bold" className="text-amber-400 text-xs" />
                            Guarniciones a elegir:
                          </span>
                          <div className="flex flex-wrap gap-1">
                            {guarnicionesList.map((g) => (
                              <span
                                key={g}
                                className="text-[10px] font-bold bg-amber-950/80 text-amber-200 border border-amber-700/60 px-2 py-0.5 rounded-md"
                              >
                                {g}
                              </span>
                            ))}
                          </div>
                          {formData.permite_doble_guarnicion && (
                            <span className="block text-[10px] text-amber-300 font-bold pt-0.5">
                              + Doble Guarnición disponible (+${formData.precio_doble_guarnicion} MXN)
                            </span>
                          )}
                        </div>
                      )}

                      {/* Estado de disponibilidad toggle */}
                      <div className="pt-2 border-t border-slate-800 flex items-center justify-between">
                        <span className="text-xs font-bold text-slate-300">
                          Disponibilidad inmediata:
                        </span>
                        <label className="flex items-center gap-2 text-xs font-black cursor-pointer">
                          <input
                            type="checkbox"
                            checked={formData.disponible}
                            onChange={(e) => setFormData({ ...formData, disponible: e.target.checked })}
                            className="h-4 w-4 accent-emerald-500 rounded"
                          />
                          <span className={formData.disponible ? 'text-emerald-400' : 'text-rose-400'}>
                            {formData.disponible ? '✓ Disponible en Carta' : '✗ Desactivado / No Disponible'}
                          </span>
                        </label>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* FOOTER NAVEGACIÓN ENTRE PASOS Y BOTÓN FINAL */}
              <div className="p-3 sm:p-4 border-t border-slate-800 bg-slate-950/80 flex items-center justify-between gap-2 shrink-0">
                <button
                  type="button"
                  disabled={pasoActual === 1}
                  onClick={() => setPasoActual((prev) => ((prev - 1) as 1 | 2 | 3 | 4))}
                  className={`w-36 px-5 py-2 rounded-xl border text-xs font-bold transition cursor-pointer flex items-center justify-center gap-1.5 ${
                    pasoActual === 1
                      ? 'bg-slate-700 border-slate-700 text-slate-400 cursor-not-allowed'
                      : 'bg-slate-950 border-slate-700 text-slate-200 hover:border-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Icon icon="solar:arrow-left-bold" className="text-sm" />
                  <span>Anterior</span>
                </button>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setModalAbierto(false)}
                    className="w-36 px-5 py-3 rounded-xl border border-slate-700 text-xs font-bold text-slate-200 transition cursor-pointer flex items-center justify-center gap-1.5 hover:border-rose-500 hover:text-rose-300"
                  >
                    Cancelar
                  </button>

                  {pasoActual < 4 ? (
                    <button
                      type="submit"
                      disabled={pasoActual === 1 && Object.keys(fieldErrors).length > 0}
                      className={`w-36 px-5 py-2 rounded-xl border text-xs font-bold shadow-md transition cursor-pointer flex items-center justify-center gap-1.5 ${
                        pasoActual === 1 && Object.keys(fieldErrors).length > 0
                          ? 'bg-slate-700 border-slate-700 text-slate-400 cursor-not-allowed'
                          : 'bg-slate-950 border-slate-700 text-slate-200 hover:border-emerald-500 hover:text-emerald-300'
                      }`}
                    >
                      <span>Siguiente</span>
                      <Icon icon="solar:arrow-right-bold" className="text-sm" />
                    </button>
                  ) : (
                    <button
                      type="submit"
                      disabled={Object.keys(fieldErrors).length > 0}
                      className={`w-36 px-5 py-2 rounded-xl border text-xs font-bold shadow-md transition cursor-pointer flex items-center justify-center gap-1.5 ${
                        Object.keys(fieldErrors).length > 0
                          ? 'bg-slate-700 border-slate-700 text-slate-400 cursor-not-allowed'
                          : 'bg-slate-950 border-slate-700 text-slate-200 hover:border-emerald-500 hover:text-emerald-300'
                      }`}
                    >
                      <Icon icon="solar:check-circle-bold" className="text-sm" />
                      <span>{productoEditando ? 'Guardar' : 'Crear'}</span>
                    </button>
                  )}
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL CREAR NUEVA CATEGORÍA */}
      {modalCategoriaAbierto && (
        <div
          className="fixed inset-0 z-100 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 overflow-y-auto"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setModalCategoriaAbierto(false);
          }}
        >
          <div className="bg-slate-900 border border-slate-700 rounded-3xl max-w-sm w-full p-5 sm:p-6 shadow-2xl text-white">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800 mb-3">
              <h4 className="text-sm font-black text-white flex items-center gap-2">
                <Icon icon="solar:folder-with-files-bold" className="text-emerald-400 text-lg" />
                Nueva Categoría
              </h4>
              <button onClick={() => setModalCategoriaAbierto(false)} className="rounded-xl p-1 text-slate-400 hover:bg-slate-800 hover:text-white transition">
                <Icon icon="solar:close-circle-bold" className="text-xl" />
              </button>
            </div>

            <form onSubmit={handleCrearCategoria} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">Nombre de la Categoría *</label>
                <input
                  type="text"
                  value={nuevaCatNombre}
                  onChange={(e) => {
                    setNuevaCatNombre(e.target.value);
                    validateFieldCategoria('nombre', e.target.value);
                  }}
                  placeholder="Ej. Mariscos Especiales, Cervezas Artesanales..."
                  className={`w-full rounded-xl border bg-slate-950 px-3 py-2 text-xs text-white outline-none transition-colors ${
                    fieldErrorsCategoria.nombre
                      ? 'border-rose-500'
                      : nuevaCatNombre.trim()
                      ? 'border-blue-500'
                      : 'border-slate-700'
                  }`}
                />
                {fieldErrorsCategoria.nombre && (
                  <p className="text-[10px] text-rose-400 mt-1">{fieldErrorsCategoria.nombre}</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1">Descripción (opcional)</label>
                <input
                  type="text"
                  value={nuevaCatDesc}
                  onChange={(e) => {
                    setNuevaCatDesc(e.target.value);
                    validateFieldCategoria('descripcion', e.target.value);
                  }}
                  placeholder="Breve descripción para la carta..."
                  className={`w-full rounded-xl border bg-slate-950 px-3 py-2 text-xs text-white outline-none transition-colors ${
                    fieldErrorsCategoria.descripcion
                      ? 'border-rose-500'
                      : nuevaCatDesc.trim()
                      ? 'border-blue-500'
                      : 'border-slate-700'
                  }`}
                />
                {fieldErrorsCategoria.descripcion && (
                  <p className="text-[10px] text-rose-400 mt-1">{fieldErrorsCategoria.descripcion}</p>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setModalCategoriaAbierto(false)}
                  className="rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-xs font-bold text-slate-200 hover:border-rose-500 hover:text-rose-300 transition cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="rounded-xl border border-slate-700 bg-slate-950 px-4 py-2 text-xs font-bold text-slate-200 hover:border-emerald-500 hover:text-emerald-300 transition cursor-pointer"
                >
                  Guardar Categoría
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Confirmar Eliminación */}
      {modalEliminarAbierto && productoEliminar && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setModalEliminarAbierto(false);
          }}
        >
          <div className="bg-slate-900 border border-rose-900/50 rounded-3xl max-w-sm w-full p-5 sm:p-6 shadow-2xl text-white">
            <div className="flex items-center justify-between pb-3 border-b border-slate-800 mb-3">
              <h4 className="text-sm font-black text-white flex items-center gap-2">
                <Icon icon="solar:danger-triangle-bold" className="text-rose-400 text-lg" />
                Confirmar Eliminación
              </h4>
              <button onClick={() => setModalEliminarAbierto(false)} className="rounded-xl p-1 text-slate-400 hover:bg-slate-800 hover:text-white transition">
                <Icon icon="solar:close-circle-bold" className="text-xl" />
              </button>
            </div>

            <div className="space-y-3">
              <p className="text-xs text-slate-300">
                ¿Estás seguro de que deseas eliminar permanentemente el producto <strong className="text-rose-300">"{productoEliminar.nombre}"</strong>?
              </p>
              <p className="text-[10px] text-slate-400">
                Esta acción no se puede deshacer. El producto será eliminado del sistema.
              </p>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-slate-800">
              <button
                onClick={() => setModalEliminarAbierto(false)}
                className="rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-xs font-bold text-slate-200 hover:border-rose-500 hover:text-rose-300 transition cursor-pointer"
              >
                Cancelar
              </button>
              <button
                onClick={confirmarEliminarProducto}
                className="rounded-xl border border-slate-700 bg-slate-950 px-4 py-2 text-xs font-bold text-slate-200 hover:border-rose-500 hover:text-rose-300 transition cursor-pointer"
              >
                Eliminar Permanentemente
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
