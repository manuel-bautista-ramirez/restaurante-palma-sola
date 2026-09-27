'use client';

import { useState, useEffect, useCallback } from 'react';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
import TicketTermicoModal from '@/components/ui/TicketTermicoModal';
import { api, VentaTicket, VentasResumen, FiltrosVentas } from '@/services/api';
import { useSocketCaja } from '@/services/useSocketCaja';
import { useToastStore } from '@/stores/toastStore';
import { Icon } from '@iconify/react';

export default function VentasPage() {
  const [ventas, setVentas] = useState<VentaTicket[]>([]);
  const [resumen, setResumen] = useState<VentasResumen>({
    totalVentas: 0,
    totalMonto: 0,
    ticketPromedio: 0,
    totalEfectivo: 0,
    totalTarjeta: 0,
    totalTransferencia: 0,
  });
  const [loading, setLoading] = useState(true);
  const [ticketSeleccionado, setTicketSeleccionado] = useState<VentaTicket | null>(null);

  // Filtros
  const [periodo, setPeriodo] = useState<'hoy' | 'ayer' | 'semana' | 'mes' | 'todos' | 'custom'>('hoy');
  const [fechaInicio, setFechaInicio] = useState('');
  const [fechaFin, setFechaFin] = useState('');
  const [metodoPago, setMetodoPago] = useState<string>('todos');
  const [search, setSearch] = useState('');
  const { addToast } = useToastStore();

  const cargarVentas = useCallback(async () => {
    setLoading(true);
    try {
      const filtros: FiltrosVentas = {};

      if (periodo === 'custom') {
        if (fechaInicio) filtros.fechaInicio = fechaInicio;
        if (fechaFin) filtros.fechaFin = fechaFin;
      } else {
        filtros.periodo = periodo;
      }

      if (metodoPago !== 'todos') {
        filtros.metodoPago = metodoPago;
      }

      if (search.trim()) {
        filtros.search = search.trim();
      }

      const res = await api.getVentas(filtros);
      setVentas(res.ventas || []);
      setResumen(res.resumen || {
        totalVentas: 0,
        totalMonto: 0,
        ticketPromedio: 0,
        totalEfectivo: 0,
        totalTarjeta: 0,
        totalTransferencia: 0,
      });
    } catch (err: any) {
      console.error('Error al cargar ventas:', err);
      addToast({
        title: 'Error de carga',
        description: 'No se pudieron obtener las ventas. Intente nuevamente.',
        type: 'warning',
        duration: 3500,
      });
    } finally {
      setLoading(false);
    }
  }, [periodo, fechaInicio, fechaFin, metodoPago, search, addToast]);

  useEffect(() => {
    cargarVentas();
  }, [cargarVentas]);

  // Actualización en tiempo real ante nuevos pagos procesados
  useSocketCaja(() => {
    cargarVentas();
  });

  const formatearFecha = (fechaStr: string) => {
    try {
      const d = new Date(fechaStr);
      return d.toLocaleString('es-MX', {
        dateStyle: 'short',
        timeStyle: 'short',
      });
    } catch {
      return fechaStr;
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-white flex flex-col font-sans selection:bg-emerald-500 selection:text-black">
      <Navbar />

      <main className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-6 lg:p-8 pb-40 space-y-6">
        {/* Cabecera y Título */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-slate-900/60 backdrop-blur-xl border border-slate-800/80 rounded-3xl p-5 sm:p-6 shadow-2xl">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-linear-to-br from-emerald-500/20 to-teal-500/20 border border-emerald-500/40 text-emerald-400 flex items-center justify-center shadow-lg shadow-emerald-500/10">
              <Icon icon="solar:bill-check-bold" className="w-7 h-7" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-black font-display tracking-tight text-white flex items-center gap-2">
                Historial de Ventas y Tickets
                <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 font-mono font-bold">
                  POS
                </span>
              </h1>
              <p className="text-xs sm:text-sm text-slate-400">
                Consulta los tickets liquidados y reimprime comprobantes para impresora térmica (58mm / 80mm).
              </p>
            </div>
          </div>

          <button
            onClick={() => cargarVentas()}
            disabled={loading}
            className="self-start sm:self-auto px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 active:scale-95 text-slate-200 hover:text-white text-xs font-bold transition flex items-center gap-2 border border-slate-700/80 cursor-pointer shadow-md"
          >
            <Icon icon="solar:refresh-bold" className={`w-4 h-4 text-emerald-400 ${loading ? 'animate-spin' : ''}`} />
            <span>Actualizar</span>
          </button>
        </div>

        {/* Tarjetas de Resumen Estadístico */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <div className="bg-slate-900/70 border border-slate-800 rounded-2xl p-4 sm:p-5 shadow-lg relative overflow-hidden group hover:border-emerald-500/40 transition">
            <div className="flex items-center justify-between text-slate-400 mb-2">
              <span className="text-xs font-bold uppercase tracking-wider">Ventas Totales</span>
              <Icon icon="solar:dollar-bold" className="w-5 h-5 text-emerald-400 group-hover:scale-110 transition-transform" />
            </div>
            <div className="text-xl sm:text-2xl font-black text-white font-display">
              ${resumen.totalMonto.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
            </div>
            <p className="text-[10px] text-slate-500 mt-1">Ingresos acumulados en el filtro</p>
          </div>

          <div className="bg-slate-900/70 border border-slate-800 rounded-2xl p-4 sm:p-5 shadow-lg relative overflow-hidden group hover:border-teal-500/40 transition">
            <div className="flex items-center justify-between text-slate-400 mb-2">
              <span className="text-xs font-bold uppercase tracking-wider">Tickets Emitidos</span>
              <Icon icon="solar:receipt-bold" className="w-5 h-5 text-teal-400 group-hover:scale-110 transition-transform" />
            </div>
            <div className="text-xl sm:text-2xl font-black text-white font-display">
              {resumen.totalVentas} <span className="text-xs font-medium text-slate-400">tickets</span>
            </div>
            <p className="text-[10px] text-slate-500 mt-1">Cuentas cerradas y cobradas</p>
          </div>

          <div className="bg-slate-900/70 border border-slate-800 rounded-2xl p-4 sm:p-5 shadow-lg relative overflow-hidden group hover:border-cyan-500/40 transition">
            <div className="flex items-center justify-between text-slate-400 mb-2">
              <span className="text-xs font-bold uppercase tracking-wider">Ticket Promedio</span>
              <Icon icon="solar:chart-2-bold" className="w-5 h-5 text-cyan-400 group-hover:scale-110 transition-transform" />
            </div>
            <div className="text-xl sm:text-2xl font-black text-emerald-400 font-display">
              ${resumen.ticketPromedio.toFixed(2)}
            </div>
            <p className="text-[10px] text-slate-500 mt-1">Consumo promedio por mesa</p>
          </div>

          <div className="bg-slate-900/70 border border-slate-800 rounded-2xl p-4 sm:p-5 shadow-lg relative overflow-hidden group hover:border-blue-500/40 transition">
            <div className="flex items-center justify-between text-slate-400 mb-2">
              <span className="text-xs font-bold uppercase tracking-wider">Métodos de Pago</span>
              <Icon icon="solar:card-transfer-bold" className="w-5 h-5 text-blue-400 group-hover:scale-110 transition-transform" />
            </div>
            <div className="space-y-1 text-xs">
              <div className="flex justify-between text-slate-300">
                <span>Efectivo:</span>
                <span className="font-bold text-white">${resumen.totalEfectivo.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-slate-300">
                <span>Tarjeta:</span>
                <span className="font-bold text-white">${resumen.totalTarjeta.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-slate-300">
                <span>Transf.:</span>
                <span className="font-bold text-white">${resumen.totalTransferencia.toFixed(2)}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Barra de Filtros */}
        <div className="bg-slate-900/70 border border-slate-800/90 rounded-3xl p-4 sm:p-5 shadow-xl space-y-4">
          {/* Botones de Período Rápido */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5 bg-slate-950/80 p-1 rounded-2xl border border-slate-800">
              {(
                [
                  { id: 'hoy', label: 'Hoy' },
                  { id: 'ayer', label: 'Ayer' },
                  { id: 'semana', label: 'Últimos 7 Días' },
                  { id: 'mes', label: 'Este Mes' },
                  { id: 'todos', label: 'Todos' },
                  { id: 'custom', label: 'Rango Fecha' },
                ] as const
              ).map((p) => (
                <button
                  key={p.id}
                  onClick={() => setPeriodo(p.id)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                    periodo === p.id
                      ? 'bg-emerald-600 text-white shadow-md shadow-emerald-600/30'
                      : 'text-slate-400 hover:text-white hover:bg-slate-850'
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>

            {/* Selector Método de Pago */}
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-slate-400 hidden sm:inline">Método:</span>
              <select
                value={metodoPago}
                onChange={(e) => setMetodoPago(e.target.value)}
                className="bg-slate-950 border border-slate-700/80 rounded-xl px-3 py-1.5 text-xs text-slate-200 font-medium focus:outline-none focus:border-emerald-500 cursor-pointer"
              >
                <option value="todos">Todos los métodos</option>
                <option value="efectivo">Solo Efectivo</option>
                <option value="tarjeta">Solo Tarjeta</option>
                <option value="transferencia">Solo Transferencia</option>
              </select>
            </div>
          </div>

          {/* Rango de Fechas Personalizado si aplica */}
          {periodo === 'custom' && (
            <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-slate-800">
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-400 font-bold">Desde:</span>
                <input
                  type="date"
                  value={fechaInicio}
                  onChange={(e) => setFechaInicio(e.target.value)}
                  className="bg-slate-950 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-400 font-bold">Hasta:</span>
                <input
                  type="date"
                  value={fechaFin}
                  onChange={(e) => setFechaFin(e.target.value)}
                  className="bg-slate-950 border border-slate-700 rounded-xl px-3 py-1.5 text-xs text-slate-200 focus:outline-none focus:border-emerald-500"
                />
              </div>

              <button
                onClick={() => cargarVentas()}
                className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold transition shadow-md cursor-pointer"
              >
                Filtrar Fechas
              </button>
            </div>
          )}

          {/* Buscador de Tickets */}
          <div className="relative">
            <Icon icon="solar:magnifer-bold" className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
            <input
              type="text"
              placeholder="Buscar por Folio (#TKT-00001), Mesa (#1), Cajero o Mesero..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full bg-slate-950/90 border border-slate-800 rounded-2xl pl-10 pr-4 py-2.5 text-xs text-slate-200 placeholder-slate-500 focus:outline-none focus:border-emerald-500 transition shadow-inner"
            />
            {search && (
              <button
                onClick={() => setSearch('')}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white"
              >
                <Icon icon="solar:close-circle-bold" className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Listado de Ventas / Tickets */}
        {loading ? (
          <div className="bg-slate-900/60 border border-slate-800 rounded-3xl p-12 text-center shadow-xl">
            <div className="inline-block animate-spin rounded-full h-8 w-8 border-3 border-emerald-500 border-t-transparent mb-3" />
            <p className="text-sm font-bold text-slate-300">Cargando tickets de venta...</p>
          </div>
        ) : ventas.length === 0 ? (
          <div className="bg-slate-900/50 border border-slate-800 rounded-3xl p-12 text-center space-y-3 shadow-xl">
            <div className="w-16 h-16 rounded-3xl bg-slate-800/80 border border-slate-700 text-slate-500 mx-auto flex items-center justify-center">
              <Icon icon="solar:bill-cross-bold" className="w-8 h-8" />
            </div>
            <h3 className="text-base sm:text-lg font-bold text-white font-display">
              No se encontraron ventas
            </h3>
            <p className="text-xs text-slate-400 max-w-md mx-auto">
              No hay tickets registrados con los filtros seleccionados. Cambia el período o realiza nuevos cobros en la sección de Caja.
            </p>
          </div>
        ) : (
          <div className="bg-slate-900/70 border border-slate-800/90 rounded-3xl shadow-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-950/80 border-b border-slate-800 text-[11px] font-bold text-slate-400 uppercase tracking-wider">
                    <th className="py-3.5 px-4 sm:px-6">Folio / Ticket</th>
                    <th className="py-3.5 px-4">Mesa</th>
                    <th className="py-3.5 px-4">Fecha y Hora</th>
                    <th className="py-3.5 px-4 hidden md:table-cell">Personal</th>
                    <th className="py-3.5 px-4 hidden lg:table-cell">Consumo</th>
                    <th className="py-3.5 px-4">Pago</th>
                    <th className="py-3.5 px-4 text-right">Total</th>
                    <th className="py-3.5 px-4 sm:px-6 text-center">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 text-xs">
                  {ventas.map((venta) => {
                    const cantProductos = venta.items.reduce((sum, item) => sum + item.cantidad, 0);

                    return (
                      <tr
                        key={venta.id}
                        className="hover:bg-slate-850/60 transition-colors group cursor-pointer"
                        onClick={() => setTicketSeleccionado(venta)}
                      >
                        {/* Folio */}
                        <td className="py-3.5 px-4 sm:px-6 whitespace-nowrap">
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-black text-emerald-400 bg-emerald-950/60 border border-emerald-500/30 px-2 py-0.5 rounded-lg text-xs">
                              {venta.folio}
                            </span>
                          </div>
                        </td>

                        {/* Mesa */}
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span className="inline-flex items-center gap-1 font-bold text-white bg-slate-800 px-2.5 py-1 rounded-xl border border-slate-700 text-xs">
                            <Icon icon="solar:table-bold" className="w-3.5 h-3.5 text-teal-400" />
                            Mesa #{venta.mesa_numero}
                          </span>
                        </td>

                        {/* Fecha */}
                        <td className="py-3.5 px-4 whitespace-nowrap text-slate-300">
                          {formatearFecha(String(venta.fecha_cierre || venta.fecha_apertura))}
                        </td>

                        {/* Personal (Mesero / Cajero) */}
                        <td className="py-3.5 px-4 hidden md:table-cell whitespace-nowrap">
                          <div className="space-y-0.5 text-[11px]">
                            <p className="text-slate-200 font-semibold">
                              <span className="text-slate-500 font-normal">Mesero:</span> {venta.mesero_nombre || 'N/A'}
                            </p>
                            <p className="text-slate-400">
                              <span className="text-slate-500 font-normal">Cajero:</span> {venta.cajero_nombre || 'Cajero'}
                            </p>
                          </div>
                        </td>

                        {/* Consumo */}
                        <td className="py-3.5 px-4 hidden lg:table-cell max-w-xs truncate text-slate-400">
                          <div className="text-[11px]">
                            <span className="font-bold text-slate-300">{cantProductos} producto(s): </span>
                            {venta.items.map((it) => `${it.cantidad}x ${it.producto_nombre}`).join(', ')}
                          </div>
                        </td>

                        {/* Forma de Pago */}
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <div className="flex flex-wrap gap-1">
                            {venta.pagos.map((p, idx) => (
                              <span
                                key={idx}
                                className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase ${
                                  p.metodo_pago === 'efectivo'
                                    ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30'
                                    : p.metodo_pago === 'tarjeta'
                                    ? 'bg-blue-500/10 text-blue-400 border border-blue-500/30'
                                    : 'bg-purple-500/10 text-purple-400 border border-purple-500/30'
                                }`}
                              >
                                {p.metodo_pago}
                              </span>
                            ))}
                          </div>
                        </td>

                        {/* Total */}
                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          <span className="font-black text-sm sm:text-base text-emerald-400 font-display">
                            ${Number(venta.total).toFixed(2)}
                          </span>
                        </td>

                        {/* Acciones */}
                        <td className="py-3.5 px-4 sm:px-6 whitespace-nowrap text-center" onClick={(e) => e.stopPropagation()}>
                          <div className="flex items-center justify-center gap-1.5">
                            <button
                              onClick={() => setTicketSeleccionado(venta)}
                              className="px-2.5 py-1.5 bg-emerald-600/90 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold transition flex items-center gap-1 shadow-sm cursor-pointer"
                              title="Imprimir ticket en impresora de calor"
                            >
                              <Icon icon="solar:printer-bold" className="w-3.5 h-3.5" />
                              <span className="hidden sm:inline">Ticket</span>
                            </button>

                            <button
                              onClick={() => setTicketSeleccionado(venta)}
                              className="p-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white rounded-xl transition cursor-pointer"
                              title="Ver detalle completo"
                            >
                              <Icon icon="solar:eye-bold" className="w-4 h-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </main>

      {/* Modal de Impresión Térmica */}
      {ticketSeleccionado && (
        <TicketTermicoModal
          ticket={ticketSeleccionado}
          onClose={() => setTicketSeleccionado(null)}
        />
      )}

      <Footer />
    </div>
  );
}
