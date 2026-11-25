"use client";

import { useState, useEffect, useCallback } from "react";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import TicketTermicoModal from "@/components/ui/TicketTermicoModal";
import { api, VentaTicket, VentasResumen, FiltrosVentas } from "@/services/api";
import { useSocketCaja } from "@/services/useSocketCaja";
import { useToastStore } from "@/stores/toastStore";
import Icon from "@/components/ui/Icon";
import EmptyState from "@/components/ui/EmptyState";
import SelectSearchCreate from "@/components/ui/SelectSearchCreate";
import { usePagination } from "@/components/providers/PaginationProvider";
import PaginationControls from "@/components/ui/PaginationControls";
import { PAYMENT_METHODS } from '@/constants/domain';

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
  const [ticketSeleccionado, setTicketSeleccionado] =
    useState<VentaTicket | null>(null);

  // Filtros
  const [periodo, setPeriodo] = useState<
    "hoy" | "ayer" | "semana" | "mes" | "todos" | "custom"
  >("hoy");
  const [fechaInicio, setFechaInicio] = useState("");
  const [fechaFin, setFechaFin] = useState("");
  const [metodoPago, setMetodoPago] = useState<string>("todos");
  const [search, setSearch] = useState("");
  const { addToast } = useToastStore();

  const pagination = usePagination<VentaTicket>({
    data: ventas,
    initialPageSize: 15,
    pageSizeOptions: [10, 15, 25, 50, 100],
  });

  const cargarVentas = useCallback(async () => {
    setLoading(true);
    try {
      const filtros: FiltrosVentas = {};

      if (periodo === "custom") {
        if (fechaInicio) filtros.fechaInicio = fechaInicio;
        if (fechaFin) filtros.fechaFin = fechaFin;
      } else {
        filtros.periodo = periodo;
      }

      if (metodoPago !== "todos") {
        filtros.metodoPago = metodoPago;
      }

      if (search.trim()) {
        filtros.search = search.trim();
      }

      const res = await api.getVentas(filtros);
      setVentas(res.ventas || []);
      setResumen(
        res.resumen || {
          totalVentas: 0,
          totalMonto: 0,
          ticketPromedio: 0,
          totalEfectivo: 0,
          totalTarjeta: 0,
          totalTransferencia: 0,
        },
      );
    } catch (err: any) {
      console.error("Error al cargar ventas:", err);
      addToast({
        title: "Error de carga",
        description: "No se pudieron obtener las ventas. Intente nuevamente.",
        type: "warning",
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
      return d.toLocaleString("es-MX", {
        dateStyle: "short",
        timeStyle: "short",
      });
    } catch {
      return fechaStr;
    }
  };

  return (
    <div className="flex h-screen flex-col bg-slate-950 text-white font-sans selection:bg-emerald-500 selection:text-black overflow-hidden">
      <Navbar />

  <main
  className={`mx-auto flex w-full flex-1 flex-col space-y-3 p-3 sm:p-4 lg:space-y-1.5 lg:px-6 lg:pt-2 overflow-y-auto relative ${
    !loading && ventas.length === 0
      ? "pb-14"
      : "max-w-7xl pb-32 sm:pb-36 lg:pb-28"
  }`}
>
        {/* Cabecera y Título */}
        {!loading && ventas.length === 0 ? null : (
          <div className="flex shrink-0 flex-col justify-between gap-2 rounded-xl border border-slate-800/80 bg-slate-900/60 p-3 backdrop-blur-xl sm:flex-row sm:items-center lg:gap-2 lg:px-3 lg:py-1.5">
            <div className="flex min-w-0 items-center gap-2">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-emerald-500/40 bg-emerald-500/10 text-emerald-400 lg:h-7 lg:w-7">
                <Icon icon="solar:bill-check-bold" className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <h1 className="flex flex-wrap items-center gap-1.5 text-base font-black font-display text-white lg:text-sm">
                  Historial de Ventas y Tickets
                  <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 text-[9px] font-bold font-mono text-emerald-400">
                    POS
                  </span>
                </h1>
                <p className="text-[10px] text-slate-400 lg:text-[9px]">
                  Consulta los tickets liquidados y reimprime comprobantes para
                  impresora térmica (58mm / 80mm).
                </p>
              </div>
            </div>

            <button
              onClick={() => cargarVentas()}
              disabled={loading}
              className="flex shrink-0 items-center gap-0.5 self-start rounded-lg border border-slate-700 bg-slate-950 px-1.5 py-0.5 text-[9px] font-bold text-slate-200 hover:border-emerald-500 hover:text-emerald-300 transition cursor-pointer sm:self-auto"
            >
              <Icon
                icon="solar:refresh-bold"
                className={`w-3.5 h-3.5 text-emerald-400 ${loading ? "animate-spin" : ""}`}
              />
              <span>Actualizar</span>
            </button>
          </div>
        )}

        {/* Tarjetas de Resumen Estadístico */}
        {!loading && ventas.length === 0 ? null : (
          <div className="grid shrink-0 grid-cols-2 gap-2 lg:grid-cols-4 lg:gap-1.5">
          <div className="group relative overflow-hidden rounded-lg border border-slate-800 bg-slate-900/70 p-2 shadow-lg transition hover:border-emerald-500/40 lg:px-2.5 lg:py-1">
            <div className="mb-0.5 flex items-center justify-between text-slate-400 lg:mb-0">
              <span className="text-[9px] font-bold uppercase tracking-wider lg:text-[9px]">
                Ventas Totales
              </span>
              <Icon
                icon="solar:dollar-bold"
                className="h-3.5 w-3.5 text-emerald-400 transition-transform group-hover:scale-110"
              />
            </div>
            <div className="text-sm font-black text-white font-display lg:text-sm">
              $
              {resumen.totalMonto.toLocaleString("es-MX", {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}
            </div>
            <p className="mt-0.5 text-[8px] text-slate-500 lg:hidden">
              Ingresos acumulados en el filtro
            </p>
          </div>

          <div className="group relative overflow-hidden rounded-lg border border-slate-800 bg-slate-900/70 p-2 shadow-lg transition hover:border-teal-500/40 lg:px-2.5 lg:py-1">
            <div className="mb-0.5 flex items-center justify-between text-slate-400 lg:mb-0">
              <span className="text-[9px] font-bold uppercase tracking-wider lg:text-[9px]">
                Tickets Emitidos
              </span>
              <Icon
                icon="solar:receipt-bold"
                className="h-3.5 w-3.5 text-teal-400 transition-transform group-hover:scale-110"
              />
            </div>
            <div className="text-sm font-black text-white font-display lg:text-sm">
              {resumen.totalVentas}{" "}
              <span className="text-xs font-medium text-slate-400">
                tickets
              </span>
            </div>
            <p className="mt-0.5 text-[8px] text-slate-500 lg:hidden">
              Cuentas cerradas y cobradas
            </p>
          </div>

          <div className="group relative overflow-hidden rounded-lg border border-slate-800 bg-slate-900/70 p-2 shadow-lg transition hover:border-cyan-500/40 lg:px-2.5 lg:py-1">
            <div className="mb-0.5 flex items-center justify-between text-slate-400 lg:mb-0">
              <span className="text-[9px] font-bold uppercase tracking-wider lg:text-[9px]">
                Ticket Promedio
              </span>
              <Icon
                icon="solar:chart-2-bold"
                className="h-3.5 w-3.5 text-cyan-400 transition-transform group-hover:scale-110"
              />
            </div>
            <div className="text-sm font-black text-emerald-400 font-display lg:text-sm">
              ${resumen.ticketPromedio.toFixed(2)}
            </div>
            <p className="mt-0.5 text-[8px] text-slate-500 lg:hidden">
              Consumo promedio por mesa
            </p>
          </div>

          <div className="group relative overflow-hidden rounded-lg border border-slate-800 bg-slate-900/70 p-2 shadow-lg transition hover:border-blue-500/40 lg:px-2.5 lg:py-1">
            <div className="mb-0.5 flex items-center justify-between text-slate-400 lg:mb-0">
              <span className="text-[9px] font-bold uppercase tracking-wider lg:text-[9px]">
                Métodos de Pago
              </span>
              <Icon
                icon="solar:card-transfer-bold"
                className="h-3.5 w-3.5 text-blue-400 transition-transform group-hover:scale-110"
              />
            </div>
            <div className="grid grid-cols-3 gap-1 text-[8px] lg:mt-1 lg:gap-1.5 lg:text-[9px]">
              <div className="flex justify-between text-slate-300">
                <span className="text-slate-500">Efe.</span>
                <span className="font-bold text-white">
                  ${resumen.totalEfectivo.toFixed(2)}
                </span>
              </div>
              <div className="flex justify-between text-slate-300">
                <span className="text-slate-500">Tarj.</span>
                <span className="font-bold text-white">
                  ${resumen.totalTarjeta.toFixed(2)}
                </span>
              </div>
              <div className="flex justify-between text-slate-300">
                <span className="text-slate-500">Transf.</span>
                <span className="font-bold text-white">
                  ${resumen.totalTransferencia.toFixed(2)}
                </span>
              </div>
            </div>
          </div>
        </div>
        )}

        {/* Barra de Filtros */}
        {!loading && ventas.length === 0 ? null : (
          <div className="shrink-0 space-y-2 rounded-xl border border-slate-800/90 bg-slate-900/70 p-2.5 shadow-xl lg:space-y-1 lg:px-2.5 lg:py-1.5">
          {/* Botones de Período Rápido */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-0.5 rounded-lg border border-slate-800 bg-slate-950/80 p-0.5">
              {(
                [
                  { id: "hoy", label: "Hoy" },
                  { id: "ayer", label: "Ayer" },
                  { id: "semana", label: "Últimos 7 Días" },
                  { id: "mes", label: "Este Mes" },
                  { id: "todos", label: "Todos" },
                  { id: "custom", label: "Rango Fecha" },
                ] as const
              ).map((p) => (
                <button
                  key={p.id}
                  onClick={() => setPeriodo(p.id)}
                  className={`px-2 py-0.5 rounded-md text-[9px] font-bold transition-all cursor-pointer lg:px-2.5 lg:text-[10px] ${
                    periodo === p.id
                      ? "bg-emerald-600 text-white shadow-md shadow-emerald-600/30"
                      : "text-slate-400 hover:text-white hover:bg-slate-850"
                  }`}
                >
                  {p.label}
                </button>
              ))}
            </div>

            {/* Selector Método de Pago */}
            <div className="w-44 sm:w-52">
              <SelectSearchCreate
                size="xs"
                multiple={false}
                allowCreate={false}
                themeColor="slate"
                value={metodoPago}
                onChange={(val) => setMetodoPago(String(val))}
                options={[
                  {
                    value: "todos",
                    label: "Todos los métodos",
                    icon: "solar:wallet-money-bold",
                  },
                  {
                    value: PAYMENT_METHODS.CASH,
                    label: "Solo Efectivo",
                    icon: "solar:dollar-bold",
                  },
                  {
                    value: PAYMENT_METHODS.CARD,
                    label: "Solo Tarjeta",
                    icon: "solar:card-bold",
                  },
                  {
                    value: PAYMENT_METHODS.TRANSFER,
                    label: "Solo Transferencia",
                    icon: "solar:smartphone-bold",
                  },
                ]}
              />
            </div>
          </div>

          {/* Rango de Fechas Personalizado si aplica */}
          {periodo === "custom" && (
            <div className="flex flex-wrap items-center gap-2 border-t border-slate-800 pt-2">
              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-400 font-bold">Desde:</span>
                <input
                  type="date"
                  value={fechaInicio}
                  onChange={(e) => setFechaInicio(e.target.value)}
                  className="rounded-lg border bg-slate-950 px-2.5 py-1.5 text-[10px] text-slate-200 focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div className="flex items-center gap-2">
                <span className="text-xs text-slate-400 font-bold">Hasta:</span>
                <input
                  type="date"
                  value={fechaFin}
                  onChange={(e) => setFechaFin(e.target.value)}
                  className="rounded-lg border bg-slate-950 px-2.5 py-1.5 text-[10px] text-slate-200 focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <button
                onClick={() => cargarVentas()}
                className="cursor-pointer rounded-lg border border-slate-700 bg-slate-950 px-1.5 py-0.5 text-[9px] font-bold text-slate-200 hover:border-emerald-500 hover:text-emerald-300 transition"
              >
                Filtrar Fechas
              </button>
            </div>
          )}

          {/* Buscador de Tickets */}
          <div className="relative">
            <Icon
              icon="solar:magnifer-bold"
              className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500"
            />
            <input
              type="text"
              placeholder="Buscar por Folio (#TKT-00001), Mesa (#1), Cajero o Mesero..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-lg border border-slate-800 bg-slate-950/90 py-1 pl-9 pr-4 text-[9px] shadow-inner transition placeholder:text-slate-500 focus:outline-none lg:text-[10px]"
            />
            {search && (
              <button
                onClick={() => setSearch("")}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white"
              >
                <Icon icon="solar:close-circle-bold" className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>
        )}

        {/* Listado de Ventas / Tickets */}
        {loading ? (
          <div className="flex items-center justify-center rounded-xl border border-slate-800 bg-slate-900/60 p-8 text-center shadow-xl lg:min-h-0 lg:flex-1">
            <div className="inline-block animate-spin rounded-full h-8 w-8 border-3 border-emerald-500 border-t-transparent mb-3" />
            <p className="text-sm font-bold text-slate-300">
              Cargando tickets de venta...
            </p>
          </div>
        ) : ventas.length === 0 ? (
          <EmptyState
            title="No se encontraron ventas"
            description="No hay tickets registrados con los filtros seleccionados. Cambia el período o realiza nuevos cobros en la sección de Caja."
          />
        ) : (
          <div className="flex min-h-0 flex-col overflow-hidden rounded-xl border border-slate-800/90 bg-slate-900/70 shadow-2xl lg:flex-1">
            <div className="min-h-24 max-h-[45vh] overflow-auto overscroll-contain lg:min-h-0 lg:max-h-none lg:flex-1">
              <table className="w-full text-left border-collapse">
                <thead className="sticky top-0 z-10 bg-slate-950">
                  <tr className="border-b border-slate-800 text-[9px] font-bold text-slate-400 uppercase tracking-wider lg:text-[10px]">
                    <th className="px-3 py-2 lg:px-4 lg:py-1.5">
                      Folio / Ticket
                    </th>
                    <th className="px-3 py-2 lg:px-4 lg:py-1.5">Mesa</th>
                    <th className="px-3 py-2 lg:px-4 lg:py-1.5">
                      Fecha y Hora
                    </th>
                    <th className="hidden px-3 py-2 md:table-cell lg:px-4 lg:py-1.5">
                      Personal
                    </th>
                    <th className="hidden px-3 py-2 lg:table-cell lg:px-4 lg:py-1.5">
                      Consumo
                    </th>
                    <th className="px-3 py-2 lg:px-4 lg:py-1.5">Pago</th>
                    <th className="px-3 py-2 text-right lg:px-4 lg:py-1.5">
                      Total
                    </th>
                    <th className="px-3 py-2 text-center sm:px-4 lg:py-1.5">
                      Acciones
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 text-xs">
                  {pagination.paginatedData.map((venta) => {
                      const cantProductos = venta.items.reduce(
                        (sum, item) => sum + item.cantidad,
                        0,
                      );

                      return (
                        <tr
                          key={venta.id}
                          className="hover:bg-slate-850/60 transition-colors group cursor-pointer"
                          onClick={() => setTicketSeleccionado(venta)}
                        >
                          {/* Folio */}
                          <td className="whitespace-nowrap px-3 py-2 sm:px-4 lg:py-1.5">
                            <div className="flex items-center gap-2">
                              <span className="font-mono font-black text-emerald-400 bg-emerald-950/60 border border-emerald-500/30 px-2 py-0.5 rounded-lg text-xs">
                                {venta.folio}
                              </span>
                            </div>
                          </td>

                          {/* Mesa */}
                          <td className="whitespace-nowrap px-3 py-2 sm:px-4 lg:py-1.5">
                            <span className="inline-flex items-center gap-1 font-bold text-white bg-slate-800 px-2.5 py-1 rounded-xl border border-slate-700 text-xs">
                              <Icon
                                icon="solar:table-bold"
                                className="w-3.5 h-3.5 text-teal-400"
                              />
                              Mesa #{venta.mesa_numero}
                            </span>
                          </td>

                          {/* Fecha */}
                          <td className="whitespace-nowrap px-3 py-2 text-slate-300 sm:px-4 lg:py-1.5">
                            {formatearFecha(
                              String(venta.fecha_cierre || venta.fecha_apertura),
                            )}
                          </td>

                          {/* Personal (Mesero / Cajero) */}
                          <td className="hidden whitespace-nowrap px-3 py-2 md:table-cell sm:px-4 lg:py-1.5">
                            <div className="space-y-0.5 text-[11px]">
                              <p className="text-slate-200 font-semibold">
                                <span className="text-slate-500 font-normal">
                                  Mesero:
                                </span>{" "}
                                {venta.mesero_nombre || "N/A"}
                              </p>
                              <p className="text-slate-400">
                                <span className="text-slate-500 font-normal">
                                  Cajero:
                                </span>{" "}
                                {venta.cajero_nombre || "Cajero"}
                              </p>
                            </div>
                          </td>

                          {/* Consumo */}
                          <td className="hidden max-w-72 whitespace-normal px-3 py-2 text-slate-400 lg:table-cell lg:px-4 lg:py-1.5">
                            <div
                              className="max-w-72 wrap-break-word text-[11px] leading-4"
                              title={venta.items
                                .map(
                                  (it) => `${it.cantidad}x ${it.producto_nombre}`,
                                )
                                .join(", ")}
                            >
                              <span className="font-bold text-slate-300">
                                {cantProductos} producto(s):{" "}
                              </span>
                              {venta.items
                                .map(
                                  (it) => `${it.cantidad}x ${it.producto_nombre}`,
                                )
                                .join(", ")}
                            </div>
                          </td>

                          {/* Forma de Pago */}
                          <td className="whitespace-nowrap px-3 py-2 sm:px-4 lg:py-1.5">
                            <div className="flex flex-wrap gap-1">
                              {venta.pagos.map((p, idx) => (
                                <span
                                  key={idx}
                                  className={`px-2 py-0.5 rounded-md text-[10px] font-extrabold uppercase ${
                                    p.metodo_pago === PAYMENT_METHODS.CASH
                                      ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/30"
                                      : p.metodo_pago === PAYMENT_METHODS.CARD
                                        ? "bg-blue-500/10 text-blue-400 border border-blue-500/30"
                                        : "bg-purple-500/10 text-purple-400 border border-purple-500/30"
                                  }`}
                                >
                                  {p.metodo_pago}
                                </span>
                              ))}
                            </div>
                          </td>

                          {/* Total */}
                          <td className="whitespace-nowrap px-3 py-2 text-right sm:px-4 lg:py-1.5">
                            <span className="font-black text-sm sm:text-base text-emerald-400 font-display">
                              ${Number(venta.total).toFixed(2)}
                            </span>
                          </td>

                          {/* Acciones */}
                          <td
                            className="whitespace-nowrap px-3 py-2 text-center sm:px-4 lg:py-1.5"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <div className="flex items-center justify-center gap-1.5">
                              <button
                                onClick={() => setTicketSeleccionado(venta)}
                                className="inline-flex items-center gap-0.5 rounded-lg border border-slate-700 bg-slate-950 px-1.5 py-0.5 text-[9px] font-bold text-slate-200 hover:border-amber-500 hover:text-amber-300 transition cursor-pointer"
                                title="Imprimir ticket en impresora de calor"
                              >
                                <Icon
                                  icon="solar:printer-bold"
                                  className="w-3.5 h-3.5"
                                />
                                <span className="hidden sm:inline">Ticket</span>
                              </button>

                              <button
                                onClick={() => setTicketSeleccionado(venta)}
                                className="inline-flex items-center justify-center rounded-lg border border-slate-700 bg-slate-950 p-1.5 text-slate-200 hover:border-emerald-500 hover:text-emerald-300 transition cursor-pointer"
                                title="Ver detalle completo"
                              >
                                <Icon icon="solar:eye-bold" className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              <PaginationControls pagination={pagination} itemLabel="tickets" />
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
