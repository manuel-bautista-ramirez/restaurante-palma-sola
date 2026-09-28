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
    <div className="flex min-h-screen flex-col bg-slate-950 text-slate-100 lg:h-dvh lg:min-h-0 lg:overflow-hidden">
      <Navbar />

      <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col p-2 pb-32 sm:p-4 sm:pb-36 lg:min-h-0 lg:overflow-hidden lg:px-6 lg:pb-24 lg:pt-3">
        {/* Header */}
        <div className="mb-2 shrink-0 lg:mb-2">
          <h1 className="mb-0.5 text-base font-black text-white font-display lg:text-lg">Gestión de Inventario</h1>
          <p className="text-[9px] text-slate-400 lg:text-[10px]">Control de stock y movimientos de productos</p>
        </div>

        {/* Stats Cards */}
        <div className="mb-2 grid shrink-0 grid-cols-2 gap-1.5 sm:grid-cols-4 lg:mb-2 lg:gap-2">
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
        <div className="mb-2 flex shrink-0 rounded-lg border border-slate-800 bg-slate-950/80 p-0.5 lg:mb-2">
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
          <div className="flex flex-col overflow-hidden rounded-xl border border-slate-800 bg-slate-900/90 p-2 lg:min-h-0 lg:flex-1 lg:p-3">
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
              <div className="max-h-[45vh] overflow-auto rounded-lg border border-slate-800 lg:max-h-none lg:min-h-0 lg:flex-1">
                <table className="w-full min-w-170 text-left text-xs">
                  <thead className="sticky top-0 z-10 bg-slate-950 text-[9px] uppercase text-slate-400">
                    <tr><th className="px-3 py-2">Producto</th><th className="px-3 py-2">Área</th><th className="px-3 py-2">Existencia</th><th className="px-3 py-2">Mínimo</th><th className="px-3 py-2">Precio</th><th className="px-3 py-2">Estado</th><th className="px-3 py-2 text-right">Acciones</th></tr>
                  </thead>
                  <tbody>
                    {inventario.map((item) => {
                      const estadoConfig = ESTADO_STOCK_CONFIG[item.estado_stock];
                      return (
                        <tr key={item.id} className="border-t border-slate-800 hover:bg-slate-800/30">
                          <td className="px-3 py-2"><p className="font-bold text-white">{item.producto_nombre}</p><p className="text-[10px] text-slate-500">{item.codigo} · {item.categoria_nombre}</p></td>
                          <td className="px-3 py-2 capitalize text-slate-300">{item.area}</td>
                          <td className="px-3 py-2 font-bold text-white">{item.existencia_actual}</td>
                          <td className="px-3 py-2 text-slate-400">{item.existencia_minima}</td>
                          <td className="px-3 py-2 font-semibold text-emerald-300">${item.precio.toFixed(2)}</td>
                          <td className="px-3 py-2"><span className={`inline-flex items-center gap-1 rounded border px-2 py-1 text-[10px] font-bold ${estadoConfig.bg} ${estadoConfig.border} ${estadoConfig.text}`}><Icon icon={estadoConfig.icon} />{estadoConfig.label}</span></td>
                          <td className="px-3 py-2"><div className="flex justify-end gap-1.5">
                            <button aria-label={`Agregar stock a ${item.producto_nombre}`} title="Restock" onClick={() => { setModalRestock(item); setCantidad(''); setMotivo(''); }} className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-2 py-1.5 text-[10px] font-bold text-white hover:bg-emerald-500"><Icon icon="solar:add-circle-bold" />Restock</button>
                            <button aria-label={`Ajustar stock de ${item.producto_nombre}`} title="Ajustar" onClick={() => { setModalAjuste(item); setCantidad(''); setMotivo(''); setTipoAjuste('salida_merma'); }} className="inline-flex items-center gap-1 rounded-md bg-amber-600 px-2 py-1.5 text-[10px] font-bold text-white hover:bg-amber-500"><Icon icon="solar:settings-bold" />Ajustar</button>
                          </div></td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* Movimientos List */}
        {showMovimientos && (
          <div className="flex flex-col overflow-hidden rounded-xl border border-slate-800 bg-slate-900/90 p-2 lg:min-h-0 lg:flex-1 lg:p-3">
            {movimientos.length === 0 ? (
              <div className="text-center py-8 lg:py-12 text-slate-500">
                <Icon icon="solar:clock-circle-bold" className="w-8 h-8 lg:w-12 lg:h-12 mx-auto mb-2 lg:mb-3 opacity-30" />
                <p className="text-[10px] lg:text-sm font-bold text-slate-400">No hay movimientos registrados</p>
              </div>
            ) : (
              <div className="max-h-[45vh] overflow-auto rounded-lg border border-slate-800 lg:max-h-none lg:min-h-0 lg:flex-1">
                <table className="w-full min-w-155 text-left text-xs">
                  <thead className="sticky top-0 z-10 bg-slate-950 text-[9px] uppercase text-slate-400">
                    <tr><th className="px-3 py-2">Tipo</th><th className="px-3 py-2">Producto</th><th className="px-3 py-2">Cantidad</th><th className="px-3 py-2">Motivo</th><th className="px-3 py-2">Fecha</th></tr>
                  </thead>
                  <tbody>
                    {movimientos.map((mov) => {
                      const tipoConfig = TIPO_MOVIMIENTO_CONFIG[mov.tipo_movimiento];
                      return (
                        <tr key={mov.id} className="border-t border-slate-800 hover:bg-slate-800/30">
                          <td className="px-3 py-2"><span className={`inline-flex items-center gap-1 rounded border px-2 py-1 text-[10px] font-bold ${tipoConfig.bg} ${tipoConfig.text}`}><Icon icon={tipoConfig.icon} />{tipoConfig.label}</span></td>
                          <td className="px-3 py-2"><p className="font-bold text-white">{mov.producto_nombre}</p><p className="text-[10px] text-slate-500">{mov.codigo}</p></td>
                          <td className={`px-3 py-2 font-bold ${mov.tipo_movimiento === 'entrada' ? 'text-emerald-400' : 'text-rose-400'}`}>{mov.tipo_movimiento === 'entrada' ? '+' : '-'}{mov.cantidad}</td>
                          <td className="max-w-56 truncate px-3 py-2 text-slate-400">{mov.motivo || '—'}</td>
                          <td className="whitespace-nowrap px-3 py-2 text-slate-400">{new Date(mov.fecha).toLocaleString('es-MX', { dateStyle: 'short', timeStyle: 'short' })}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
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
