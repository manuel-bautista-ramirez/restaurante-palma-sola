'use client';

import { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Navbar from '@/components/layout/Navbar';
import { api } from '@/services/api';
import { useToastStore } from '@/stores/toastStore';
import { Icon } from '@iconify/react';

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
  const [ventasData, setVentasData] = useState<any>(null);
  const [ventasPorMetodo, setVentasPorMetodo] = useState<any[]>([]);
  const [topProductos, setTopProductos] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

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
    <div className="h-screen bg-slate-950 text-slate-100 flex flex-col overflow-hidden">
      <Navbar />

      <div className="flex-1 max-w-7xl w-full mx-auto p-2 sm:p-3 overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between mb-3 lg:mb-4">
          <div>
            <h1 className="text-lg lg:text-xl font-black text-white font-display mb-0.5">Reportes de Ventas</h1>
            <p className="text-[10px] lg:text-xs text-slate-400">Análisis de ventas por período</p>
          </div>
          <button
            onClick={() => router.push('/dashboard')}
            className="flex items-center gap-1.5 lg:gap-2 px-2 lg:px-3 py-1 lg:py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-300 hover:text-white hover:bg-slate-800 text-[10px] lg:text-xs font-bold transition cursor-pointer"
          >
            <Icon icon="solar:arrow-left-bold" className="w-3 h-3 lg:w-4 lg:h-4" />
            <span className="hidden sm:inline">Volver al Dashboard</span>
            <span className="sm:hidden">Volver</span>
          </button>
        </div>

        {/* Selector de Período */}
        <div className="flex bg-slate-950/80 p-0.5 rounded-xl border border-slate-800 mb-2 lg:mb-3 overflow-x-auto">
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
          <div className="flex items-center justify-center py-20">
            <div className="inline-block animate-spin rounded-full h-10 w-10 border-b-2 border-emerald-500"></div>
          </div>
        ) : ventasData ? (
          <div className="space-y-2">
            {/* Resumen General */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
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
            <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-2">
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
            <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-2">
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
                <div className="max-h-32 overflow-y-auto pr-1 scrollbar-thin border border-slate-800 rounded">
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
                      {topProductos.map((producto, index) => (
                        <tr key={producto.id} className="border-b border-slate-800 hover:bg-slate-800/50 transition">
                          <td className="p-1.5">
                            <div className="w-3 h-3 rounded bg-slate-800 flex items-center justify-center font-black text-emerald-400 font-display text-[8px]">
                              #{index + 1}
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
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Detalle de Ventas por Día */}
            {ventasData.datos.length > 0 && (
              <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-2">
                <h3 className="font-extrabold text-[10px] text-white mb-1.5 flex items-center gap-1.5">
                  <Icon icon="solar:calendar-bold" className="w-2.5 h-2.5 text-purple-400" />
                  Detalle de Ventas por Día
                </h3>
                <div className="space-y-1">
                  {ventasData.datos.map((dia: any) => (
                    <div key={dia.fecha} className="border border-slate-800 rounded-lg p-1.5">
                      <div className="flex items-center justify-between mb-1">
                        <div className="flex items-center gap-1">
                          <Icon icon="solar:calendar-bold" className="w-2 h-2 text-purple-400" />
                          <span className="font-extrabold text-[9px] text-white">{dia.fecha}</span>
                        </div>
                        <span className="font-black text-[10px] text-emerald-400 font-display">
                          ${dia.total_ventas.toFixed(2)}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1 text-[7px]">
                        <div>
                          <span className="text-slate-400">Cuentas:</span>
                          <span className="font-bold ml-1">{dia.total_cuentas}</span>
                        </div>
                        <div>
                          <span className="text-slate-400">Comandas:</span>
                          <span className="font-bold ml-1">{dia.total_comandas}</span>
                        </div>
                        <div>
                          <span className="text-slate-400">Platillos:</span>
                          <span className="font-bold ml-1">{dia.total_platillos}</span>
                        </div>
                        <div>
                          <span className="text-slate-400">Efectivo:</span>
                          <span className="font-bold ml-1">${dia.ventas_efectivo.toFixed(2)}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div className="text-center py-12 text-slate-500">
            <Icon icon="solar:chart-bold" className="w-12 h-12 mx-auto mb-3 opacity-30" />
            <p className="text-sm font-bold text-slate-400">No hay datos de ventas</p>
          </div>
        )}
      </div>
    </div>
  );
}