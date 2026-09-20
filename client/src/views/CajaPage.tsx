'use client';

import { useEffect, useState, useCallback, useMemo } from 'react';
import { useSearchParams } from 'next/navigation';
import Navbar from '@/components/layout/Navbar';
import { api, type Cuenta, type ItemPagoInput, type PagoRegistrado } from '@/services/api';
import { useToastStore } from '@/stores/toastStore';
import { Icon } from '@iconify/react';
import { ObservacionesTags } from '@/components/ui/ObservacionesTags';

const METODOS_PAGO_CONFIG = [
  { id: 'efectivo', label: 'Efectivo', icon: 'solar:banknote-bold', color: 'text-emerald-400' },
  { id: 'tarjeta', label: 'Tarjeta Crédito/Débito', icon: 'solar:card-bold', color: 'text-blue-400' },
  { id: 'transferencia', label: 'Transferencia / QR', icon: 'solar:qr-code-bold', color: 'text-purple-400' },
];

export default function CajaPage() {
  const searchParams = useSearchParams();
  const mesaIdParam = searchParams.get('mesaId');
  const tabParam = searchParams.get('tab');

  const [tabActiva, setTabActiva] = useState<'pendientes' | 'historial'>(
    tabParam === 'historial' ? 'historial' : 'pendientes'
  );

  const [todasCuentas, setTodasCuentas] = useState<Cuenta[]>([]);
  const [loading, setLoading] = useState(true);
  const [cuentaSeleccionada, setCuentaSeleccionada] = useState<Cuenta | null>(null);
  const [cuentaAclaracion, setCuentaAclaracion] = useState<Cuenta | null>(null);

  // Filtros del Historial
  const [busquedaHistorial, setBusquedaHistorial] = useState('');
  const [filtroFecha, setFiltroFecha] = useState<'hoy' | 'todas'>('hoy');

  const [pagos, setPagos] = useState<ItemPagoInput[]>([
    { metodo_pago: 'efectivo', monto: 0, efectivo_recibido: 0 },
  ]);

  const [procesando, setProcesando] = useState(false);
  const [ticketFinal, setTicketFinal] = useState<any | null>(null);
  const { addToast } = useToastStore();

  const abrirModalCobro = async (cuenta: Cuenta) => {
    try {
      const detalle = await api.getCuentaById(cuenta.id);
      setCuentaSeleccionada(detalle || cuenta);
    } catch (_) {
      setCuentaSeleccionada(cuenta);
    }
    setPagos([
      {
        metodo_pago: 'efectivo',
        monto: Number(cuenta.total),
        efectivo_recibido: Number(cuenta.total),
      },
    ]);
  };

  const abrirModalAclaracion = async (cuenta: Cuenta) => {
    try {
      const detalle = await api.getCuentaById(cuenta.id);
      setCuentaAclaracion(detalle || cuenta);
    } catch (_) {
      setCuentaAclaracion(cuenta);
    }
  };

  const cargarCuentas = useCallback(async () => {
    try {
      const data = await api.getCuentas();
      setTodasCuentas(data);

      const activas = data.filter((c) => c.estado !== 'pagada');

      if (mesaIdParam) {
        let encontrada = activas.find((c) => c.mesa_id === Number(mesaIdParam));
        if (!encontrada) {
          try {
            encontrada = await api.getCuentaByMesaId(Number(mesaIdParam));
          } catch (_) {}
        }

        if (encontrada) {
          abrirModalCobro(encontrada);
        } else {
          addToast({
            title: `Mesa #${mesaIdParam}`,
            description: 'No se encontró cuenta activa pendiente de cobro en esta mesa.',
            type: 'warning',
            duration: 4000,
          });
        }
      }
    } catch (err) {
      console.error('Error al cargar cuentas:', err);
    } finally {
      setLoading(false);
    }
  }, [mesaIdParam, addToast]);

  useEffect(() => {
    cargarCuentas();
  }, [cargarCuentas]);

  // Cuentas divididas
  const cuentasPendientes = useMemo(
    () => todasCuentas.filter((c) => c.estado !== 'pagada'),
    [todasCuentas]
  );

  const cuentasPagadas = useMemo(
    () => todasCuentas.filter((c) => c.estado === 'pagada'),
    [todasCuentas]
  );

  // Filtrar Historial
  const cuentasHistorialFiltradas = useMemo(() => {
    const hoyInicio = new Date();
    hoyInicio.setHours(0, 0, 0, 0);

    return cuentasPagadas.filter((c) => {
      // Filtro de fecha
      if (filtroFecha === 'hoy') {
        const fechaCobro = c.fecha_cierre
          ? new Date(c.fecha_cierre)
          : c.pagos && c.pagos.length > 0
          ? new Date(c.pagos[0].fecha_pago)
          : new Date(c.fecha_apertura);

        if (fechaCobro < hoyInicio) return false;
      }

      // Filtro de texto
      if (busquedaHistorial.trim()) {
        const query = busquedaHistorial.toLowerCase();
        const mesaMatch = `mesa ${c.mesa_numero}`.includes(query) || `${c.mesa_numero}` === query;
        const folioMatch = `cuenta ${c.id}`.includes(query) || `${c.id}` === query;
        const meseroMatch = (c.mesero_nombre || '').toLowerCase().includes(query);
        const cajeroMatch = (c.pagos || []).some((p) =>
          (p.cajero_nombre || '').toLowerCase().includes(query)
        );
        const metodoMatch = (c.pagos || []).some((p) =>
          p.metodo_pago.toLowerCase().includes(query)
        );

        return mesaMatch || folioMatch || meseroMatch || cajeroMatch || metodoMatch;
      }

      return true;
    });
  }, [cuentasPagadas, filtroFecha, busquedaHistorial]);

  // Métricas del Historial
  const metricasHistorial = useMemo(() => {
    const totalRecaudado = cuentasHistorialFiltradas.reduce(
      (sum, c) => sum + Number(c.total || 0),
      0
    );
    const cantidadTickets = cuentasHistorialFiltradas.length;
    const ticketPromedio = cantidadTickets > 0 ? totalRecaudado / cantidadTickets : 0;

    let totalEfectivo = 0;
    let totalTarjeta = 0;
    let totalTransferencia = 0;

    for (const c of cuentasHistorialFiltradas) {
      for (const p of c.pagos || []) {
        const monto = Number(p.monto || 0);
        if (p.metodo_pago === 'efectivo') totalEfectivo += monto;
        else if (p.metodo_pago.includes('tarjeta')) totalTarjeta += monto;
        else if (p.metodo_pago === 'transferencia') totalTransferencia += monto;
      }
    }

    return {
      totalRecaudado,
      cantidadTickets,
      ticketPromedio,
      totalEfectivo,
      totalTarjeta,
      totalTransferencia,
    };
  }, [cuentasHistorialFiltradas]);

  // Helpers de Formato
  const formatearHora = (fechaStr?: string | null) => {
    if (!fechaStr) return '--:--';
    const fecha = new Date(fechaStr);
    if (isNaN(fecha.getTime())) return fechaStr;
    return fecha.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: true });
  };

  const formatearFechaHora = (fechaStr?: string | null) => {
    if (!fechaStr) return 'Fecha no registrada';
    const fecha = new Date(fechaStr);
    if (isNaN(fecha.getTime())) return fechaStr;
    return fecha.toLocaleString([], {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
  };

  const calcularTiempoPermanencia = (inicioStr?: string | null, finStr?: string | null) => {
    if (!inicioStr || !finStr) return null;
    const inicio = new Date(inicioStr).getTime();
    const fin = new Date(finStr).getTime();
    if (isNaN(inicio) || isNaN(fin) || fin < inicio) return null;
    const minutos = Math.round((fin - inicio) / (1000 * 60));
    if (minutos < 60) return `${minutos} min`;
    const horas = Math.floor(minutos / 60);
    const minRestantes = minutos % 60;
    return `${horas}h ${minRestantes}m`;
  };

  // Manejo de pagos en modal de cobro
  const agregarMetodoPago = () => {
    const totalActual = pagos.reduce((sum, p) => sum + Number(p.monto), 0);
    const restante = Math.max(0, Number(cuentaSeleccionada?.total || 0) - totalActual);

    setPagos([
      ...pagos,
      { metodo_pago: 'tarjeta', monto: restante, referencia: '' },
    ]);
  };

  const eliminarMetodoPago = (index: number) => {
    if (pagos.length === 1) return;
    setPagos(pagos.filter((_, i) => i !== index));
  };

  const actualizarPago = (index: number, campo: keyof ItemPagoInput, valor: any) => {
    const nuevos = [...pagos];
    nuevos[index] = { ...nuevos[index], [campo]: valor };
    setPagos(nuevos);
  };

  const totalAbonado = pagos.reduce((sum, p) => sum + Number(p.monto || 0), 0);
  const totalCuenta = Number(cuentaSeleccionada?.total || 0);
  const saldoRestante = Math.max(0, totalCuenta - totalAbonado);

  const efectivoPago = pagos.find((p) => p.metodo_pago === 'efectivo');
  const cambio = efectivoPago
    ? Math.max(0, Number(efectivoPago.efectivo_recibido || 0) - Number(efectivoPago.monto || 0))
    : 0;

  const handleCobrar = async () => {
    if (!cuentaSeleccionada) return;

    setProcesando(true);
    const idempotencyKey = `pago-cuenta-${cuentaSeleccionada.id}-${Date.now()}`;

    try {
      const res = await api.procesarPago(cuentaSeleccionada.id, pagos, idempotencyKey);

      // Garantizar que la mesa quede libre (disponible) inmediatamente
      try {
        await api.updateEstadoMesa(cuentaSeleccionada.mesa_id, 'disponible');
      } catch (_) {}

      addToast({
        title: `¡Cobro Exitoso! 💳`,
        description: `Mesa #${cuentaSeleccionada.mesa_numero} liquidada ($${totalCuenta.toFixed(2)}) y libre para nuevos clientes`,
        type: 'success',
        duration: 5000,
      });

      setTicketFinal({
        cuenta: {
          ...cuentaSeleccionada,
          mesero_nombre: cuentaSeleccionada.mesero_nombre,
        },
        pagos: res.pagos,
        fecha: new Date().toLocaleString(),
      });
      setCuentaSeleccionada(null);
      cargarCuentas();
    } catch (err: any) {
      alert(err.message || 'Error al procesar cobro');
    } finally {
      setProcesando(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      {/* Estilo para impresión limpia de tickets */}
      <style jsx global>{`
        @media print {
          body * {
            visibility: hidden;
          }
          #seccion-ticket-imprimible,
          #seccion-ticket-imprimible * {
            visibility: visible;
          }
          #seccion-ticket-imprimible {
            position: absolute;
            left: 0;
            top: 0;
            width: 100%;
            background: white !important;
            color: black !important;
            padding: 10px;
          }
        }
      `}</style>

      <Navbar />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {/* Cabecera Principal y Selector de Pestañas */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 mb-6">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shadow-inner">
              <Icon icon="solar:cash-out-bold" className="w-7 h-7" />
            </div>
            <div>
              <h1 className="text-2xl font-black tracking-tight text-white font-display flex items-center gap-2">
                <span>Caja y Liquidación</span>
              </h1>
              <p className="text-xs text-slate-400 font-medium">
                Cobro de cuentas, arqueo, auditoría y aclaraciones de comandas
              </p>
            </div>
          </div>

          {/* Selector de Pestañas */}
          <div className="flex bg-slate-900/90 border border-slate-800 p-1.5 rounded-2xl gap-1 shadow-xl">
            <button
              onClick={() => setTabActiva('pendientes')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
                tabActiva === 'pendientes'
                  ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-lg shadow-emerald-600/30 font-black'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
              }`}
            >
              <Icon icon="solar:wallet-money-bold" className="w-4 h-4" />
              <span>Cuentas por Cobrar</span>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-black ${
                  tabActiva === 'pendientes'
                    ? 'bg-emerald-950/80 text-emerald-200 border border-emerald-500/40'
                    : 'bg-slate-800 text-slate-300'
                }`}
              >
                {cuentasPendientes.length}
              </span>
            </button>

            <button
              onClick={() => setTabActiva('historial')}
              className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer ${
                tabActiva === 'historial'
                  ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-lg shadow-emerald-600/30 font-black'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
              }`}
            >
              <Icon icon="solar:history-bold" className="w-4 h-4" />
              <span>Historial y Aclaraciones</span>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-mono font-black ${
                  tabActiva === 'historial'
                    ? 'bg-emerald-950/80 text-emerald-200 border border-emerald-500/40'
                    : 'bg-slate-800 text-slate-300'
                }`}
              >
                {cuentasPagadas.length}
              </span>
            </button>
          </div>
        </div>

        {/* ========================================================= */}
        {/* PESTAÑA 1: CUENTAS PENDIENTES */}
        {/* ========================================================= */}
        {tabActiva === 'pendientes' && (
          <div>
            {loading ? (
              <div className="text-center py-24">
                <div className="inline-block animate-spin rounded-full h-12 w-12 border-b-2 border-emerald-500"></div>
                <p className="mt-4 text-sm font-semibold text-slate-400">Consultando terminal de cuentas...</p>
              </div>
            ) : cuentasPendientes.length === 0 ? (
              <div className="h-96 flex flex-col items-center justify-center text-center p-8 bg-slate-900/40 border border-slate-800/80 rounded-3xl backdrop-blur-sm">
                <div className="w-16 h-16 rounded-3xl bg-slate-800/60 flex items-center justify-center mb-4 text-slate-500">
                  <Icon icon="solar:bill-list-bold" className="w-8 h-8 text-emerald-400/60" />
                </div>
                <h3 className="text-xl font-bold text-white font-display">No hay cuentas pendientes</h3>
                <p className="text-xs text-slate-400 mt-1 max-w-sm">
                  Todas las mesas están al día o no tienen comanda activa generada.
                </p>
                <button
                  onClick={() => setTabActiva('historial')}
                  className="mt-4 px-4 py-2 bg-slate-800 hover:bg-slate-700 text-emerald-400 text-xs font-bold rounded-xl flex items-center gap-2 border border-slate-700 transition"
                >
                  <Icon icon="solar:history-bold" className="w-4 h-4" />
                  <span>Consultar Historial de Cobros</span>
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {cuentasPendientes.map((c) => (
                  <div
                    key={c.id}
                    className="bg-slate-900/90 border border-slate-800 rounded-3xl p-5 shadow-xl flex flex-col justify-between backdrop-blur-md hover:border-emerald-500/40 transition-all group"
                  >
                    <div>
                      <div className="flex justify-between items-start mb-2">
                        <div className="flex items-center gap-2">
                          <span className="text-2xl font-black text-white font-display">
                            Mesa #{c.mesa_numero}
                          </span>
                          <span className="text-[10px] text-slate-400 font-mono font-bold bg-slate-950 px-2 py-0.5 rounded-lg border border-slate-800">
                            Cuenta #{c.id}
                          </span>
                        </div>

                        <span
                          className={`text-[10px] font-extrabold px-2.5 py-1 rounded-xl border flex items-center gap-1 ${
                            c.estado === 'pre_cuenta'
                              ? 'bg-yellow-950/40 text-yellow-300 border-yellow-800/60'
                              : 'bg-emerald-950/40 text-emerald-300 border-emerald-800/60'
                          }`}
                        >
                          <Icon icon="solar:clock-circle-bold" className="w-3.5 h-3.5" />
                          {c.estado === 'pre_cuenta' ? 'Pre-Cuenta Solicitada' : 'Abierta'}
                        </span>
                      </div>

                      {/* Mesero Asignado y Hora de Comanda */}
                      <div className="flex items-center justify-between text-xs text-slate-400 mb-3 pb-2 border-b border-slate-800/60">
                        <div className="flex items-center gap-1.5 truncate">
                          <Icon icon="solar:user-bold" className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                          <span className="truncate">
                            Mesero: <strong className="text-slate-200">{c.mesero_nombre || 'Asignado'}</strong>
                          </span>
                        </div>
                        <div className="text-[11px] text-slate-500 font-mono shrink-0">
                          {formatearHora(c.pedido_fecha || c.fecha_apertura)}
                        </div>
                      </div>

                      {/* Desglose de platillos */}
                      {c.items && c.items.length > 0 && (
                        <div className="my-2 p-2.5 bg-slate-950/70 border border-slate-800/80 rounded-2xl">
                          <div className="flex justify-between items-center text-[10px] font-black uppercase text-slate-400 pb-1.5 mb-1.5 border-b border-slate-800">
                            <span className="flex items-center gap-1">
                              <Icon icon="solar:notes-bold" className="w-3 h-3 text-emerald-400" />
                              Consumo ({c.items.length} productos)
                            </span>
                            <span className="font-mono text-emerald-400 font-bold">${Number(c.subtotal).toFixed(2)}</span>
                          </div>
                          <div className="max-h-28 overflow-y-auto space-y-1.5 scrollbar-thin pr-1">
                            {c.items.map((it: any) => (
                              <div key={it.id} className="flex justify-between items-center text-xs gap-2">
                                <span className="text-slate-200 truncate flex items-center gap-1.5">
                                  <span className="font-black text-white bg-slate-800 px-1.5 py-0.5 rounded text-[10px] font-display">
                                    {it.cantidad}x
                                  </span>
                                  <span className="truncate">{it.producto_nombre}</span>
                                </span>
                                <div className="text-right shrink-0">
                                  {it.cantidad > 1 && (
                                    <span className="text-[9px] text-slate-500 font-mono block">
                                      ${Number(it.precio_unitario).toFixed(2)} c/u
                                    </span>
                                  )}
                                  <span className="text-slate-300 font-mono font-bold">
                                    ${(it.cantidad * it.precio_unitario).toFixed(2)}
                                  </span>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Desglose Económico */}
                      <div className="space-y-1 py-2 text-xs border-y border-slate-800/80 my-3">
                        <div className="flex justify-between text-slate-400 font-medium">
                          <span>Subtotal Consumo:</span>
                          <span>${Number(c.subtotal).toFixed(2)}</span>
                        </div>
                        {Number(c.descuento) > 0 && (
                          <div className="flex justify-between text-rose-400 font-medium">
                            <span>Descuento aplicado:</span>
                            <span>-${Number(c.descuento).toFixed(2)}</span>
                          </div>
                        )}
                      </div>

                      <div className="flex justify-between items-baseline mb-4">
                        <span className="text-xs font-extrabold text-slate-400 uppercase tracking-wider">
                          Total a Pagar
                        </span>
                        <span className="text-3xl font-black text-emerald-400 font-display">
                          ${Number(c.total).toFixed(2)}
                        </span>
                      </div>
                    </div>

                    <button
                      onClick={() => abrirModalCobro(c)}
                      className="w-full py-3 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-extrabold rounded-2xl shadow-lg shadow-emerald-600/30 flex items-center justify-center gap-2 text-sm transition-all duration-200 cursor-pointer"
                    >
                      <Icon icon="solar:card-transfer-bold" className="w-5 h-5" />
                      <span>Procesar Pago</span>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ========================================================= */}
        {/* PESTAÑA 2: HISTORIAL DE COBROS Y ACLARACIONES */}
        {/* ========================================================= */}
        {tabActiva === 'historial' && (
          <div className="space-y-6 animate-fade-in">
            {/* Tarjetas de Métricas Resumen */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div className="bg-slate-900/80 border border-slate-800/90 rounded-2xl p-4 shadow-lg flex items-center gap-3.5">
                <div className="w-11 h-11 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 flex items-center justify-center shrink-0">
                  <Icon icon="solar:wallet-money-bold" className="w-6 h-6" />
                </div>
                <div>
                  <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Total Cobrado</p>
                  <p className="text-xl font-black text-white font-display">
                    ${metricasHistorial.totalRecaudado.toFixed(2)}
                  </p>
                </div>
              </div>

              <div className="bg-slate-900/80 border border-slate-800/90 rounded-2xl p-4 shadow-lg flex items-center gap-3.5">
                <div className="w-11 h-11 rounded-xl bg-blue-500/10 border border-blue-500/30 text-blue-400 flex items-center justify-center shrink-0">
                  <Icon icon="solar:bill-check-bold" className="w-6 h-6" />
                </div>
                <div>
                  <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Mesas Cobradas</p>
                  <p className="text-xl font-black text-white font-display">
                    {metricasHistorial.cantidadTickets} {metricasHistorial.cantidadTickets === 1 ? 'cuenta' : 'cuentas'}
                  </p>
                </div>
              </div>

              <div className="bg-slate-900/80 border border-slate-800/90 rounded-2xl p-4 shadow-lg flex items-center gap-3.5">
                <div className="w-11 h-11 rounded-xl bg-purple-500/10 border border-purple-500/30 text-purple-400 flex items-center justify-center shrink-0">
                  <Icon icon="solar:chart-2-bold" className="w-6 h-6" />
                </div>
                <div>
                  <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Ticket Promedio</p>
                  <p className="text-xl font-black text-white font-display">
                    ${metricasHistorial.ticketPromedio.toFixed(2)}
                  </p>
                </div>
              </div>

              <div className="bg-slate-900/80 border border-slate-800/90 rounded-2xl p-4 shadow-lg flex items-center gap-3.5">
                <div className="w-11 h-11 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-400 flex items-center justify-center shrink-0">
                  <Icon icon="solar:card-bold" className="w-6 h-6" />
                </div>
                <div>
                  <p className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Efectivo / Tarjeta</p>
                  <p className="text-xs font-mono font-bold text-slate-200">
                    <span className="text-emerald-400">${metricasHistorial.totalEfectivo.toFixed(0)}</span> /{' '}
                    <span className="text-blue-400">${metricasHistorial.totalTarjeta.toFixed(0)}</span>
                  </p>
                </div>
              </div>
            </div>

            {/* Barra de Filtros y Búsqueda de Aclaración */}
            <div className="flex flex-col sm:flex-row gap-3 bg-slate-900/90 border border-slate-800 p-3 rounded-2xl">
              <div className="relative flex-1">
                <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-500">
                  <Icon icon="solar:magnifer-linear" className="w-4 h-4" />
                </span>
                <input
                  type="text"
                  placeholder="Buscar por mesa (ej: Mesa 3), mesero (ej: Carlos), cajero o folio..."
                  value={busquedaHistorial}
                  onChange={(e) => setBusquedaHistorial(e.target.value)}
                  className="w-full pl-9 pr-4 py-2 bg-slate-950 border border-slate-800 rounded-xl text-xs font-medium text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-emerald-500 transition"
                />
                {busquedaHistorial && (
                  <button
                    onClick={() => setBusquedaHistorial('')}
                    className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-white"
                  >
                    <Icon icon="solar:close-circle-bold" className="w-4 h-4" />
                  </button>
                )}
              </div>

              {/* Selector de Rango de Fecha */}
              <div className="flex gap-1 bg-slate-950 p-1 rounded-xl border border-slate-800 shrink-0">
                <button
                  onClick={() => setFiltroFecha('hoy')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                    filtroFecha === 'hoy'
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Cobros de Hoy
                </button>
                <button
                  onClick={() => setFiltroFecha('todas')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition ${
                    filtroFecha === 'todas'
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Todo el Historial
                </button>
              </div>
            </div>

            {/* Listado de Cuentas Cobradas */}
            {cuentasHistorialFiltradas.length === 0 ? (
              <div className="text-center py-20 bg-slate-900/40 border border-slate-800/80 rounded-3xl">
                <div className="w-14 h-14 rounded-2xl bg-slate-800 flex items-center justify-center text-slate-500 mx-auto mb-3">
                  <Icon icon="solar:magnifer-outline" className="w-7 h-7" />
                </div>
                <h3 className="text-lg font-bold text-white">No se encontraron cobros registrados</h3>
                <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
                  {busquedaHistorial
                    ? `No hay registros que coincidan con "${busquedaHistorial}". Prueba con otro término.`
                    : 'Aún no se han liquidado cuentas en el periodo seleccionado.'}
                </p>
              </div>
            ) : (
              <div className="bg-slate-900/90 border border-slate-800 rounded-3xl overflow-hidden shadow-2xl">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="bg-slate-950/80 border-b border-slate-800 text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                        <th className="py-3.5 px-4">Hora y Fecha</th>
                        <th className="py-3.5 px-4">Mesa / Folio</th>
                        <th className="py-3.5 px-4">Mesero que Atendió</th>
                        <th className="py-3.5 px-4">Cajero Liquidador</th>
                        <th className="py-3.5 px-4">Método(s) de Pago</th>
                        <th className="py-3.5 px-4 text-right">Total Cobrado</th>
                        <th className="py-3.5 px-4 text-center">Acción</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60">
                      {cuentasHistorialFiltradas.map((c) => {
                        const primerPago = c.pagos && c.pagos.length > 0 ? c.pagos[0] : null;
                        const fechaCobroReal = c.fecha_cierre || primerPago?.fecha_pago || c.fecha_apertura;
                        const tiempoMesa = calcularTiempoPermanencia(
                          c.pedido_fecha || c.fecha_apertura,
                          fechaCobroReal
                        );

                        return (
                          <tr
                            key={c.id}
                            className="hover:bg-slate-800/40 transition-colors group"
                          >
                            {/* Hora y Fecha */}
                            <td className="py-3.5 px-4 font-mono">
                              <div className="flex items-center gap-2">
                                <div className="w-8 h-8 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
                                  <Icon icon="solar:clock-circle-bold" className="w-4 h-4" />
                                </div>
                                <div>
                                  <span className="font-extrabold text-sm text-white block font-display">
                                    {formatearHora(fechaCobroReal)}
                                  </span>
                                  <span className="text-[10px] text-slate-400 block">
                                    {new Date(fechaCobroReal).toLocaleDateString([], {
                                      day: '2-digit',
                                      month: 'short',
                                    })}
                                    {tiempoMesa && ` • Duración: ${tiempoMesa}`}
                                  </span>
                                </div>
                              </div>
                            </td>

                            {/* Mesa / Folio */}
                            <td className="py-3.5 px-4">
                              <div className="flex items-center gap-2">
                                <span className="text-base font-black text-white font-display bg-slate-800 px-2.5 py-1 rounded-xl border border-slate-700">
                                  Mesa #{c.mesa_numero}
                                </span>
                                <span className="text-[10px] text-slate-400 font-mono">
                                  Folio #{c.id}
                                </span>
                              </div>
                            </td>

                            {/* Mesero */}
                            <td className="py-3.5 px-4">
                              <div className="flex items-center gap-2">
                                <div className="w-6 h-6 rounded-full bg-slate-800 flex items-center justify-center text-slate-300 text-[10px] font-black shrink-0">
                                  <Icon icon="solar:user-bold" className="w-3.5 h-3.5 text-emerald-400" />
                                </div>
                                <span className="font-bold text-slate-200">
                                  {c.mesero_nombre || 'Mesero no asignado'}
                                </span>
                              </div>
                            </td>

                            {/* Cajero */}
                            <td className="py-3.5 px-4">
                              <div className="flex items-center gap-1.5 text-slate-300">
                                <Icon icon="solar:shield-check-bold" className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                                <span>{primerPago?.cajero_nombre || 'Cajero en Turno'}</span>
                              </div>
                            </td>

                            {/* Métodos de Pago */}
                            <td className="py-3.5 px-4">
                              <div className="flex flex-wrap gap-1.5">
                                {c.pagos && c.pagos.length > 0 ? (
                                  c.pagos.map((p, idx) => (
                                    <span
                                      key={idx}
                                      className={`text-[10px] font-bold px-2 py-0.5 rounded-lg border flex items-center gap-1 ${
                                        p.metodo_pago === 'efectivo'
                                          ? 'bg-emerald-950/40 text-emerald-300 border-emerald-800/60'
                                          : p.metodo_pago.includes('tarjeta')
                                          ? 'bg-blue-950/40 text-blue-300 border-blue-800/60'
                                          : 'bg-purple-950/40 text-purple-300 border-purple-800/60'
                                      }`}
                                    >
                                      <Icon
                                        icon={
                                          p.metodo_pago === 'efectivo'
                                            ? 'solar:banknote-bold'
                                            : p.metodo_pago.includes('tarjeta')
                                            ? 'solar:card-bold'
                                            : 'solar:qr-code-bold'
                                        }
                                        className="w-3 h-3"
                                      />
                                      <span>{p.metodo_pago}</span>
                                      <span className="font-mono">${Number(p.monto).toFixed(2)}</span>
                                    </span>
                                  ))
                                ) : (
                                  <span className="text-[10px] text-slate-500 font-mono">Liquidada</span>
                                )}
                              </div>
                            </td>

                            {/* Total Cobrado */}
                            <td className="py-3.5 px-4 text-right">
                              <span className="text-base font-black text-emerald-400 font-display">
                                ${Number(c.total).toFixed(2)}
                              </span>
                              {Number(c.descuento) > 0 && (
                                <span className="text-[10px] text-rose-400 block">
                                  Desc. -${Number(c.descuento).toFixed(2)}
                                </span>
                              )}
                            </td>

                            {/* Botón Aclaración */}
                            <td className="py-3.5 px-4 text-center">
                              <button
                                onClick={() => abrirModalAclaracion(c)}
                                className="px-3 py-1.5 bg-slate-800 hover:bg-emerald-600 text-slate-200 hover:text-white rounded-xl text-xs font-bold transition flex items-center gap-1.5 mx-auto border border-slate-700 hover:border-emerald-500 cursor-pointer shadow-sm"
                              >
                                <Icon icon="solar:document-text-bold" className="w-3.5 h-3.5 text-emerald-400 group-hover:text-white" />
                                <span>Ver Aclaración</span>
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        )}
      </main>

      {/* ========================================================= */}
      {/* MODAL DE COBRO DE CUENTA ACTIVA */}
      {/* ========================================================= */}
      {cuentaSeleccionada && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-fade-in">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-lg w-full p-6 shadow-2xl relative text-white max-h-[90vh] flex flex-col">
            <div className="flex justify-between items-start pb-3 border-b border-slate-800 mb-4">
              <div>
                <h3 className="text-xl font-black font-display text-white">
                  Cobrar Mesa #{cuentaSeleccionada.mesa_numero}
                </h3>
                <p className="text-xs text-slate-400 font-medium">
                  Mesero a cargo: <strong className="text-emerald-400">{cuentaSeleccionada.mesero_nombre || 'Asignado'}</strong>
                </p>
              </div>
              <button
                onClick={() => setCuentaSeleccionada(null)}
                className="w-8 h-8 rounded-xl bg-slate-800 text-slate-400 hover:text-white flex items-center justify-center transition cursor-pointer"
              >
                <Icon icon="solar:close-circle-bold" className="w-5 h-5" />
              </button>
            </div>

            {/* Desglose Detallado de Productos Consumidos */}
            {cuentaSeleccionada.items && cuentaSeleccionada.items.length > 0 && (
              <div className="mb-3.5 p-3.5 bg-slate-950/80 border border-slate-800 rounded-2xl shadow-inner">
                <div className="flex items-center justify-between pb-2 mb-2 border-b border-slate-800/80">
                  <span className="text-xs font-black uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
                    <Icon icon="solar:bill-list-bold" className="w-4 h-4 text-emerald-400" />
                    Detalle del Pedido ({cuentaSeleccionada.items.length} productos)
                  </span>
                  <span className="text-[10px] text-slate-400 font-mono">
                    Subtotal: ${Number(cuentaSeleccionada.subtotal).toFixed(2)}
                  </span>
                </div>

                <div className="max-h-36 overflow-y-auto space-y-2 scrollbar-thin pr-1">
                  {cuentaSeleccionada.items.map((it: any) => (
                    <div key={it.id} className="flex justify-between items-center text-xs pb-1.5 border-b border-slate-900 last:border-0 last:pb-0">
                      <div className="min-w-0 pr-2">
                        <div className="flex items-center gap-1.5">
                          <span className="font-black text-white bg-slate-800 px-1.5 py-0.5 rounded text-[11px] font-display">
                            {it.cantidad}x
                          </span>
                          <span className="font-bold text-slate-100 truncate">{it.producto_nombre}</span>
                        </div>
                        {it.observaciones && (
                          <div className="pl-6 mt-0.5">
                            <ObservacionesTags observaciones={it.observaciones} size="xs" />
                          </div>
                        )}
                      </div>
                      <div className="text-right shrink-0 font-mono">
                        <div className="font-bold text-emerald-300 text-xs">
                          ${(it.cantidad * it.precio_unitario).toFixed(2)}
                        </div>
                        {it.cantidad > 1 && (
                          <div className="text-[10px] text-slate-500">
                            (${Number(it.precio_unitario).toFixed(2)} c/u)
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Formulario de Pagos Divididos */}
            <div className="flex-1 overflow-y-auto space-y-3 pr-1 scrollbar-thin mb-4">
              <div className="flex justify-between items-center">
                <span className="text-xs font-extrabold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                  <Icon icon="solar:wallet-money-bold" className="w-4 h-4 text-emerald-400" />
                  Métodos de Pago
                </span>
                <button
                  type="button"
                  onClick={agregarMetodoPago}
                  className="text-xs font-bold text-emerald-400 hover:text-emerald-300 flex items-center gap-1 bg-emerald-950/40 border border-emerald-800/60 px-2.5 py-1 rounded-xl transition cursor-pointer"
                >
                  <Icon icon="solar:add-circle-bold" className="w-3.5 h-3.5" />
                  <span>Dividir Pago</span>
                </button>
              </div>

              {pagos.map((p, idx) => (
                <div
                  key={idx}
                  className="bg-slate-950/70 border border-slate-800 rounded-2xl p-3 space-y-2.5"
                >
                  <div className="flex gap-2">
                    <select
                      value={p.metodo_pago}
                      onChange={(e) => actualizarPago(idx, 'metodo_pago', e.target.value)}
                      className="flex-1 bg-slate-900 border border-slate-800 text-white rounded-xl px-3 py-2 text-xs font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500"
                    >
                      {METODOS_PAGO_CONFIG.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.label}
                        </option>
                      ))}
                    </select>

                    <div className="relative flex-1">
                      <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-slate-500 text-xs font-bold">
                        $
                      </span>
                      <input
                        type="number"
                        step="0.01"
                        value={p.monto}
                        onChange={(e) => actualizarPago(idx, 'monto', parseFloat(e.target.value) || 0)}
                        placeholder="Monto"
                        className="w-full pl-6 pr-3 py-2 bg-slate-900 border border-slate-800 rounded-xl text-xs font-bold text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
                      />
                    </div>

                    {pagos.length > 1 && (
                      <button
                        type="button"
                        onClick={() => eliminarMetodoPago(idx)}
                        className="p-2 text-slate-500 hover:text-rose-400 rounded-xl transition cursor-pointer"
                      >
                        <Icon icon="solar:trash-bin-trash-bold" className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  {/* Campo extra para efectivo: cálculo de cambio */}
                  {p.metodo_pago === 'efectivo' && (
                    <div className="flex items-center gap-2 pt-1 border-t border-slate-900 text-xs">
                      <span className="text-slate-400 font-medium">Efectivo Recibido:</span>
                      <div className="relative flex-1">
                        <span className="absolute inset-y-0 left-0 pl-2.5 flex items-center text-slate-500 font-bold">
                          $
                        </span>
                        <input
                          type="number"
                          step="0.01"
                          value={p.efectivo_recibido}
                          onChange={(e) =>
                            actualizarPago(idx, 'efectivo_recibido', parseFloat(e.target.value) || 0)
                          }
                          className="w-full pl-5 pr-2.5 py-1 bg-slate-900 border border-slate-800 rounded-lg text-xs font-bold text-white focus:outline-none focus:ring-1 focus:ring-emerald-500"
                        />
                      </div>
                    </div>
                  )}

                  {/* Campo de referencia para tarjeta o transferencia */}
                  {p.metodo_pago !== 'efectivo' && (
                    <input
                      type="text"
                      placeholder="Referencia de autorización o voucher (opcional)"
                      value={p.referencia || ''}
                      onChange={(e) => actualizarPago(idx, 'referencia', e.target.value)}
                      className="w-full px-3 py-1.5 bg-slate-900 border border-slate-800 rounded-lg text-[11px] text-white placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                    />
                  )}
                </div>
              ))}
            </div>

            {/* Resumen de Liquidación */}
            <div className="bg-slate-950/80 border border-slate-800/90 rounded-2xl p-3.5 space-y-1.5 mb-4 text-xs font-semibold">
              <div className="flex justify-between text-slate-400">
                <span>Total a Cobrar:</span>
                <span className="text-white font-bold">${totalCuenta.toFixed(2)}</span>
              </div>
              <div className="flex justify-between text-slate-400">
                <span>Total Abonado:</span>
                <span className="text-emerald-400 font-bold">${totalAbonado.toFixed(2)}</span>
              </div>
              {saldoRestante > 0 && (
                <div className="flex justify-between text-rose-400 font-bold pt-1 border-t border-slate-900">
                  <span>Falta por Cubrir:</span>
                  <span>${saldoRestante.toFixed(2)}</span>
                </div>
              )}
              {cambio > 0 && (
                <div className="flex justify-between text-amber-300 font-bold pt-1 border-t border-slate-900 text-sm">
                  <span>Cambio al Cliente:</span>
                  <span className="text-base font-black font-display">${cambio.toFixed(2)}</span>
                </div>
              )}
            </div>

            {/* Botón Final de Cobro */}
            <button
              onClick={handleCobrar}
              disabled={procesando || saldoRestante > 0}
              className="w-full py-3.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 disabled:opacity-40 disabled:pointer-events-none text-white font-extrabold rounded-2xl shadow-lg shadow-emerald-600/30 flex items-center justify-center gap-2 text-sm transition-all duration-200 cursor-pointer"
            >
              <Icon icon="solar:check-circle-bold" className="w-5 h-5" />
              <span>{procesando ? 'Liquidando Cuenta...' : 'Confirmar y Cobrar'}</span>
            </button>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* MODAL DE ACLARACIÓN DETALLADA (AUDITORÍA DE HISTORIAL) */}
      {/* ========================================================= */}
      {cuentaAclaracion && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-fade-in">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-2xl w-full p-6 shadow-2xl relative text-white max-h-[90vh] flex flex-col">
            {/* Cabecera del Modal de Aclaración */}
            <div className="flex justify-between items-start pb-4 border-b border-slate-800 mb-4">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 flex items-center justify-center shrink-0">
                  <Icon icon="solar:document-text-bold" className="w-6 h-6" />
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-xl font-black font-display text-white">
                      Aclaración Mesa #{cuentaAclaracion.mesa_numero}
                    </h3>
                    <span className="text-[10px] font-mono font-bold bg-emerald-950/60 text-emerald-300 border border-emerald-700/60 px-2 py-0.5 rounded-md">
                      Cuenta #{cuentaAclaracion.id}
                    </span>
                  </div>
                  <p className="text-xs text-slate-400">
                    Comprobante de consumo liquidado y auditoría de servicio
                  </p>
                </div>
              </div>

              <button
                onClick={() => setCuentaAclaracion(null)}
                className="w-8 h-8 rounded-xl bg-slate-800 text-slate-400 hover:text-white flex items-center justify-center transition cursor-pointer"
              >
                <Icon icon="solar:close-circle-bold" className="w-5 h-5" />
              </button>
            </div>

            {/* Contenido con Scroll */}
            <div className="flex-1 overflow-y-auto space-y-4 pr-1 scrollbar-thin">
              {/* Tarjetas de Información Clave: Personal y Horarios */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {/* Personal Responsable */}
                <div className="bg-slate-950/80 border border-slate-800 p-3.5 rounded-2xl space-y-2 text-xs">
                  <span className="text-[10px] font-black uppercase text-slate-400 tracking-wider flex items-center gap-1.5">
                    <Icon icon="solar:users-group-two-rounded-bold" className="w-3.5 h-3.5 text-emerald-400" />
                    Personal Responsable
                  </span>
                  <div className="space-y-1">
                    <div className="flex justify-between items-center">
                      <span className="text-slate-400">Mesero que atendió:</span>
                      <span className="font-bold text-slate-100 flex items-center gap-1">
                        <Icon icon="solar:user-bold" className="w-3 h-3 text-emerald-400" />
                        {cuentaAclaracion.mesero_nombre || 'No registrado'}
                      </span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-slate-400">Cajero que cobró:</span>
                      <span className="font-bold text-slate-100 flex items-center gap-1">
                        <Icon icon="solar:shield-check-bold" className="w-3 h-3 text-blue-400" />
                        {cuentaAclaracion.pagos?.[0]?.cajero_nombre || 'Cajero en turno'}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Línea de Tiempo / Horarios */}
                <div className="bg-slate-950/80 border border-slate-800 p-3.5 rounded-2xl space-y-2 text-xs">
                  <span className="text-[10px] font-black uppercase text-slate-400 tracking-wider flex items-center gap-1.5">
                    <Icon icon="solar:clock-circle-bold" className="w-3.5 h-3.5 text-blue-400" />
                    Horarios y Permanencia
                  </span>
                  <div className="space-y-1">
                    <div className="flex justify-between items-center">
                      <span className="text-slate-400">Toma de pedido:</span>
                      <span className="font-mono text-slate-200">
                        {formatearFechaHora(cuentaAclaracion.pedido_fecha || cuentaAclaracion.fecha_apertura)}
                      </span>
                    </div>
                    <div className="flex justify-between items-center">
                      <span className="text-slate-400">Hora de cobro:</span>
                      <span className="font-mono text-emerald-400 font-bold">
                        {formatearFechaHora(cuentaAclaracion.fecha_cierre || cuentaAclaracion.pagos?.[0]?.fecha_pago)}
                      </span>
                    </div>
                    {calcularTiempoPermanencia(
                      cuentaAclaracion.pedido_fecha || cuentaAclaracion.fecha_apertura,
                      cuentaAclaracion.fecha_cierre || cuentaAclaracion.pagos?.[0]?.fecha_pago
                    ) && (
                      <div className="flex justify-between items-center pt-1 border-t border-slate-900 text-[11px]">
                        <span className="text-slate-500">Tiempo de servicio:</span>
                        <span className="font-bold text-amber-300 font-mono">
                          {calcularTiempoPermanencia(
                            cuentaAclaracion.pedido_fecha || cuentaAclaracion.fecha_apertura,
                            cuentaAclaracion.fecha_cierre || cuentaAclaracion.pagos?.[0]?.fecha_pago
                          )}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Desglose Completo de Platillos y Bebidas */}
              <div className="bg-slate-950/80 border border-slate-800 rounded-2xl p-4">
                <div className="flex justify-between items-center pb-2 mb-3 border-b border-slate-800 text-xs">
                  <span className="font-black uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
                    <Icon icon="solar:notes-bold" className="w-4 h-4 text-emerald-400" />
                    Detalle de Comanda ({cuentaAclaracion.items?.length || 0} ítems)
                  </span>
                  <span className="text-[11px] font-mono text-slate-400">
                    Subtotal: ${Number(cuentaAclaracion.subtotal).toFixed(2)}
                  </span>
                </div>

                <div className="space-y-2.5">
                  {(cuentaAclaracion.items || []).map((it) => (
                    <div
                      key={it.id}
                      className="flex justify-between items-start text-xs pb-2 border-b border-slate-900 last:border-0 last:pb-0"
                    >
                      <div className="pr-2">
                        <div className="flex items-center gap-2">
                          <span className="font-black text-white bg-slate-800 px-2 py-0.5 rounded-lg text-xs font-display">
                            {it.cantidad}x
                          </span>
                          <span className="font-bold text-slate-100">{it.producto_nombre}</span>
                        </div>
                        {it.observaciones && (
                          <div className="mt-1">
                            <ObservacionesTags observaciones={it.observaciones} size="xs" />
                          </div>
                        )}
                      </div>

                      <div className="text-right shrink-0 font-mono">
                        <span className="font-bold text-emerald-300 text-sm">
                          ${(it.cantidad * it.precio_unitario).toFixed(2)}
                        </span>
                        {it.cantidad > 1 && (
                          <span className="text-[10px] text-slate-500 block">
                            (${Number(it.precio_unitario).toFixed(2)} c/u)
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Resumen Económico */}
                <div className="mt-4 pt-3 border-t border-slate-800/90 space-y-1.5 text-xs font-semibold">
                  <div className="flex justify-between text-slate-400">
                    <span>Subtotal:</span>
                    <span>${Number(cuentaAclaracion.subtotal).toFixed(2)}</span>
                  </div>
                  {Number(cuentaAclaracion.descuento) > 0 && (
                    <div className="flex justify-between text-rose-400">
                      <span>Descuento aplicado:</span>
                      <span>-${Number(cuentaAclaracion.descuento).toFixed(2)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-base font-black text-white pt-2 border-t border-slate-900">
                    <span>Total Pagado:</span>
                    <span className="text-emerald-400 font-display">${Number(cuentaAclaracion.total).toFixed(2)}</span>
                  </div>
                </div>
              </div>

              {/* Detalle de Pagos Aplicados */}
              <div className="bg-slate-950/80 border border-slate-800 rounded-2xl p-4">
                <span className="text-xs font-black uppercase tracking-wider text-slate-400 flex items-center gap-1.5 mb-3">
                  <Icon icon="solar:wallet-money-bold" className="w-4 h-4 text-emerald-400" />
                  Métodos de Pago Utilizados
                </span>

                <div className="space-y-2">
                  {(cuentaAclaracion.pagos || []).map((p, idx) => (
                    <div
                      key={idx}
                      className="p-3 bg-slate-900 border border-slate-800/80 rounded-xl flex justify-between items-center text-xs"
                    >
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 flex items-center justify-center">
                          <Icon
                            icon={
                              p.metodo_pago === 'efectivo'
                                ? 'solar:banknote-bold'
                                : p.metodo_pago.includes('tarjeta')
                                ? 'solar:card-bold'
                                : 'solar:qr-code-bold'
                            }
                            className="w-4 h-4"
                          />
                        </div>
                        <div>
                          <span className="font-extrabold text-white capitalize block">
                            {p.metodo_pago}
                          </span>
                          <span className="text-[10px] text-slate-400">
                            Cajero: {p.cajero_nombre || 'General'}
                            {p.referencia && ` • Ref: ${p.referencia}`}
                          </span>
                        </div>
                      </div>

                      <div className="text-right font-mono">
                        <span className="font-extrabold text-emerald-400 text-sm block">
                          ${Number(p.monto).toFixed(2)}
                        </span>
                        {p.metodo_pago === 'efectivo' && Number(p.cambio) > 0 && (
                          <span className="text-[10px] text-slate-400 block">
                            Recibido: ${Number(p.efectivo_recibido).toFixed(2)} (Cambio: ${Number(p.cambio).toFixed(2)})
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Pie de Acciones del Modal */}
            <div className="flex gap-3 pt-4 border-t border-slate-800 mt-4">
              <button
                onClick={() => {
                  setTicketFinal({
                    cuenta: cuentaAclaracion,
                    pagos: cuentaAclaracion.pagos,
                    fecha: formatearFechaHora(cuentaAclaracion.fecha_cierre || cuentaAclaracion.pagos?.[0]?.fecha_pago),
                  });
                }}
                className="flex-1 py-3 bg-slate-800 hover:bg-slate-700 text-slate-200 hover:text-white font-extrabold rounded-xl text-xs flex items-center justify-center gap-2 transition cursor-pointer border border-slate-700"
              >
                <Icon icon="solar:printer-bold" className="w-4 h-4 text-emerald-400" />
                <span>Reimprimir Comprobante / Ticket</span>
              </button>

              <button
                onClick={() => setCuentaAclaracion(null)}
                className="px-6 py-3 bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold rounded-xl text-xs transition cursor-pointer shadow-lg shadow-emerald-600/20"
              >
                Cerrar Aclaración
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================= */}
      {/* MODAL DE TICKET / IMPRESIÓN FORMAL */}
      {/* ========================================================= */}
      {ticketFinal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-sm p-4 animate-fade-in">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl max-w-sm w-full p-6 shadow-2xl text-white">
            <div className="text-center pb-4 border-b border-slate-800 mb-4">
              <div className="w-14 h-14 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 mx-auto flex items-center justify-center mb-2">
                <Icon icon="solar:check-read-bold" className="w-8 h-8" />
              </div>
              <h3 className="text-xl font-black font-display text-white">Ticket de Venta</h3>
              <p className="text-xs text-slate-400 mt-0.5">Folio # {ticketFinal.cuenta.id}</p>
            </div>

            {/* Ticket Imprimible con Formato Térmico */}
            <div
              id="seccion-ticket-imprimible"
              className="bg-slate-950 border border-slate-800 rounded-2xl p-4 font-mono text-xs space-y-2 mb-4 text-slate-200"
            >
              <div className="text-center pb-2 border-b border-dashed border-slate-700">
                <p className="font-black text-sm text-emerald-400">RESTAURANTE LA PALMA SOLA</p>
                <p className="text-[10px] text-slate-400">Comprobante de Pago y Consumo</p>
                <p className="text-[10px] text-slate-400">{ticketFinal.fecha}</p>
              </div>

              <div className="space-y-1 py-1.5 border-b border-dashed border-slate-700 text-[11px]">
                <div className="flex justify-between">
                  <span className="text-slate-400">Mesa:</span>
                  <span className="font-black">#{ticketFinal.cuenta.mesa_numero}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Mesero:</span>
                  <span className="font-bold">{ticketFinal.cuenta.mesero_nombre || 'General'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">Cajero:</span>
                  <span className="font-bold">{ticketFinal.pagos?.[0]?.cajero_nombre || 'Cajero 1'}</span>
                </div>
              </div>

              {/* Lista de productos en ticket si existen */}
              {ticketFinal.cuenta.items && ticketFinal.cuenta.items.length > 0 && (
                <div className="py-2 border-b border-dashed border-slate-700 space-y-1 text-[11px]">
                  {ticketFinal.cuenta.items.map((it: any) => (
                    <div key={it.id}>
                      <div className="flex justify-between">
                        <span className="truncate pr-2">
                          {it.cantidad}x {it.producto_nombre}
                        </span>
                        <span className="font-bold shrink-0">
                          ${(it.cantidad * it.precio_unitario).toFixed(2)}
                        </span>
                      </div>
                      {it.observaciones && (
                        <div className="mt-0.5">
                          <ObservacionesTags observaciones={it.observaciones} size="xs" />
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}

              <div className="pt-1.5 space-y-1 text-[11px]">
                <div className="flex justify-between text-slate-400">
                  <span>Subtotal:</span>
                  <span>${Number(ticketFinal.cuenta.subtotal).toFixed(2)}</span>
                </div>
                {Number(ticketFinal.cuenta.descuento) > 0 && (
                  <div className="flex justify-between text-rose-400">
                    <span>Descuento:</span>
                    <span>-${Number(ticketFinal.cuenta.descuento).toFixed(2)}</span>
                  </div>
                )}
                <div className="flex justify-between text-base font-black text-white pt-1 border-t border-slate-800">
                  <span>TOTAL:</span>
                  <span className="text-emerald-400">${Number(ticketFinal.cuenta.total).toFixed(2)}</span>
                </div>
              </div>

              {ticketFinal.pagos && ticketFinal.pagos.length > 0 && (
                <div className="pt-2 border-t border-dashed border-slate-700 text-[10px] space-y-0.5">
                  <p className="text-slate-400 font-bold uppercase">Formas de Pago:</p>
                  {ticketFinal.pagos.map((p: any, idx: number) => (
                    <div key={idx} className="flex justify-between text-slate-300">
                      <span className="capitalize">{p.metodo_pago}:</span>
                      <span className="font-bold">${Number(p.monto).toFixed(2)}</span>
                    </div>
                  ))}
                </div>
              )}

              <div className="text-center pt-2 text-[10px] text-slate-400 border-t border-dashed border-slate-700">
                <p>¡Gracias por su preferencia!</p>
                <p className="text-[9px]">Para cualquier aclaración conserve este ticket</p>
              </div>
            </div>

            <div className="flex gap-2">
              <button
                onClick={() => window.print()}
                className="flex-1 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer border border-slate-700"
              >
                <Icon icon="solar:printer-bold" className="w-4 h-4 text-emerald-400" />
                <span>Imprimir Ticket</span>
              </button>

              <button
                onClick={() => setTicketFinal(null)}
                className="flex-1 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs transition shadow-lg shadow-emerald-600/20 cursor-pointer"
              >
                Listo
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
