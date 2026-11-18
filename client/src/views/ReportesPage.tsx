'use client';

import { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
import { api, type ReporteVentasPeriodo, type TopProducto, type VentaPorMetodo } from '@/services/api';
import { useToastStore } from '@/stores/toastStore';
import Icon from '@/components/ui/Icon';
import { usePagination } from '@/components/providers/PaginationProvider';
import PaginationControls from '@/components/ui/PaginationControls';

type Periodo = 'dia' | 'semana' | 'quincena' | 'mes';

const PERIODO_CONFIG: Record<Periodo, { label: string; icon: string; dias: number }> = {
  dia: { label: 'Hoy', icon: 'solar:calendar-bold', dias: 1 },
  semana: { label: 'Última Semana', icon: 'solar:calendar-date-bold', dias: 7 },
  quincena: { label: 'Últimos 15 Días', icon: 'solar:calendar-bold-duotone', dias: 15 },
  mes: { label: 'Último Mes', icon: 'solar:calendar-days-bold', dias: 30 },
};

export default function ReportesPage() {
  const router = useRouter();
  const { addToast } = useToastStore();

  const [periodoActivo, setPeriodoActivo] = useState<Periodo>('dia');
  const [ventasData, setVentasData] = useState<ReporteVentasPeriodo | null>(null);
  const [ventasPorMetodo, setVentasPorMetodo] = useState<VentaPorMetodo[]>([]);
  const [topProductos, setTopProductos] = useState<TopProducto[]>([]);
  const [loading, setLoading] = useState(true);

  const topProductosPagination = usePagination({
    data: topProductos,
    initialPageSize: 5,
    pageSizeOptions: [5, 10, 20],
  });

  const ventasDias = ventasData?.datos || [];
  const ventasDiasPagination = usePagination({
    data: ventasDias,
    initialPageSize: 7,
    pageSizeOptions: [7, 14, 30],
  });

  const cargarReportes = useCallback(async () => {
    try {
      setLoading(true);
      const [ventas, metodo, productos] = await Promise.all([
        api.getVentasPorPeriodo(periodoActivo),
        api.getVentasPorMetodo(periodoActivo),
        api.getTopProductos(10),
      ]);

      setVentasData(ventas);
      setVentasPorMetodo(metodo);
      setTopProductos(productos);
    } catch (err) {
      console.error('Error al cargar reportes:', err);
      addToast({
        title: 'Error',
        description: 'No se pudieron cargar los reportes',
        type: 'warning',
        duration: 3000,
      });
    } finally {
      setLoading(false);
    }
  }, [periodoActivo, addToast]);

  useEffect(() => {
    cargarReportes();
  }, [cargarReportes]);

  const metodoPagoIcon: Record<string, string> = {
    efectivo: 'solar:wallet-money-bold',
    tarjeta: 'solar:card-bold',
    tarjeta_credito: 'solar:card-recive-bold',
    tarjeta_debito: 'solar:card-send-bold',
    transferencia: 'solar:transfer-horizontal-bold',
  };

  const metodoPagoColor: Record<string, string> = {
    efectivo: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
    tarjeta: 'bg-blue-500/20 text-blue-300 border-blue-500/40',
    tarjeta_credito: 'bg-purple-500/20 text-purple-300 border-purple-500/40',
    tarjeta_debito: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40',
    transferencia: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
  };

  return (
    <div className="flex h-screen flex-col bg-slate-950 text-slate-100 overflow-hidden">
      <Navbar />

      <main className="mx-auto flex w-full max-w-7xl flex-1 flex-col p-3 pb-32 sm:p-4 sm:pb-36 lg:px-6 lg:pb-24 lg:pt-3 overflow-y-auto">
        {/* Header */}
        <div className="mb-2 shrink-0 lg:mb-2">
          <h1 className="mb-0.5 text-base font-black text-white font-display lg:text-lg">Reportes de Ventas</h1>
          <p className="text-[9px] text-slate-400 lg:text-[10px]">Análisis de ventas por período</p>
        </div>

        {/* Selector de Período */}
        <div className="mb-2 flex shrink-0 overflow-x-auto rounded-xl border border-slate-800 bg-slate-950/80 p-0.5 lg:mb-2">
          {(Object.keys(PERIODO_CONFIG) as Periodo[]).map((periodo) => {
            const config = PERIODO_CONFIG[periodo];
            const isActive = periodoActivo === periodo;
            return (
              <button
                key={periodo}
                onClick={() => setPeriodoActivo(periodo)}
                className={`shrink-0 py-1.5 lg:py-2 px-2 lg:px-3 rounded-lg text-[9px] lg:text-xs font-black flex items-center justify-center gap-1 lg:gap-1.5 transition-all cursor-pointer whitespace-nowrap ${
                  isActive
                    ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/30'
                    : 'text-slate-400 hover:text-white hover:bg-slate-900/50'
                }`}
              >
                <Icon icon={config.icon} className="w-3 h-3 lg:w-3.5 lg:h-3.5" />
                <span className="hidden sm:inline">{config.label}</span>
                <span className="sm:hidden">
                  {periodo === 'dia' ? 'Hoy' : periodo === 'semana' ? 'Semana' : periodo === 'quincena' ? '15 Días' : 'Mes'}
                </span>
              </button>
            );
          })}
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-20 lg:min-h-0 lg:flex-1">
            <div className="inline-block animate-spin rounded-full h-10 w-10 border-b-2 border-emerald-500"></div>
          </div>
        ) : ventasData ? (
                  <div className="space-y-2 lg:grid lg:h-full lg:min-h-0 lg:flex-1 lg:grid-cols-2 lg:grid-rows-[auto_minmax(0,1fr)_minmax(0,1fr)] lg:gap-2 lg:space-y-0">
            {/* Resumen General */}
            <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4 lg:col-span-2">
              <div className="bg-slate-900/80 border border-slate-800 rounded-lg p-1.5">
                <div className="flex items-center gap-1.5">
                  <div className="w-5 h-5 rounded bg-emerald-500/20 flex items-center justify-center">
                    <Icon icon="solar:wallet-money-bold" className="w-2.5 h-2.5 text-emerald-400" />
                  </div>
                  <div>
                    <p className="text-[8px] text-slate-400 font-bold">Ventas Totales</p>
                    <p className="text-xs font-black text-emerald-400 font-display">
                      ${ventasData.resumen.total_ventas.toFixed(2)}
                    </p>
                  </div>
                </div>
              </div>
              <div className="bg-slate-900/80 border border-slate-800 rounded-lg p-1.5">
                <div className="flex items-center gap-1.5">
                  <div className="w-5 h-5 rounded bg-blue-500/20 flex items-center justify-center">
                    <Icon icon="solar:document-text-bold" className="w-2.5 h-2.5 text-blue-400" />
                  </div>
                  <div>
                    <p className="text-[8px] text-slate-400 font-bold">Cuentas</p>
                    <p className="text-xs font-black text-blue-400 font-display">
                      {ventasData.resumen.total_cuentas}
                    </p>
                  </div>
                </div>
              </div>
              <div className="bg-slate-900/80 border border-slate-800 rounded-lg p-1.5">
                <div className="flex items-center gap-1.5">
                  <div className="w-5 h-5 rounded bg-purple-500/20 flex items-center justify-center">
                    <Icon icon="solar:notes-bold" className="w-2.5 h-2.5 text-purple-400" />
                  </div>
                  <div>
                    <p className="text-[8px] text-slate-400 font-bold">Comandas</p>
                    <p className="text-xs font-black text-purple-400 font-display">
                      {ventasData.resumen.total_comandas}
                    </p>
                  </div>
                </div>
              </div>
              <div className="bg-slate-900/80 border border-slate-800 rounded-lg p-1.5">
                <div className="flex items-center gap-1.5">
                  <div className="w-5 h-5 rounded bg-amber-500/20 flex items-center justify-center">
                    <Icon icon="solar:dish-bold" className="w-2.5 h-2.5 text-amber-400" />
                  </div>
                  <div>
                    <p className="text-[8px] text-slate-400 font-bold">Platillos</p>
                    <p className="text-xs font-black text-amber-400 font-display">
                      {ventasData.resumen.total_platillos}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Ventas por Método de Pago */}
            <div className="rounded-xl border border-slate-800 bg-slate-900/90 p-2 lg:min-h-0">
              <h3 className="font-extrabold text-[10px] text-white mb-1.5 flex items-center gap-1.5">
                <Icon icon="solar:card-bold" className="w-2.5 h-2.5 text-emerald-400" />
                Ventas por Método de Pago
              </h3>
              {ventasPorMetodo.length === 0 ? (
                <p className="text-slate-500 text-[9px]">No hay datos de ventas por método</p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-1.5">
                  {ventasPorMetodo.map((venta) => (
                    <div
                      key={venta.metodo_pago}
                      className={`border rounded-lg p-1.5 ${metodoPagoColor[venta.metodo_pago] || 'bg-slate-800 border-slate-700'}`}
                    >
                      <div className="flex items-center gap-1.5 mb-0.5">
                        <Icon icon={metodoPagoIcon[venta.metodo_pago] || 'solar:card-bold'} className="w-3 h-3" />
                        <span className="font-extrabold text-[9px] capitalize">{venta.metodo_pago.replace('_', ' ')}</span>
                      </div>
                      <div className="space-y-0.5">
                        <div className="flex justify-between text-[8px]">
                          <span className="text-slate-400">Transacciones:</span>
                          <span className="font-bold">{venta.cantidad_transacciones}</span>
                        </div>
                        <div className="flex justify-between text-[8px]">
                          <span className="text-slate-400">Total:</span>
                          <span className="font-bold font-display">${venta.total.toFixed(2)}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Top Productos */}
            <div className="rounded-xl border border-slate-800 bg-slate-900/90 p-2 lg:flex lg:min-h-0 lg:flex-col">
              <h3 className="font-extrabold text-[10px] text-white mb-1.5 flex items-center gap-1.5">
                <Icon icon="solar:star-bold" className="w-2.5 h-2.5 text-amber-400" />
                Top 10 Productos Más Vendidos
              </h3>
              {topProductos.length === 0 ? (
                <p className="text-slate-500 text-[9px]">No hay datos de productos vendidos</p>
              ) : topProductos.length <= 5 ? (
                // Mostrar como cards cuando hay 5 o menos elementos
                <div className="space-y-1">
                  {topProductos.map((producto, index) => (
                    <div
                      key={producto.id}
                      className="border border-slate-800 rounded-lg p-1.5 flex items-center justify-between gap-1.5"
                    >
                      <div className="flex items-center gap-1.5">
                        <div className="w-4 h-4 rounded bg-slate-800 flex items-center justify-center font-black text-emerald-400 font-display text-[9px]">
                          #{index + 1}
                        </div>
                        <div>
                          <p className="font-extrabold text-[9px] text-white truncate">{producto.nombre}</p>
                          <p className="text-[7px] text-slate-400">{producto.categoria} • {producto.area}</p>
                        </div>
                      </div>
                      <div className="text-right">
                        <p className="font-black text-[10px] text-emerald-400 font-display">{producto.total_vendidos}</p>
                        <p className="text-[7px] text-slate-400">vendidos</p>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                // Mostrar como tabla con scroll cuando hay más de 5 elementos
                <div className="max-h-32 overflow-y-auto rounded border border-slate-800 pr-1 scrollbar-thin lg:max-h-none lg:min-h-0 lg:flex-1">
                  <table className="w-full">
                    <thead className="bg-slate-950/50 sticky top-0">
                      <tr>
                        <th className="text-left p-1.5 text-[8px] font-extrabold text-slate-400 uppercase tracking-wider">#</th>
                        <th className="text-left p-1.5 text-[8px] font-extrabold text-slate-400 uppercase tracking-wider">Producto</th>
                        <th className="text-left p-1.5 text-[8px] font-extrabold text-slate-400 uppercase tracking-wider">Categoría</th>
                        <th className="text-left p-1.5 text-[8px] font-extrabold text-slate-400 uppercase tracking-wider">Área</th>
                        <th className="text-right p-1.5 text-[8px] font-extrabold text-slate-400 uppercase tracking-wider">Vendidos</th>
                      </tr>
                    </thead>
                    <tbody>
                      {topProductosPagination.paginatedData.map((producto, index) => {
                        const ranking = (topProductosPagination.page - 1) * topProductosPagination.pageSize + index + 1;
                        return (
                          <tr key={producto.id} className="border-b border-slate-800 hover:bg-slate-800/50 transition">
                            <td className="p-1.5">
                              <div className="w-3 h-3 rounded bg-slate-800 flex items-center justify-center font-black text-emerald-400 font-display text-[8px]">
                                #{ranking}
                              </div>
                            </td>
                            <td className="p-1.5">
                              <p className="font-extrabold text-[8px] text-white truncate">{producto.nombre}</p>
                            </td>
                            <td className="p-1.5">
                              <p className="text-[7px] text-slate-400">{producto.categoria}</p>
                            </td>
                            <td className="p-1.5">
                              <p className="text-[7px] text-slate-400 capitalize">{producto.area}</p>
                            </td>
                            <td className="p-1.5 text-right">
                              <p className="font-black text-[9px] text-emerald-400 font-display">{producto.total_vendidos}</p>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                  <PaginationControls pagination={topProductosPagination} compact={true} itemLabel="platillos" />
                </div>
              )}
            </div>

            {/* Detalle de Ventas por Día */}
            {ventasData.datos.length > 0 && (
              <div className="rounded-xl border border-slate-800 bg-slate-900/90 p-2 lg:col-span-2 lg:flex lg:min-h-0 lg:flex-col">
                <h3 className="font-extrabold text-[10px] text-white mb-1.5 flex items-center gap-1.5">
                  <Icon icon="solar:calendar-bold" className="w-2.5 h-2.5 text-purple-400" />
                  Detalle de Ventas por Día
                </h3>
                <div className="max-h-32 overflow-auto rounded border border-slate-800 lg:max-h-none lg:min-h-0 lg:flex-1">
                  <table className="w-full text-left text-[8px]">
                    <thead className="sticky top-0 z-10 bg-slate-950 text-[7px] uppercase text-slate-400">
                      <tr>
                        <th className="p-1.5">Fecha</th>
                        <th className="p-1.5">Ventas</th>
                        <th className="p-1.5">Cuentas</th>
                        <th className="p-1.5">Comandas</th>
                        <th className="p-1.5">Platillos</th>
                        <th className="p-1.5 text-right">Efectivo</th>
                      </tr>
                    </thead>
                    <tbody>
                      {ventasDiasPagination.paginatedData.map((dia) => (
                        <tr key={dia.fecha} className="border-t border-slate-800">
                          <td className="p-1.5 font-semibold text-white">{dia.fecha}</td>
                          <td className="p-1.5 font-bold text-emerald-400">${dia.total_ventas.toFixed(2)}</td>
                          <td className="p-1.5">{dia.total_cuentas}</td>
                          <td className="p-1.5">{dia.total_comandas}</td>
                          <td className="p-1.5">{dia.total_platillos}</td>
                          <td className="p-1.5 text-right">${dia.ventas_efectivo.toFixed(2)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <PaginationControls pagination={ventasDiasPagination} compact={true} itemLabel="días" />
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="py-12 text-center text-slate-500 lg:min-h-0 lg:flex-1">
            <Icon icon="solar:chart-bold" className="w-12 h-12 mx-auto mb-3 opacity-30" />
            <p className="text-sm font-bold text-slate-400">No hay datos de ventas</p>
          </div>
        )}
      </main>

      <Footer />
    </div>
  );
}
