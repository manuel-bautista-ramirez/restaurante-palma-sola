'use client';

import { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
import { api, type InventarioItem, type MovimientoInventario } from '@/services/api';
import { useToastStore } from '@/stores/toastStore';
import { Icon } from '@iconify/react';

const ESTADO_STOCK_CONFIG: Record<
  InventarioItem['estado_stock'],
  { label: string; bg: string; border: string; text: string; icon: string }
> = {
  agotado: {
    label: 'Agotado',
    bg: 'bg-rose-950/20',
    border: 'border-rose-500/60',
    text: 'text-rose-400',
    icon: 'solar:danger-circle-bold',
  },
  bajo: {
    label: 'Stock Bajo',
    bg: 'bg-amber-950/20',
    border: 'border-amber-500/60',
    text: 'text-amber-400',
    icon: 'solar: danger-triangle-bold',
  },
  disponible: {
    label: 'Disponible',
    bg: 'bg-emerald-950/20',
    border: 'border-emerald-500/60',
    text: 'text-emerald-400',
    icon: 'solar:check-circle-bold',
  },
};

const TIPO_MOVIMIENTO_CONFIG: Record<
  MovimientoInventario['tipo_movimiento'],
  { label: string; bg: string; text: string; icon: string }
> = {
  entrada: {
    label: 'Entrada',
    bg: 'bg-emerald-500/20',
    text: 'text-emerald-300',
    icon: 'solar:arrow-down-bold',
  },
  salida_venta: {
    label: 'Venta',
    bg: 'bg-blue-500/20',
    text: 'text-blue-300',
    icon: 'solar:cart-bold',
  },
  salida_merma: {
    label: 'Merma',
    bg: 'bg-rose-500/20',
    text: 'text-rose-300',
    icon: 'solar:danger-triangle-bold',
  },
  ajuste: {
    label: 'Ajuste',
    bg: 'bg-amber-500/20',
    text: 'text-amber-300',
    icon: 'solar:settings-bold',
  },
};

export default function InventarioPage() {
  const router = useRouter();
  const { addToast } = useToastStore();

  const [inventario, setInventario] = useState<InventarioItem[]>([]);
  const [movimientos, setMovimientos] = useState<MovimientoInventario[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalRestock, setModalRestock] = useState<InventarioItem | null>(null);
  const [modalAjuste, setModalAjuste] = useState<InventarioItem | null>(null);
  const [cantidad, setCantidad] = useState('');
  const [motivo, setMotivo] = useState('');
  const [tipoAjuste, setTipoAjuste] = useState<'salida_merma' | 'ajuste'>('salida_merma');
  const [showMovimientos, setShowMovimientos] = useState(false);

  const cargarInventario = useCallback(async () => {
    try {
      const data = await api.getInventario();
      setInventario(data);
    } catch (err) {
      console.error('Error al cargar inventario:', err);
      addToast({
        title: 'Error',
        description: 'No se pudo cargar el inventario',
        type: 'warning',
        duration: 3000,
      });
    } finally {
      setLoading(false);
    }
  }, [addToast]);

  const cargarMovimientos = useCallback(async () => {
    try {
      const data = await api.getMovimientosInventario();
      setMovimientos(data);
    } catch (err) {
      console.error('Error al cargar movimientos:', err);
    }
  }, []);

  useEffect(() => {
    cargarInventario();
    cargarMovimientos();
  }, [cargarInventario, cargarMovimientos]);

  const handleRestock = async () => {
    if (!modalRestock || !cantidad) return;

    try {
      await api.restockInventario(
        modalRestock.producto_id,
        Number(cantidad),
        motivo || 'Restock manual'
      );

      addToast({
        title: 'Stock Actualizado',
        description: `+${cantidad} unidades agregadas a ${modalRestock.producto_nombre}`,
        type: 'success',
        duration: 3000,
      });

      setModalRestock(null);
      setCantidad('');
      setMotivo('');
      cargarInventario();
      cargarMovimientos();
    } catch (err: any) {
      addToast({
        title: 'Error',
        description: err.message || 'No se pudo actualizar el stock',
        type: 'warning',
        duration: 3000,
      });
    }
  };

  const handleAjuste = async () => {
    if (!modalAjuste || !cantidad || !motivo) return;

    try {
      await api.ajusteInventario(
        modalAjuste.producto_id,
        tipoAjuste,
        Number(cantidad),
        motivo
      );

      addToast({
        title: 'Ajuste Registrado',
        description: `${tipoAjuste === 'salida_merma' ? 'Merma' : 'Ajuste'} de ${cantidad} unidades`,
        type: 'success',
        duration: 3000,
      });

      setModalAjuste(null);
      setCantidad('');
      setMotivo('');
      cargarInventario();
      cargarMovimientos();
    } catch (err: any) {
      addToast({
        title: 'Error',
        description: err.message || 'No se pudo registrar el ajuste',
        type: 'warning',
        duration: 3000,
      });
    }
  };

  const stockStats = {
    total: inventario.length,
    agotado: inventario.filter((i) => i.estado_stock === 'agotado').length,
    bajo: inventario.filter((i) => i.estado_stock === 'bajo').length,
    disponible: inventario.filter((i) => i.estado_stock === 'disponible').length,
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      <Navbar />

      <main className="flex-1 max-w-7xl w-full mx-auto p-2 sm:p-4 lg:p-6 pb-40">
        {/* Header */}
        <div className="mb-3 lg:mb-4">
          <h1 className="text-lg lg:text-xl font-black text-white font-display mb-0.5">Gestión de Inventario</h1>
          <p className="text-[10px] lg:text-xs text-slate-400">Control de stock y movimientos de productos</p>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 lg:gap-2 mb-2 lg:mb-3">
          <div className="bg-slate-900/80 border border-slate-800 rounded-lg p-1.5 lg:p-2">
            <div className="flex items-center gap-1.5 lg:gap-2">
              <div className="w-6 h-6 lg:w-8 lg:h-8 rounded-lg bg-slate-800 flex items-center justify-center">
                <Icon icon="solar:box-bold" className="w-3 h-3 lg:w-4 lg:h-4 text-slate-400" />
              </div>
              <div>
                <p className="text-[8px] lg:text-[10px] text-slate-400 font-bold">Total Productos</p>
                <p className="text-xs lg:text-lg font-black text-white font-display">{stockStats.total}</p>
              </div>
            </div>
          </div>
          <div className="bg-rose-950/20 border border-rose-500/30 rounded-lg p-1.5 lg:p-2">
            <div className="flex items-center gap-1.5 lg:gap-2">
              <div className="w-6 h-6 lg:w-8 lg:h-8 rounded-lg bg-rose-500/20 flex items-center justify-center">
                <Icon icon="solar:danger-circle-bold" className="w-3 h-3 lg:w-4 lg:h-4 text-rose-400" />
              </div>
              <div>
                <p className="text-[8px] lg:text-[10px] text-rose-300 font-bold">Agotados</p>
                <p className="text-xs lg:text-lg font-black text-rose-400 font-display">{stockStats.agotado}</p>
              </div>
            </div>
          </div>
          <div className="bg-amber-950/20 border border-amber-500/30 rounded-lg p-1.5 lg:p-2">
            <div className="flex items-center gap-1.5 lg:gap-2">
              <div className="w-6 h-6 lg:w-8 lg:h-8 rounded-lg bg-amber-500/20 flex items-center justify-center">
                <Icon icon="solar:danger-triangle-bold" className="w-3 h-3 lg:w-4 lg:h-4 text-amber-400" />
              </div>
              <div>
                <p className="text-[8px] lg:text-[10px] text-amber-300 font-bold">Stock Bajo</p>
                <p className="text-xs lg:text-lg font-black text-amber-400 font-display">{stockStats.bajo}</p>
              </div>
            </div>
          </div>
          <div className="bg-emerald-950/20 border border-emerald-500/30 rounded-lg p-1.5 lg:p-2">
            <div className="flex items-center gap-1.5 lg:gap-2">
              <div className="w-6 h-6 lg:w-8 lg:h-8 rounded-lg bg-emerald-500/20 flex items-center justify-center">
                <Icon icon="solar:check-circle-bold" className="w-3 h-3 lg:w-4 lg:h-4 text-emerald-400" />
              </div>
              <div>
                <p className="text-[8px] lg:text-[10px] text-emerald-300 font-bold">Disponibles</p>
                <p className="text-xs lg:text-lg font-black text-emerald-400 font-display">{stockStats.disponible}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Toggle between Inventory and Movements */}
        <div className="flex bg-slate-950/80 p-0.5 rounded-lg border border-slate-800 mb-2 lg:mb-3">
          <button
            onClick={() => setShowMovimientos(false)}
            className={`flex-1 py-1.5 lg:py-2 px-2 lg:px-3 rounded-lg text-[9px] lg:text-xs font-black flex items-center justify-center gap-1 lg:gap-1.5 transition-all cursor-pointer ${
              !showMovimientos
                ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/30'
                : 'text-slate-400 hover:text-white hover:bg-slate-900/50'
            }`}
          >
            <Icon icon="solar:box-bold" className="w-3 h-3 lg:w-3.5 lg:h-3.5" />
            <span>Inventario</span>
          </button>
          <button
            onClick={() => setShowMovimientos(true)}
            className={`flex-1 py-1.5 lg:py-2 px-2 lg:px-3 rounded-lg text-[9px] lg:text-xs font-black flex items-center justify-center gap-1 lg:gap-1.5 transition-all cursor-pointer ${
              showMovimientos
                ? 'bg-purple-600 text-white shadow-md shadow-purple-600/30'
                : 'text-slate-400 hover:text-white hover:bg-slate-900/50'
            }`}
          >
            <Icon icon="solar:clock-circle-bold" className="w-3 h-3 lg:w-3.5 lg:h-3.5" />
            <span>Movimientos</span>
          </button>
        </div>

        {/* Inventory List */}
        {!showMovimientos && (
          <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-2 lg:p-3">
            {loading ? (
              <div className="flex items-center justify-center py-8 lg:py-12">
                <div className="inline-block animate-spin rounded-full h-6 w-6 lg:h-8 lg:w-8 border-b-2 border-emerald-500"></div>
              </div>
            ) : inventario.length === 0 ? (
              <div className="text-center py-8 lg:py-12 text-slate-500">
                <Icon icon="solar:box-bold" className="w-8 h-8 lg:w-12 lg:h-12 mx-auto mb-2 lg:mb-3 opacity-30" />
                <p className="text-[10px] lg:text-sm font-bold text-slate-400">No hay productos en inventario</p>
              </div>
            ) : (
              <div className={`space-y-1.5 lg:space-y-2 ${inventario.length > 5 ? 'max-h-48 lg:max-h-56 overflow-y-auto pr-1 scrollbar-thin' : ''}`}>
                {inventario.map((item) => {
                  const estadoConfig = ESTADO_STOCK_CONFIG[item.estado_stock];
                  return (
                    <div
                      key={item.id}
                      className={`border rounded-lg p-2 lg:p-3 transition-all ${estadoConfig.bg} ${estadoConfig.border}`}
                    >
                      <div className="flex items-start justify-between gap-2 lg:gap-3">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-1 lg:gap-1.5 mb-1">
                            <span className="text-[8px] lg:text-[10px] font-bold uppercase px-1.5 lg:px-2 py-0.5 rounded border flex items-center gap-0.5 bg-slate-800/50 text-slate-300 border-slate-700">
                              <Icon
                                icon={item.area === 'cocina' ? 'solar:chef-hat-bold' : 'solar:cocktail-bold'}
                                className="w-2 h-2 lg:w-3 lg:h-3"
                              />
                              {item.area}
                            </span>
                            <span className="text-[8px] lg:text-[10px] text-slate-500 font-mono font-bold">
                              {item.codigo}
                            </span>
                            <span className={`text-[8px] lg:text-[10px] font-bold px-1.5 lg:px-2 py-0.5 rounded border flex items-center gap-0.5 ${estadoConfig.bg} ${estadoConfig.border} ${estadoConfig.text}`}>
                              <Icon icon={estadoConfig.icon} className="w-2 h-2 lg:w-3 lg:h-3" />
                              {estadoConfig.label}
                            </span>
                          </div>
                          <h4 className="font-extrabold text-[10px] lg:text-sm text-white mb-0.5 truncate">{item.producto_nombre}</h4>
                          <p className="text-[8px] lg:text-xs text-slate-400 mb-1 lg:mb-2">{item.categoria_nombre}</p>
                          <div className="flex items-center gap-2 lg:gap-3 text-[8px] lg:text-xs">
                            <span className="text-slate-400">Stock:</span>
                            <span className="font-black text-xs lg:text-sm text-white font-display">{item.existencia_actual}</span>
                            <span className="text-slate-500">min: {item.existencia_minima}</span>
                            <span className="text-emerald-400 font-mono font-bold">${item.precio.toFixed(2)}</span>
                          </div>
                        </div>
                        <div className="flex flex-col gap-1 lg:gap-2 shrink-0">
                          <button
                            onClick={() => {
                              setModalRestock(item);
                              setCantidad('');
                              setMotivo('');
                            }}
                            className="px-2 lg:px-3 py-1 lg:py-2 bg-emerald-600 hover:bg-emerald-500 text-white font-black text-[9px] lg:text-xs rounded-lg flex items-center gap-1 lg:gap-1.5 transition cursor-pointer shadow-lg shadow-emerald-600/20"
                          >
                            <Icon icon="solar:add-circle-bold" className="w-3 h-3 lg:w-4 lg:h-4" />
                            <span className="hidden sm:inline">Restock</span>
                            <span className="sm:hidden">+</span>
                          </button>
                          <button
                            onClick={() => {
                              setModalAjuste(item);
                              setCantidad('');
                              setMotivo('');
                              setTipoAjuste('salida_merma');
                            }}
                            className="px-2 lg:px-3 py-1 lg:py-2 bg-amber-600 hover:bg-amber-500 text-white font-black text-[9px] lg:text-xs rounded-lg flex items-center gap-1 lg:gap-1.5 transition cursor-pointer shadow-lg shadow-amber-600/20"
                          >
                            <Icon icon="solar:settings-bold" className="w-3 h-3 lg:w-4 lg:h-4" />
                            <span className="hidden sm:inline">Ajustar</span>
                            <span className="sm:hidden">⚙</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Movimientos List */}
        {showMovimientos && (
          <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-2 lg:p-3">
            {movimientos.length === 0 ? (
              <div className="text-center py-8 lg:py-12 text-slate-500">
                <Icon icon="solar:clock-circle-bold" className="w-8 h-8 lg:w-12 lg:h-12 mx-auto mb-2 lg:mb-3 opacity-30" />
                <p className="text-[10px] lg:text-sm font-bold text-slate-400">No hay movimientos registrados</p>
              </div>
            ) : (
              <div className={`space-y-1.5 lg:space-y-2 ${movimientos.length > 5 ? 'max-h-48 lg:max-h-56 overflow-y-auto pr-1 scrollbar-thin' : ''}`}>
                {movimientos.map((mov) => {
                  const tipoConfig = TIPO_MOVIMIENTO_CONFIG[mov.tipo_movimiento];
                  return (
                    <div
                      key={mov.id}
                      className={`border border-slate-800 rounded-lg p-2 lg:p-3 bg-slate-950/50`}
                    >
                      <div className="flex items-start justify-between gap-2 lg:gap-3">
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-1 lg:gap-1.5 mb-1">
                            <span className={`text-[8px] lg:text-[10px] font-bold px-1.5 lg:px-2 py-0.5 rounded border flex items-center gap-0.5 ${tipoConfig.bg} ${tipoConfig.text}`}>
                              <Icon icon={tipoConfig.icon} className="w-2 h-2 lg:w-3 lg:h-3" />
                              {tipoConfig.label}
                            </span>
                            <span className="text-[8px] lg:text-[10px] text-slate-500 font-mono font-bold">
                              {mov.codigo}
                            </span>
                          </div>
                          <h4 className="font-extrabold text-[10px] lg:text-sm text-white mb-0.5 truncate">{mov.producto_nombre}</h4>
                          {mov.motivo && (
                            <p className="text-[8px] lg:text-xs text-slate-400 mb-1 lg:mb-2 truncate">{mov.motivo}</p>
                          )}
                          <div className="flex items-center gap-2 lg:gap-3 text-[8px] lg:text-xs">
                            <span className="text-slate-400">Cantidad:</span>
                            <span className={`font-black text-xs lg:text-sm font-display ${mov.tipo_movimiento === 'entrada' ? 'text-emerald-400' : 'text-rose-400'}`}>
                              {mov.tipo_movimiento === 'entrada' ? '+' : '-'}{mov.cantidad}
                            </span>
                            <span className="text-slate-500">
                              {new Date(mov.fecha).toLocaleString('es-MX', {
                                dateStyle: 'short',
                                timeStyle: 'short',
                              })}
                            </span>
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
      </main>

      {/* Modal Restock */}
      {modalRestock && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-2 lg:p-4 animate-fade-in">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-sm w-full p-3 lg:p-4 shadow-2xl text-white">
            <div className="flex items-center gap-2 lg:gap-3 mb-2 lg:mb-3">
              <div className="w-8 h-8 lg:w-10 lg:h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
                <Icon icon="solar:add-circle-bold" className="w-4 h-4 lg:w-5 lg:h-5" />
              </div>
              <div>
                <h4 className="font-extrabold text-xs lg:text-sm text-white">Restock: {modalRestock.producto_nombre}</h4>
                <p className="text-[10px] lg:text-[11px] text-slate-400">Stock actual: {modalRestock.existencia_actual}</p>
              </div>
            </div>

            <div className="space-y-2 lg:space-y-3 mb-2 lg:mb-3">
              <div>
                <label className="text-[10px] lg:text-xs font-bold text-slate-400 mb-1 block">Cantidad a agregar</label>
                <input
                  type="number"
                  value={cantidad}
                  onChange={(e) => setCantidad(e.target.value)}
                  min="1"
                  className="w-full px-3 lg:px-4 py-2 lg:py-3 bg-slate-950 border border-slate-800 rounded-lg text-[10px] lg:text-sm placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500 font-medium"
                  placeholder="Cantidad"
                  autoFocus
                />
              </div>
              <div>
                <label className="text-[10px] lg:text-xs font-bold text-slate-400 mb-1 block">Motivo (opcional)</label>
                <input
                  type="text"
                  value={motivo}
                  onChange={(e) => setMotivo(e.target.value)}
                  className="w-full px-3 lg:px-4 py-2 lg:py-3 bg-slate-950 border border-slate-800 rounded-lg text-[10px] lg:text-sm placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500 font-medium"
                  placeholder="Ej: Compra mensual, reposición..."
                />
              </div>
            </div>

            <div className="flex gap-1.5 lg:gap-2">
              <button
                onClick={() => setModalRestock(null)}
                className="flex-1 py-2 lg:py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-[10px] lg:text-xs transition cursor-pointer"
              >
                Cancelar
              </button>
              <button
                onClick={handleRestock}
                disabled={!cantidad}
                className="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 disabled:pointer-events-none text-white font-extrabold text-xs transition shadow-lg shadow-emerald-600/20 cursor-pointer"
              >
                Agregar Stock
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal Ajuste */}
      {modalAjuste && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-2 lg:p-4 animate-fade-in">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-sm w-full p-3 lg:p-4 shadow-2xl text-white">
            <div className="flex items-center gap-2 lg:gap-3 mb-2 lg:mb-3">
              <div className="w-8 h-8 lg:w-10 lg:h-10 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-400">
                <Icon icon="solar:settings-bold" className="w-4 h-4 lg:w-5 lg:h-5" />
              </div>
              <div>
                <h4 className="font-extrabold text-xs lg:text-sm text-white">Ajustar: {modalAjuste.producto_nombre}</h4>
                <p className="text-[10px] lg:text-[11px] text-slate-400">Stock actual: {modalAjuste.existencia_actual}</p>
              </div>
            </div>

            <div className="space-y-2 lg:space-y-3 mb-2 lg:mb-3">
              <div>
                <label className="text-[10px] lg:text-xs font-bold text-slate-400 mb-1 block">Tipo de ajuste</label>
                <div className="flex gap-1.5 lg:gap-2">
                  <button
                    onClick={() => setTipoAjuste('salida_merma')}
                    className={`flex-1 py-1.5 lg:py-2 rounded-lg font-bold text-[9px] lg:text-xs transition cursor-pointer ${
                      tipoAjuste === 'salida_merma'
                        ? 'bg-rose-600 text-white shadow-lg shadow-rose-600/20'
                        : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                    }`}
                  >
                    Merma
                  </button>
                  <button
                    onClick={() => setTipoAjuste('ajuste')}
                    className={`flex-1 py-1.5 lg:py-2 rounded-lg font-bold text-[9px] lg:text-xs transition cursor-pointer ${
                      tipoAjuste === 'ajuste'
                        ? 'bg-amber-600 text-white shadow-lg shadow-amber-600/20'
                        : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                    }`}
                  >
                    Ajuste Manual
                  </button>
                </div>
              </div>
              <div>
                <label className="text-[10px] lg:text-xs font-bold text-slate-400 mb-1 block">Cantidad</label>
                <input
                  type="number"
                  value={cantidad}
                  onChange={(e) => setCantidad(e.target.value)}
                  min="1"
                  className="w-full px-3 lg:px-4 py-2 lg:py-3 bg-slate-950 border border-slate-800 rounded-lg text-[10px] lg:text-sm placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-500 font-medium"
                  placeholder="Cantidad"
                />
              </div>
              <div>
                <label className="text-[10px] lg:text-xs font-bold text-slate-400 mb-1 block">Motivo</label>
                <input
                  type="text"
                  value={motivo}
                  onChange={(e) => setMotivo(e.target.value)}
                  className="w-full px-3 lg:px-4 py-2 lg:py-3 bg-slate-950 border border-slate-800 rounded-lg text-[10px] lg:text-sm placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-500 font-medium"
                  placeholder="Ej: Producto dañado, error de conteo..."
                />
              </div>
            </div>

            <div className="flex gap-1.5 lg:gap-2">
              <button
                onClick={() => setModalAjuste(null)}
                className="flex-1 py-2 lg:py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-[10px] lg:text-xs transition cursor-pointer"
              >
                Cancelar
              </button>
              <button
                onClick={handleAjuste}
                disabled={!cantidad || !motivo}
                className="flex-1 py-2 lg:py-2.5 rounded-lg bg-amber-600 hover:bg-amber-500 disabled:opacity-40 disabled:pointer-events-none text-white font-extrabold text-[10px] lg:text-xs transition shadow-lg shadow-amber-600/20 cursor-pointer"
              >
                Registrar Ajuste
              </button>
            </div>
          </div>
        </div>
      )}

      <Footer />
    </div>
  );
}
