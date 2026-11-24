"use client";

import { useEffect, useState, useCallback, useMemo } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import Navbar from "@/components/layout/Navbar";
import Footer from "@/components/layout/Footer";
import TicketTermicoModal from "@/components/ui/TicketTermicoModal";
import { api, type Cuenta, type CuentaItem, type ItemPagoInput, type VentaTicket } from "@/services/api";
import { useToastStore } from "@/stores/toastStore";
import { useAuthStore } from "@/stores/authStore";
import { useSocketCaja } from "@/services/useSocketCaja";
import Icon from "@/components/ui/Icon";
import EmptyState from "@/components/ui/EmptyState";
import { CUENTA_STATES, ITEM_STATES, MESA_STATES, PAYMENT_METHODS, USER_ROLES } from '@/constants/domain';

const METODOS_PAGO_CONFIG = [
  {
    id: PAYMENT_METHODS.CASH,
    label: "Efectivo",
    icon: "solar:banknote-bold",
    color: "text-emerald-400",
  },
  {
    id: PAYMENT_METHODS.CARD,
    label: "Tarjeta Crédito/Débito",
    icon: "solar:card-bold",
    color: "text-blue-400",
  },
  {
    id: PAYMENT_METHODS.TRANSFER,
    label: "Transferencia / QR",
    icon: "solar:qr-code-bold",
    color: "text-purple-400",
  },
];

export default function CajaPage() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const mesaIdParam = searchParams.get("mesaId");

  const [cuentas, setCuentas] = useState<Cuenta[]>([]);
  const [loading, setLoading] = useState(true);
  const [cuentaSeleccionada, setCuentaSeleccionada] = useState<Cuenta | null>(
    null,
  );
  const [filtroMesero, setFiltroMesero] = useState<string>("todos");

  const [pagos, setPagos] = useState<ItemPagoInput[]>([
    { metodo_pago: PAYMENT_METHODS.CASH, monto: 0, efectivo_recibido: 0 },
  ]);

  const [procesando, setProcesando] = useState(false);
  const [ticketFinal, setTicketFinal] = useState<VentaTicket | null>(null);
  const [mostrarConfirmacionPago, setMostrarConfirmacionPago] =
    useState<Cuenta | null>(null);
  const { addToast } = useToastStore();
  const { user } = useAuthStore();

  const abrirModalCobro = async (cuenta: Cuenta) => {
    // Como ahora las cuentas están consolidadas por mesa, usamos los datos directamente
    // Agrupar items repetidos
    const itemsAgrupados = agruparItemsRepetidos(cuenta.items || []);
    setCuentaSeleccionada({ ...cuenta, items: itemsAgrupados });
    setPagos([
      {
        metodo_pago: PAYMENT_METHODS.CASH,
        monto: Number(cuenta.total),
        efectivo_recibido: Number(cuenta.total),
      },
    ]);
  };

  // Función para agrupar items repetidos
  const agruparItemsRepetidos = (items: CuentaItem[]) => {
    const itemsMap = new Map<string, CuentaItem>();

    for (const item of items) {
      const key = item.producto_nombre;
      if (itemsMap.has(key)) {
        const existente = itemsMap.get(key)!;
        existente.cantidad += item.cantidad;
        existente.precio_unitario = item.precio_unitario; // Mantener el precio unitario original
      } else {
        itemsMap.set(key, { ...item });
      }
    }

    return Array.from(itemsMap.values());
  };

  const cargarCuentas = useCallback(async () => {
    try {
      const data = await api.getCuentas();
      // Si el usuario autenticado es mesero, solo mostrar cuentas de las mesas que él está atendiendo
      const cuentasFiltradas =
        user?.rol === USER_ROLES.WAITER
          ? data.filter((c) => c.mesero_id === user.id)
          : data;

      setCuentas(cuentasFiltradas);

      if (mesaIdParam) {
        const encontrada = cuentasFiltradas.find(
          (c: Cuenta) => c.mesa_id === Number(mesaIdParam),
        );
        if (encontrada) {
          abrirModalCobro(encontrada);
        } else {
          addToast({
            title: `Mesa #${mesaIdParam}`,
            description:
              user?.rol === USER_ROLES.WAITER
                ? "Esta mesa no pertenece a tus mesas atendidas o aún no tiene ítems entregados."
                : "No se encontró cuenta con ítems entregados en esta mesa.",
            type: "warning",
            duration: 4000,
          });
        }
        // Quitar el parámetro para que una recarga no reabra el modal
        router.replace("/caja", { scroll: false });
      }
    } catch (err) {
      console.error("Error al cargar cuentas:", err);
    } finally {
      setLoading(false);
    }
  }, [mesaIdParam, user, addToast, router]);

  const meserosDisponibles = useMemo(() => {
    const nombres = new Set<string>();
    cuentas.forEach((c) => {
      if (c.mesero_nombre) nombres.add(c.mesero_nombre);
    });
    return Array.from(nombres);
  }, [cuentas]);

  const cuentasMostradas = useMemo(() => {
    if (user?.rol === USER_ROLES.WAITER) return cuentas;
    if (filtroMesero === "todos") return cuentas;
    return cuentas.filter((c) => c.mesero_nombre === filtroMesero);
  }, [cuentas, filtroMesero, user]);

  useEffect(() => {
    cargarCuentas();
  }, [cargarCuentas]);

  // Escuchar eventos de WebSocket para recargar cuentas automáticamente
  useSocketCaja(() => {
    cargarCuentas();
  });

  const agregarMetodoPago = () => {
    if (!cuentaSeleccionada) return;

    // Si solo hay 1 método y cubre el total, dividir automáticamente en 2 partes iguales
    if (
      pagos.length === 1 &&
      Math.abs(Number(pagos[0].monto) - totalCuenta) < 0.01
    ) {
      const parte1 = Number((totalCuenta / 2).toFixed(2));
      const parte2 = Number((totalCuenta - parte1).toFixed(2));
      setPagos([
        {
          ...pagos[0],
          monto: parte1,
          efectivo_recibido:
            pagos[0].metodo_pago === PAYMENT_METHODS.CASH ? parte1 : undefined,
        },
        {
          metodo_pago: PAYMENT_METHODS.CARD,
          monto: parte2,
          referencia: "",
        },
      ]);
      return;
    }

    // Si ya hay varios métodos, calcular el saldo restante pendiente de cubrir
    const totalActual = pagos.reduce((sum, p) => sum + Number(p.monto || 0), 0);
    const restante = Math.max(
      0,
      Number((totalCuenta - totalActual).toFixed(2)),
    );

    setPagos([
      ...pagos,
      { metodo_pago: PAYMENT_METHODS.CARD, monto: restante, referencia: "" },
    ]);
  };

  const dividirEnPartesIguales = (nPartes?: number) => {
    if (!cuentaSeleccionada) return;
    const n = nPartes || pagos.length;
    if (n <= 1) return;

    const base = Math.floor((totalCuenta / n) * 100) / 100;
    const centavosRestantes = Math.round((totalCuenta - base * n) * 100) / 100;

    const nuevos: ItemPagoInput[] = [];
    for (let i = 0; i < n; i++) {
      const montoParte = Number(
        (base + (i === 0 ? centavosRestantes : 0)).toFixed(2),
      );
      const metodoActual =
        pagos[i]?.metodo_pago || (i === 0 ? PAYMENT_METHODS.CASH : PAYMENT_METHODS.CARD);
      nuevos.push({
        metodo_pago: metodoActual,
        monto: montoParte,
        efectivo_recibido: metodoActual === PAYMENT_METHODS.CASH ? montoParte : undefined,
        referencia: pagos[i]?.referencia || "",
      });
    }
    setPagos(nuevos);
  };

  const ajustarAlRestante = (index: number) => {
    if (!cuentaSeleccionada) return;
    const otrosTotal = pagos.reduce(
      (sum, p, i) => (i === index ? sum : sum + Number(p.monto || 0)),
      0,
    );
    const restante = Math.max(0, Number((totalCuenta - otrosTotal).toFixed(2)));
    actualizarPago(index, "monto", restante);
  };

  const eliminarMetodoPago = (index: number) => {
    if (pagos.length === 1) return;
    const nuevos = pagos.filter((_, i) => i !== index);
    if (nuevos.length === 1) {
      nuevos[0].monto = totalCuenta;
      if (nuevos[0].metodo_pago === PAYMENT_METHODS.CASH) {
        nuevos[0].efectivo_recibido = totalCuenta;
      }
    }
    setPagos(nuevos);
  };

  const actualizarPago = (
    index: number,
    campo: keyof ItemPagoInput,
    valor: ItemPagoInput[keyof ItemPagoInput],
  ) => {
    const nuevos = [...pagos];
    const prevMonto = nuevos[index].monto;
    nuevos[index] = { ...nuevos[index], [campo]: valor };

    if (campo === "metodo_pago" && valor === PAYMENT_METHODS.CASH) {
      nuevos[index].efectivo_recibido = nuevos[index].monto;
    }

    if (campo === "monto" && nuevos[index].metodo_pago === PAYMENT_METHODS.CASH) {
      const numValor =
        typeof valor === "number" ? valor : parseFloat(String(valor)) || 0;
      const efectivoRecibido = Number(nuevos[index].efectivo_recibido || 0);
      if (
        efectivoRecibido === Number(prevMonto) ||
        efectivoRecibido < numValor
      ) {
        nuevos[index].efectivo_recibido = numValor;
      }
    }

    setPagos(nuevos);
  };

  const totalAbonado = Number(
    pagos.reduce((sum, p) => sum + Number(p.monto || 0), 0).toFixed(2),
  );
  const totalCuenta = Number(Number(cuentaSeleccionada?.total || 0).toFixed(2));
  const diferencia = Number((totalAbonado - totalCuenta).toFixed(2));
  const montoCubiertoExacto = Math.abs(diferencia) < 0.01;
  const esExcedente = diferencia > 0.01;
  const esFaltante = diferencia < -0.01;

  const cambio = pagos.reduce((sum, p) => {
    if (p.metodo_pago === PAYMENT_METHODS.CASH) {
      const rec = Number(p.efectivo_recibido || 0);
      const mon = Number(p.monto || 0);
      return sum + Math.max(0, rec - mon);
    }
    return sum;
  }, 0);

  const pagosValidos =
    montoCubiertoExacto && pagos.every((p) => Number(p.monto) > 0);

  const handleCobrar = async () => {
    if (!cuentaSeleccionada) return;

    setProcesando(true);
    const idempotencyKey = `pago-mesa-${cuentaSeleccionada.mesa_id}-${Date.now()}`;

    try {
      // Refresh account state before processing to avoid stale state
      const cuentaActualizada = await api.getCuentaById(
        cuentaSeleccionada.cuenta_id,
      );

      // Check if account is already processed
      if (cuentaActualizada.estado === CUENTA_STATES.PAID) {
        addToast({
          title: "Cuenta ya liquidada",
          description: "Esta cuenta ya ha sido liquidada previamente.",
          type: "warning",
          duration: 4000,
        });
        cargarCuentas();
        setCuentaSeleccionada(null);
        return;
      }

      // Validar que el total no haya cambiado (race condition protection)
      if (
        Math.abs(
          Number(cuentaActualizada.total) - Number(cuentaSeleccionada.total),
        ) > 0.01
      ) {
        addToast({
          title: "Cuenta modificada",
          description:
            "El total de la cuenta ha cambiado. Recargando información...",
          type: "warning",
          duration: 4000,
        });
        cargarCuentas();
        setCuentaSeleccionada(null);
        return;
      }

      // If account is pending confirmation (mesero already charged), cajero confirms it
      if (cuentaActualizada.estado === "pendiente_confirmacion") {
        await api.confirmarPago(cuentaSeleccionada.cuenta_id);

        // Update mesa to available
        try {
          await api.updateEstadoMesa(cuentaSeleccionada.mesa_id, MESA_STATES.AVAILABLE);
        } catch (err) {
          console.error(
            "Error al actualizar estado de mesa después de pago:",
            err,
          );
          addToast({
            title: "Advertencia",
            description:
              "Pago procesado pero error al liberar mesa. Contacte a soporte.",
            type: "warning",
            duration: 5000,
          });
        }

        addToast({
          title: `¡Pago Confirmado! ✅`,
          description: `Mesa #${cuentaSeleccionada.mesa_numero} liquidada ($${totalCuenta.toFixed(2)})`,
          type: "success",
          duration: 5000,
        });

        setTicketFinal({
          id: cuentaSeleccionada.cuenta_id,
          folio: `TKT-${String(cuentaSeleccionada.cuenta_id).padStart(5, "0")}`,
          mesa_id: cuentaSeleccionada.mesa_id,
          mesa_numero: cuentaSeleccionada.mesa_numero,
          pedido_ids: cuentaSeleccionada.pedido_ids || "",
          subtotal: Number(
            cuentaSeleccionada.subtotal || cuentaSeleccionada.total,
          ),
          descuento: Number(cuentaSeleccionada.descuento || 0),
          total: Number(cuentaSeleccionada.total),
          estado: CUENTA_STATES.PAID,
          fecha_apertura: new Date().toISOString(),
          fecha_cierre: new Date().toISOString(),
          mesero_nombre: cuentaSeleccionada.mesero_nombre || "Mesero",
          cajero_nombre: user?.nombre || "Cajero",
          pagos: pagos.map((p, idx) => ({
            id: idx + 1,
            cuenta_id: cuentaSeleccionada.cuenta_id,
            cajero_id: user?.id || 1,
            cajero_nombre: user?.nombre || "Cajero",
            metodo_pago: p.metodo_pago,
            monto: Number(p.monto),
            efectivo_recibido: Number(p.efectivo_recibido || p.monto),
            cambio:
              p.metodo_pago === PAYMENT_METHODS.CASH
                ? Math.max(
                    0,
                    Number(p.efectivo_recibido || 0) - Number(p.monto),
                  )
                : 0,
            referencia: p.referencia || null,
            fecha_pago: new Date().toISOString(),
          })),
          items: (cuentaSeleccionada.items || []).map((it) => ({
            id: it.id,
            pedido_id: 0,
            producto_id: it.id,
            producto_nombre: it.producto_nombre,
            cantidad: it.cantidad,
            precio_unitario: it.precio_unitario,
            subtotal: it.cantidad * it.precio_unitario,
            observaciones: it.observaciones || null,
          })),
        });
        setCuentaSeleccionada(null);
        cargarCuentas();
        return;
      }

      if (user?.rol === USER_ROLES.WAITER) {
        // Mesero: procesar pago pendiente de confirmación para la cuenta
        await api.procesarPagoPendiente(
          cuentaSeleccionada.cuenta_id,
          pagos,
          idempotencyKey,
        );

        addToast({
          title: `¡Pago Procesado!`,
          description: `Por favor entregue $${totalCuenta.toFixed(2)} a caja para confirmar la transacción`,
          type: "success",
          duration: 6000,
        });

        setCuentaSeleccionada(null);
        cargarCuentas();
      } else {
        // Cajero: procesar pago directo para la cuenta completa
        await api.procesarPago(
          cuentaSeleccionada.cuenta_id,
          pagos,
          idempotencyKey,
        );

        // Update mesa to available after successful payment
        try {
          await api.updateEstadoMesa(cuentaSeleccionada.mesa_id, MESA_STATES.AVAILABLE);
        } catch (err) {
          console.error(
            "Error al actualizar estado de mesa después de pago:",
            err,
          );
          addToast({
            title: "Advertencia",
            description:
              "Pago procesado pero error al liberar mesa. Contacte a soporte.",
            type: "warning",
            duration: 5000,
          });
        }

        addToast({
          title: `¡Cobro Exitoso!`,
          description: `Mesa #${cuentaSeleccionada.mesa_numero} liquidada ($${totalCuenta.toFixed(2)}) y libre para nuevos clientes`,
          type: "success",
          duration: 5000,
        });

        setTicketFinal({
          id: cuentaSeleccionada.cuenta_id,
          folio: `TKT-${String(cuentaSeleccionada.cuenta_id).padStart(5, "0")}`,
          mesa_id: cuentaSeleccionada.mesa_id,
          mesa_numero: cuentaSeleccionada.mesa_numero,
          pedido_ids: cuentaSeleccionada.pedido_ids || "",
          subtotal: Number(
            cuentaSeleccionada.subtotal || cuentaSeleccionada.total,
          ),
          descuento: Number(cuentaSeleccionada.descuento || 0),
          total: Number(cuentaSeleccionada.total),
          estado: CUENTA_STATES.PAID,
          fecha_apertura: new Date().toISOString(),
          fecha_cierre: new Date().toISOString(),
          mesero_nombre: cuentaSeleccionada.mesero_nombre || "Mesero",
          cajero_nombre: user?.nombre || "Cajero",
          pagos: pagos.map((p, idx) => ({
            id: idx + 1,
            cuenta_id: cuentaSeleccionada.cuenta_id,
            cajero_id: user?.id || 1,
            cajero_nombre: user?.nombre || "Cajero",
            metodo_pago: p.metodo_pago,
            monto: Number(p.monto),
            efectivo_recibido: Number(p.efectivo_recibido || p.monto),
            cambio:
              p.metodo_pago === PAYMENT_METHODS.CASH
                ? Math.max(
                    0,
                    Number(p.efectivo_recibido || 0) - Number(p.monto),
                  )
                : 0,
            referencia: p.referencia || null,
            fecha_pago: new Date().toISOString(),
          })),
          items: (cuentaSeleccionada.items || []).map((it) => ({
            id: it.id,
            pedido_id: 0,
            producto_id: it.id,
            producto_nombre: it.producto_nombre,
            cantidad: it.cantidad,
            precio_unitario: it.precio_unitario,
            subtotal: it.cantidad * it.precio_unitario,
            observaciones: it.observaciones || null,
          })),
        });
        setCuentaSeleccionada(null);
        cargarCuentas();
      }
    } catch (err: any) {
      // If error is about account already processed, refresh and notify
      if (
        err.message?.includes("ya está siendo procesada") ||
        err.message?.includes("ya ha sido liquidada")
      ) {
        addToast({
          title: "Estado actualizado",
          description: "La cuenta ya ha sido procesada. Actualizando lista...",
          type: "info",
          duration: 3000,
        });
        cargarCuentas();
        setCuentaSeleccionada(null);
      } else {
        addToast({ title: 'Error', description: err.message || "Error al procesar cobro", type: 'warning', duration: 6000 });
      }
    } finally {
      setProcesando(false);
    }
  };

  const handleConfirmarPago = async (cuenta: Cuenta) => {
    setMostrarConfirmacionPago(cuenta);
  };

  const ejecutarConfirmacionPago = async () => {
    const cuenta = mostrarConfirmacionPago;
    if (!cuenta) return;

    setProcesando(true);
    setMostrarConfirmacionPago(null);
    try {
      // Confirmar pago de la cuenta completa
      await api.confirmarPago(cuenta.cuenta_id);

      // Actualizar estado de la mesa
      try {
        await api.updateEstadoMesa(cuenta.mesa_id, MESA_STATES.AVAILABLE);
      } catch (err) {
        console.error(
          "Error al actualizar estado de mesa después de confirmar pago:",
          err,
        );
        addToast({
          title: "Advertencia",
          description:
            "Pago confirmado pero error al liberar mesa. Contacte a soporte.",
          type: "warning",
          duration: 5000,
        });
      }

      addToast({
        title: `¡Pago Confirmado! ✅`,
        description: `Mesa #${cuenta.mesa_numero} liquidada exitosamente`,
        type: "success",
        duration: 4000,
      });

      setTicketFinal({
        id: cuenta.cuenta_id,
        folio: `TKT-${String(cuenta.cuenta_id).padStart(5, "0")}`,
        mesa_id: cuenta.mesa_id,
        mesa_numero: cuenta.mesa_numero,
        pedido_ids: cuenta.pedido_ids || "",
        subtotal: Number(cuenta.subtotal || cuenta.total),
        descuento: Number(cuenta.descuento || 0),
        total: Number(cuenta.total),
        estado: CUENTA_STATES.PAID,
        fecha_apertura: new Date().toISOString(),
        fecha_cierre: new Date().toISOString(),
        mesero_nombre: cuenta.mesero_nombre || "Mesero",
        cajero_nombre: user?.nombre || "Cajero",
        pagos: [],
        items: (cuenta.items || []).map((it) => ({
          id: it.id,
          pedido_id: 0,
          producto_id: it.id,
          producto_nombre: it.producto_nombre,
          cantidad: it.cantidad,
          precio_unitario: it.precio_unitario,
          subtotal: it.cantidad * it.precio_unitario,
          observaciones: it.observaciones || null,
        })),
      });
      cargarCuentas();
    } catch (err: any) {
      addToast({ title: 'Error', description: err.message || "Error al confirmar pago", type: 'warning', duration: 6000 });
    } finally {
      setProcesando(false);
    }
  };

  return (
    <div className="h-screen bg-slate-950 text-slate-100 flex flex-col overflow-hidden">
      <Navbar />

   <main
  className={`mx-auto flex w-full flex-1 overflow-y-auto relative p-3 sm:p-4 lg:px-6 lg:pt-2 ${
    !loading && cuentasMostradas.length === 0
      ? "pb-14"
      : "max-w-7xl flex-col space-y-3 pb-32 sm:pb-36 lg:space-y-1.5 lg:pb-28"
  }`}
>
        {/* Cabecera de Caja */}
        {!loading && cuentasMostradas.length === 0 ? null : (
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 sm:gap-3 md:gap-4 mb-2 sm:mb-3 md:mb-6">
            <div className="flex items-center gap-1.5 sm:gap-2 md:gap-3">
              <div className="w-8 h-8 sm:w-10 sm:h-10 md:w-12 md:h-12 rounded-xl sm:rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
                <Icon
                  icon="solar:cash-out-bold"
                  className="w-4 h-4 sm:w-5 sm:h-5 md:w-7 md:h-7"
                />
              </div>
              <div>
                <h1 className="text-base sm:text-lg md:text-xl lg:text-2xl font-black tracking-tight text-white font-display flex items-center gap-1 sm:gap-2 flex-wrap">
                  <span>Caja</span>
                  <span className="text-[9px] sm:text-[10px] md:text-xs bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 px-1.5 sm:px-2 md:px-2.5 py-0.5 rounded-full font-extrabold">
                    {user?.rol === USER_ROLES.WAITER
                      ? `Mis Cuentas: ${cuentasMostradas.length}`
                      : `Cuentas: ${cuentasMostradas.length}`}
                  </span>
                </h1>
                <p className="text-[9px] sm:text-[10px] md:text-xs text-slate-400 font-medium">
                  {user?.rol === USER_ROLES.WAITER
                    ? "Cuentas de las mesas que tú estás atendiendo"
                    : "Cobro y liquidación de cuentas"}
                </p>
              </div>
            </div>

            {/* Filtro por mesero para Administradores y Cajeros */}
            {user?.rol !== USER_ROLES.WAITER && meserosDisponibles.length > 0 && (
              <div className="flex items-center gap-1.5 flex-wrap bg-slate-900/60 p-1.5 rounded-2xl border border-slate-800">
                <span className="text-[10px] font-bold text-slate-400 px-1.5 flex items-center gap-1">
                  <Icon
                    icon="solar:user-id-bold"
                    className="w-3 h-3 text-purple-400"
                  />
                  Mesero:
                </span>
                <button
                  onClick={() => setFiltroMesero("todos")}
                  className={`px-2.5 py-1 rounded-xl text-xs font-bold transition-all ${
                    filtroMesero === "todos"
                      ? "bg-emerald-600 text-white shadow-sm"
                      : "text-slate-400 hover:text-white hover:bg-slate-800"
                  }`}
                >
                  Todos
                </button>
                {meserosDisponibles.map((m) => (
                  <button
                    key={m}
                    onClick={() => setFiltroMesero(m)}
                    className={`px-2.5 py-1 rounded-xl text-xs font-bold transition-all ${
                      filtroMesero === m
                        ? "bg-purple-600 text-white shadow-sm"
                        : "text-slate-400 hover:text-white hover:bg-slate-800"
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Grid de Cuentas Abiertas */}
        {loading ? (
          <div className="text-center py-16 sm:py-24">
            <div className="inline-block animate-spin rounded-full h-10 w-10 sm:h-12 sm:w-12 border-b-2 border-emerald-500"></div>
            <p className="mt-3 sm:mt-4 text-xs sm:text-sm font-semibold text-slate-400">
              Consultando terminal de cuentas...
            </p>
          </div>
        ) : cuentasMostradas.length === 0 ? (
          <EmptyState
            title={
              user?.rol === USER_ROLES.WAITER
                ? "No tienes cuentas pendientes"
                : "No hay cuentas pendientes"
            }
            description={
              user?.rol === USER_ROLES.WAITER
                ? "Solo se muestran las cuentas de las mesas que tú estás atendiendo una vez que tienen platillos entregados."
                : "Todas las mesas están al día o no tienen comanda activa generada."
            }
          />
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4 md:gap-5">
            {cuentasMostradas.map((c) => {
              const esPendienteConfirmacion =
                c.estado === "pendiente_confirmacion";
              const mostrarBotonProcesar =
                user?.rol === USER_ROLES.WAITER && !esPendienteConfirmacion;
              const mostrarBotonConfirmar =
                (user?.rol === USER_ROLES.CASHIER || user?.rol === USER_ROLES.ADMIN) &&
                esPendienteConfirmacion;
              const mostrarBotonCobrarDirecto =
                (user?.rol === USER_ROLES.CASHIER || user?.rol === USER_ROLES.ADMIN) &&
                !esPendienteConfirmacion;
              const numeroPedidos = c.pedido_ids
                ? c.pedido_ids.split(",").length
                : 1;

              return (
                <div
                  key={c.cuenta_id}
                  className={`bg-slate-900/90 border rounded-2xl sm:rounded-3xl p-3 sm:p-5 shadow-xl flex flex-col justify-between backdrop-blur-md transition-all group ${
                    esPendienteConfirmacion
                      ? "border-amber-500/50 hover:border-amber-400/60"
                      : "border-slate-800 hover:border-emerald-500/40"
                  }`}
                >
                  <div>
                    <div className="flex justify-between items-start mb-2 sm:mb-3">
                      <div className="flex items-center gap-1.5 sm:gap-2">
                        <span className="text-xl sm:text-2xl font-black text-white font-display">
                          Mesa #{c.mesa_numero}
                        </span>
                        {c.mesa_zona && (
                          <span className="text-[10px] font-extrabold text-cyan-300 bg-cyan-950/80 border border-cyan-500/40 px-2 py-0.5 rounded-lg flex items-center gap-1">
                            <Icon icon="solar:map-point-linear" className="w-2.5 h-2.5 text-cyan-400" />
                            {c.mesa_zona}
                          </span>
                        )}
                        <span className="text-[9px] sm:text-[10px] text-slate-400 font-mono font-bold bg-slate-950 px-1.5 sm:px-2 py-0.5 rounded-lg border border-slate-800">
                          {numeroPedidos > 1
                            ? `${numeroPedidos} pedidos`
                            : "1 pedido"}
                        </span>
                      </div>

                      <span
                        className={`text-[9px] sm:text-[10px] font-extrabold px-2 sm:px-2.5 py-0.5 sm:py-1 rounded-lg sm:rounded-xl border flex items-center gap-0.5 sm:gap-1 ${
                          c.estado === "pre_cuenta"
                            ? "bg-yellow-950/40 text-yellow-300 border-yellow-800/60"
                            : esPendienteConfirmacion
                              ? "bg-amber-950/40 text-amber-300 border-amber-800/60"
                              : "bg-emerald-950/40 text-emerald-300 border-emerald-800/60"
                        }`}
                      >
                        <Icon
                          icon="solar:clock-circle-bold"
                          className="w-3 h-3 sm:w-3.5 sm:h-3.5"
                        />
                        <span className="hidden sm:inline">
                          {c.estado === "pre_cuenta"
                            ? "Pre-Cuenta"
                            : esPendienteConfirmacion
                              ? "⏳ Esperando Caja"
                              : " Listo para Cobrar"}
                        </span>
                        <span className="sm:hidden">
                          {c.estado === "pre_cuenta"
                            ? "Pre"
                            : esPendienteConfirmacion
                              ? "⏳"
                              : "✅"}
                        </span>
                      </span>
                    </div>

                    {/* Información del mesero asignado */}
                    {c.mesero_nombre && (
                      <div className="mb-2 px-2.5 py-1.5 bg-slate-950/70 border border-slate-800/80 rounded-xl flex items-center justify-between text-xs">
                        <span className="flex items-center gap-1.5 text-slate-300">
                          <Icon
                            icon="solar:user-id-bold"
                            className="w-3.5 h-3.5 text-purple-400 shrink-0"
                          />
                          <span>Mesero:</span>
                          <strong className="text-white font-bold">
                            {c.mesero_nombre}
                          </strong>
                        </span>
                        {user?.rol === USER_ROLES.WAITER && (
                          <span className="text-[9px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                            Atiendes tú
                          </span>
                        )}
                      </div>
                    )}

                    {/* Desglose de platillos en la tarjeta de Caja */}
                    {c.items &&
                      c.items.length > 0 &&
                      (() => {
                        const entregados = c.items.filter(
                          (it) => it.estado_item === ITEM_STATES.DELIVERED,
                        );
                        if (entregados.length === 0) return null;

                        // Agrupar items repetidos
                        const itemsAgrupados =
                          agruparItemsRepetidos(entregados);

                        return (
                          <div className="my-1.5 sm:my-2 p-2 sm:p-2.5 bg-slate-950/70 border border-slate-800/80 rounded-xl sm:rounded-2xl">
                            <div className="flex justify-between items-center text-[9px] sm:text-[10px] font-black uppercase text-slate-400 pb-1 sm:pb-1.5 mb-1 sm:mb-1.5 border-b border-slate-800">
                              <span className="flex items-center gap-0.5 sm:gap-1">
                                Entregados: {itemsAgrupados.length}
                              </span>
                              <span className="font-mono text-emerald-400 font-bold">
                                ${Number(c.subtotal).toFixed(2)}
                              </span>
                            </div>
                            <div className="max-h-20 sm:max-h-28 overflow-y-auto space-y-1 sm:space-y-1.5 scrollbar-thin pr-0.5 sm:pr-1">
                              {itemsAgrupados.map((it, index: number) => (
                                <div
                                  key={`${it.producto_nombre}-${index}`}
                                  className="grid grid-cols-[2rem_minmax(0,1fr)_4rem] sm:grid-cols-[2.75rem_minmax(0,1fr)_6rem] items-center text-[10px] sm:text-xs gap-2 sm:gap-3"
                                >
                                  <span className="w-8 sm:w-11 text-center font-black text-white bg-slate-800 px-1 sm:px-1.5 py-0.5 sm:py-1 rounded text-[9px] sm:text-[10px] font-display">
                                    {it.cantidad}x
                                  </span>
                                  <span className="text-slate-200 truncate text-[10px] sm:text-xs">
                                    {it.producto_nombre}
                                  </span>
                                  <div className="text-right min-w-0">
                                    {it.cantidad > 1 && (
                                      <span className="text-[8px] sm:text-[9px] text-slate-500 font-mono block">
                                        ${Number(it.precio_unitario).toFixed(2)}{" "}
                                        c/u
                                      </span>
                                    )}
                                    <span className="text-slate-300 font-mono font-bold text-[10px] sm:text-xs">
                                      $
                                      {(
                                        it.cantidad * it.precio_unitario
                                      ).toFixed(2)}
                                    </span>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        );
                      })()}

                    {/* Desglose Económico */}
                    <div className="space-y-0.5 sm:space-y-1 py-1.5 sm:py-2 text-[10px] sm:text-xs border-y border-slate-800/80 my-2 sm:my-3">
                      <div className="flex justify-between text-slate-400 font-medium">
                        <span>Subtotal:</span>
                        <span>${Number(c.subtotal).toFixed(2)}</span>
                      </div>
                      {Number(c.descuento) > 0 && (
                        <div className="flex justify-between text-rose-400 font-medium">
                          <span>Descuento:</span>
                          <span>-${Number(c.descuento).toFixed(2)}</span>
                        </div>
                      )}
                    </div>

                    <div className="flex justify-between items-baseline mb-3 sm:mb-4">
                      <span className="text-[10px] sm:text-xs font-extrabold text-slate-400 uppercase tracking-wider">
                        Total
                      </span>
                      <span className="text-2xl sm:text-3xl font-black text-emerald-400 font-display">
                        ${Number(c.total).toFixed(2)}
                      </span>
                    </div>
                  </div>

                  {/* Botones según rol y estado */}
                  {mostrarBotonProcesar && (
                    <button
                      onClick={() => abrirModalCobro(c)}
                      className="w-full py-2 sm:py-3 bg-linear-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-extrabold rounded-xl sm:rounded-2xl shadow-lg shadow-emerald-600/30 flex items-center justify-center gap-1.5 sm:gap-2 text-[11px] sm:text-sm transition-all duration-200 cursor-pointer"
                    >
                      <Icon
                        icon="solar:card-transfer-bold"
                        className="w-4 h-4 sm:w-5 sm:h-5"
                      />
                      <span>Procesar Cobro</span>
                    </button>
                  )}

                  {mostrarBotonConfirmar && (
                    <button
                      onClick={() => handleConfirmarPago(c)}
                      disabled={procesando}
                      className="w-full py-2 sm:py-3 bg-linear-to-r from-amber-600 to-orange-600 hover:from-amber-500 hover:to-orange-500 disabled:opacity-40 disabled:pointer-events-none text-white font-extrabold rounded-xl sm:rounded-2xl shadow-lg shadow-amber-600/30 flex items-center justify-center gap-1.5 sm:gap-2 text-[11px] sm:text-sm transition-all duration-200 cursor-pointer"
                    >
                      <Icon
                        icon="solar:check-circle-bold"
                        className="w-4 h-4 sm:w-5 sm:h-5"
                      />
                      <span>
                        {procesando ? "Confirmando..." : "Confirmar Pago"}
                      </span>
                    </button>
                  )}

                  {mostrarBotonCobrarDirecto && (
                    <button
                      onClick={() => abrirModalCobro(c)}
                      className="w-full py-2 sm:py-3 bg-linear-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-extrabold rounded-xl sm:rounded-2xl shadow-lg shadow-emerald-600/30 flex items-center justify-center gap-1.5 sm:gap-2 text-[11px] sm:text-sm transition-all duration-200 cursor-pointer"
                    >
                      <Icon
                        icon="solar:card-transfer-bold"
                        className="w-4 h-4 sm:w-5 sm:h-5"
                      />
                      <span>Cobrar Directo</span>
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </main>

      {/* Modal de Cobro y Pagos Divididos con Iconify */}
      {cuentaSeleccionada && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-2 sm:p-4 animate-fade-in">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl sm:rounded-3xl max-w-2xl w-full p-3 sm:p-4 shadow-2xl relative text-white flex flex-col max-h-[95vh] overflow-y-auto">
            <div className="flex justify-between items-start pb-2 border-b border-slate-800 mb-2 sm:mb-3">
              <div>
                <h3 className="text-base sm:text-lg font-black font-display text-white flex items-center gap-2">
                  <span>Cobrar Mesa #{cuentaSeleccionada.mesa_numero}</span>
                  {cuentaSeleccionada.mesa_zona && (
                    <span className="text-xs font-extrabold text-cyan-300 bg-cyan-950/80 border border-cyan-500/40 px-2 py-0.5 rounded-lg flex items-center gap-1">
                      <Icon icon="solar:map-point-linear" className="w-3 h-3 text-cyan-400" />
                      {cuentaSeleccionada.mesa_zona}
                    </span>
                  )}
                </h3>
                <p className="text-[10px] sm:text-[11px] text-slate-400 font-medium">
                  Total:{" "}
                  <strong className="text-emerald-400 font-display text-[10px] sm:text-xs">
                    ${totalCuenta.toFixed(2)}
                  </strong>
                </p>
              </div>
              <button
                onClick={() => setCuentaSeleccionada(null)}
                className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg bg-slate-800 text-slate-400 hover:text-white flex items-center justify-center transition"
              >
                <Icon
                  icon="solar:close-circle-bold"
                  className="w-3.5 h-3.5 sm:w-4 sm:h-4"
                />
              </button>
            </div>

            {/* Desglose Detallado de Productos Consumidos */}
            {cuentaSeleccionada.items &&
              cuentaSeleccionada.items.length > 0 && (
                <div className="mb-2 sm:mb-3 p-2 sm:p-2.5 bg-slate-950/80 border border-slate-800 rounded-lg sm:rounded-xl shadow-inner">
                  <div className="flex items-center justify-between pb-1 sm:pb-1.5 mb-1 sm:mb-1.5 border-b border-slate-800/80">
                    <span className="text-[9px] sm:text-[10px] font-black uppercase tracking-wider text-emerald-400 flex items-center gap-0.5 sm:gap-1">
                      <Icon
                        icon="solar:bill-list-bold"
                        className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-emerald-400"
                      />
                      {cuentaSeleccionada.items.length} productos
                    </span>
                    <span className="text-[8px] sm:text-[9px] text-slate-400 font-mono">
                      ${Number(cuentaSeleccionada.subtotal).toFixed(2)}
                    </span>
                  </div>

                  <div className="space-y-1 sm:space-y-1.5">
                    {cuentaSeleccionada.items?.map((it, index: number) => (
                      <div
                        key={`${it.producto_nombre}-${index}`}
                        className="grid grid-cols-[2rem_minmax(0,1fr)_4rem] sm:grid-cols-[2.5rem_minmax(0,1fr)_5rem] items-center text-[9px] sm:text-[10px] gap-1.5 sm:gap-2 pb-0.5 sm:pb-1 border-b border-slate-900 last:border-0"
                      >
                        <span className="w-8 sm:w-10 text-center font-black text-white bg-slate-800 px-0.5 sm:px-1 py-0.5 rounded text-[8px] sm:text-[9px] font-display">
                          {it.cantidad}x
                        </span>
                        <div className="min-w-0">
                          <span className="font-bold text-slate-100 truncate block text-[9px] sm:text-[10px]">
                            {it.producto_nombre}
                          </span>
                          {it.observaciones && (
                            <p className="text-[7px] sm:text-[8px] text-amber-300/90 mt-0 truncate italic">
                              {it.observaciones}
                            </p>
                          )}
                        </div>
                        <div className="text-right min-w-0 font-mono">
                          <div className="font-bold text-emerald-300 text-[9px] sm:text-[10px]">
                            ${(it.cantidad * it.precio_unitario).toFixed(2)}
                          </div>
                          {it.cantidad > 1 && (
                            <div className="text-[7px] sm:text-[8px] text-slate-500">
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
            <div className="space-y-1.5 sm:space-y-2 mb-2 sm:mb-3">
              <div className="flex justify-between items-center flex-wrap gap-1">
                <span className="text-[9px] sm:text-[10px] font-extrabold uppercase tracking-wider text-slate-400 flex items-center gap-0.5 sm:gap-1">
                  <Icon
                    icon="solar:wallet-money-bold"
                    className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-emerald-400"
                  />
                  Métodos de Pago
                </span>
                <div className="flex items-center gap-1">
                  {pagos.length > 1 && (
                    <button
                      type="button"
                      onClick={() => dividirEnPartesIguales()}
                      title="Dividir en partes iguales entre los métodos actuales"
                      className="text-[8px] sm:text-[9px] font-bold text-teal-300 hover:text-white flex items-center gap-0.5 bg-teal-950/40 border border-teal-800/60 px-1.5 sm:px-2 py-0.5 rounded-lg transition cursor-pointer"
                    >
                      <Icon
                        icon="solar:pie-chart-bold"
                        className="w-2.5 h-2.5"
                      />
                      <span>Partes Iguales ({pagos.length})</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={agregarMetodoPago}
                    className="text-[9px] sm:text-[10px] font-bold text-emerald-400 hover:text-emerald-300 flex items-center gap-0.5 bg-emerald-950/40 border border-emerald-800/60 px-1.5 sm:px-2 py-0.5 rounded-lg transition cursor-pointer"
                  >
                    <Icon
                      icon="solar:add-circle-bold"
                      className="w-2.5 h-2.5 sm:w-3 sm:h-3"
                    />
                    <span>Dividir</span>
                  </button>
                </div>
              </div>

              {pagos.map((p, idx) => {
                const cambioFila =
                  p.metodo_pago === PAYMENT_METHODS.CASH
                    ? Math.max(
                        0,
                        Number(p.efectivo_recibido || 0) - Number(p.monto || 0),
                      )
                    : 0;

                return (
                  <div
                    key={idx}
                    className="bg-slate-950/70 border border-slate-800 rounded-lg sm:rounded-xl p-1.5 sm:p-2 space-y-1.5 sm:space-y-2"
                  >
                    <div className="flex gap-1 sm:gap-1.5 items-center">
                      <select
                        value={p.metodo_pago}
                        onChange={(e) =>
                          actualizarPago(idx, "metodo_pago", e.target.value)
                        }
                        className="flex-1 bg-slate-900 border border-slate-800 text-white rounded-lg px-1.5 sm:px-2 py-0.5 sm:py-1 text-[9px] sm:text-[10px] font-bold focus:outline-none focus:ring-1 focus:ring-emerald-500"
                      >
                        {METODOS_PAGO_CONFIG.map((m) => (
                          <option key={m.id} value={m.id}>
                            {m.label}
                          </option>
                        ))}
                      </select>

                      <div className="relative flex-1">
                        <span className="absolute inset-y-0 left-0 pl-1.5 sm:pl-2 flex items-center text-slate-500 text-[9px] sm:text-[10px] font-bold">
                          $
                        </span>
                        <input
                          type="number"
                          step="0.01"
                          value={p.monto}
                          onChange={(e) =>
                            actualizarPago(
                              idx,
                              "monto",
                              parseFloat(e.target.value) || 0,
                            )
                          }
                          placeholder="Monto"
                          className="w-full pl-4 sm:pl-5 pr-1.5 sm:pr-2 py-0.5 sm:py-1 bg-slate-900 border border-slate-800 rounded-lg text-[9px] sm:text-[10px] font-bold text-white focus:outline-none focus:ring-1 focus:ring-emerald-500"
                        />
                      </div>

                      {pagos.length > 1 && (
                        <>
                          <button
                            type="button"
                            onClick={() => ajustarAlRestante(idx)}
                            title="Ajustar monto para cubrir el saldo restante de la cuenta"
                            className="text-[8px] sm:text-[9px] font-bold text-amber-300 hover:text-amber-200 bg-amber-950/40 border border-amber-800/60 px-1.5 py-1 rounded-lg transition whitespace-nowrap cursor-pointer"
                          >
                            Restante
                          </button>
                          <button
                            type="button"
                            onClick={() => eliminarMetodoPago(idx)}
                            className="p-0.5 sm:p-1 text-slate-500 hover:text-rose-400 rounded-lg transition cursor-pointer"
                          >
                            <Icon
                              icon="solar:trash-bin-trash-bold"
                              className="w-2.5 h-2.5 sm:w-3 sm:h-3"
                            />
                          </button>
                        </>
                      )}
                    </div>

                    {/* Campo extra para efectivo: cálculo de cambio */}
                    {p.metodo_pago === PAYMENT_METHODS.CASH && (
                      <div className="flex items-center gap-1 sm:gap-1.5 pt-0.5 sm:pt-1 border-t border-slate-900 text-[9px] sm:text-[10px]">
                        <span className="text-slate-400 font-medium">
                          Efectivo recibido:
                        </span>
                        <div className="relative flex-1">
                          <span className="absolute inset-y-0 left-0 pl-1.5 sm:pl-2 flex items-center text-slate-500 font-bold text-[9px] sm:text-[10px]">
                            $
                          </span>
                          <input
                            type="number"
                            step="0.01"
                            value={p.efectivo_recibido}
                            onChange={(e) =>
                              actualizarPago(
                                idx,
                                "efectivo_recibido",
                                parseFloat(e.target.value) || 0,
                              )
                            }
                            className="w-full pl-3.5 sm:pl-4 pr-1.5 sm:pr-2 py-0.5 bg-slate-900 border border-slate-800 rounded text-[9px] sm:text-[10px] font-bold text-white focus:outline-none focus:ring-1 focus:ring-emerald-500"
                          />
                        </div>
                        <span className="text-emerald-400 font-bold text-[9px] sm:text-[10px]">
                          Cambio: ${cambioFila.toFixed(2)}
                        </span>
                      </div>
                    )}

                    {/* Campo de referencia para tarjeta o transferencia */}
                    {p.metodo_pago !== PAYMENT_METHODS.CASH && (
                      <input
                        type="text"
                        placeholder="Referencia (opcional)"
                        value={p.referencia || ""}
                        onChange={(e) =>
                          actualizarPago(idx, "referencia", e.target.value)
                        }
                        className="w-full px-1.5 sm:px-2 py-0.5 bg-slate-900 border border-slate-800 rounded text-[8px] sm:text-[9px] placeholder-slate-500 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                      />
                    )}
                  </div>
                );
              })}
            </div>

            {/* Resumen de Liquidación */}
            <div className="bg-slate-950/80 border border-slate-800/90 rounded-lg sm:rounded-xl p-1.5 sm:p-2 space-y-0.5 sm:space-y-1 mb-2 sm:mb-3 text-[9px] sm:text-[10px] font-semibold">
              <div className="flex justify-between text-slate-400">
                <span>Total a Cobrar:</span>
                <span className="text-white font-bold">
                  ${totalCuenta.toFixed(2)}
                </span>
              </div>
              <div className="flex justify-between text-slate-400">
                <span>Total Asignado:</span>
                <span
                  className={
                    montoCubiertoExacto
                      ? "text-emerald-400 font-bold"
                      : esExcedente
                        ? "text-rose-400 font-bold"
                        : "text-amber-400 font-bold"
                  }
                >
                  ${totalAbonado.toFixed(2)}
                </span>
              </div>
              {esFaltante && (
                <div className="flex justify-between text-rose-400 font-bold pt-0.5 border-t border-slate-900">
                  <span className="flex items-center gap-1">
                    <Icon
                      icon="solar:danger-triangle-bold"
                      className="w-3 h-3 text-rose-400"
                    />
                    Falta por cubrir:
                  </span>
                  <span>${Math.abs(diferencia).toFixed(2)}</span>
                </div>
              )}
              {esExcedente && (
                <div className="flex justify-between text-rose-400 font-bold pt-0.5 border-t border-slate-900">
                  <span className="flex items-center gap-1">
                    <Icon
                      icon="solar:danger-circle-bold"
                      className="w-3 h-3 text-rose-400"
                    />
                    Excedente en métodos:
                  </span>
                  <span>+${diferencia.toFixed(2)}</span>
                </div>
              )}
              {cambio > 0 && (
                <div className="flex justify-between text-amber-300 font-bold pt-0.5 border-t border-slate-900 text-[9px] sm:text-[10px]">
                  <span>Cambio total en efectivo:</span>
                  <span className="text-[10px] sm:text-[11px] font-black font-display">
                    ${cambio.toFixed(2)}
                  </span>
                </div>
              )}
            </div>

            {esExcedente && (
              <div className="p-1.5 sm:p-2 mb-2 bg-rose-500/10 border border-rose-500/30 rounded-lg text-rose-300 text-[8px] sm:text-[9px] flex items-start gap-1.5">
                <Icon
                  icon="solar:danger-circle-bold"
                  className="w-3.5 h-3.5 text-rose-400 shrink-0 mt-0.5"
                />
                <span>
                  La suma asignada a los métodos (${totalAbonado.toFixed(2)})
                  supera el total de la cuenta (${totalCuenta.toFixed(2)}).
                  Ajuste los montos o use el botón <strong>Restante</strong>{" "}
                  para continuar.
                </span>
              </div>
            )}

            {/* Botón Final de Cobro */}
            <button
              onClick={handleCobrar}
              disabled={procesando || !pagosValidos}
              className="w-full py-1.5 sm:py-2 bg-linear-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 disabled:opacity-40 disabled:pointer-events-none text-white font-extrabold rounded-lg sm:rounded-xl shadow-lg shadow-emerald-600/30 flex items-center justify-center gap-1 sm:gap-1.5 text-[10px] sm:text-[11px] transition-all duration-200 cursor-pointer"
            >
              <Icon
                icon="solar:check-circle-bold"
                className="w-3.5 h-3.5 sm:w-4 sm:h-4"
              />
              <span>
                {procesando
                  ? "Procesando..."
                  : user?.rol === USER_ROLES.WAITER
                    ? "Procesar Cobro"
                    : "Confirmar Pago"}
              </span>
            </button>
          </div>
        </div>
      )}

      {/* Modal de Ticket Final Térmico */}
      {ticketFinal && (
        <TicketTermicoModal
          ticket={ticketFinal}
          onClose={() => setTicketFinal(null)}
        />
      )}

      {/* Modal de Confirmación de Pago */}
      {mostrarConfirmacionPago && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-2 sm:p-4 animate-fade-in">
          <div className="bg-slate-900 border border-slate-800 rounded-2xl sm:rounded-3xl max-w-md w-full p-4 sm:p-6 shadow-2xl text-white">
            <div className="text-center pb-3 sm:pb-4 border-b border-slate-800 mb-3 sm:mb-4">
              <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-xl sm:rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-400 mx-auto flex items-center justify-center mb-1.5 sm:mb-2">
                <Icon
                  icon="solar:wallet-money-bold"
                  className="w-6 h-6 sm:w-8 sm:h-8"
                />
              </div>
              <h3 className="text-lg sm:text-xl font-black font-display text-white">
                Confirmar Pago
              </h3>
              <p className="text-[10px] sm:text-xs text-slate-400 mt-0.5">
                Verifique el monto antes de confirmar
              </p>
            </div>

            <div className="bg-slate-950/80 border border-slate-800 rounded-xl sm:rounded-2xl p-3 sm:p-4 mb-3 sm:mb-4 text-center">
              <div className="flex items-center justify-center gap-2 mb-2">
                <span className="text-sm sm:text-base text-slate-400 font-medium">
                  Mesa #
                </span>
                <span className="text-xl sm:text-2xl font-black text-white font-display">
                  {mostrarConfirmacionPago.mesa_numero}
                </span>
              </div>
              <div className="flex items-center justify-center gap-1">
                <span className="text-slate-400 font-medium">
                  Total a pagar:
                </span>
                <span className="text-2xl sm:text-3xl font-black text-emerald-400 font-display">
                  ${Number(mostrarConfirmacionPago.total).toFixed(2)}
                </span>
              </div>
            </div>

            {/* Platillos a cobrar */}
            {(() => {
              const itemsEntregados = (mostrarConfirmacionPago.items || []).filter(
                (it) => it.estado_item === ITEM_STATES.DELIVERED,
              );
              const itemsMostrar = itemsEntregados.length > 0
                ? agruparItemsRepetidos(itemsEntregados)
                : agruparItemsRepetidos(mostrarConfirmacionPago.items || []);
              if (itemsMostrar.length === 0) return null;
              return (
                <div className="bg-slate-950/80 border border-slate-800 rounded-xl sm:rounded-2xl p-3 sm:p-4 mb-3 sm:mb-4 max-h-48 overflow-y-auto">
                  <p className="text-[10px] font-black uppercase text-slate-400 pb-1.5 mb-1.5 border-b border-slate-800">
                    Platillos a cobrar ({itemsMostrar.length})
                  </p>
                  <div className="space-y-1.5">
                    {itemsMostrar.map((it, index) => (
                      <div
                        key={`${it.producto_nombre}-${index}`}
                        className="flex items-center justify-between gap-2 text-xs"
                      >
                        <span className="text-slate-200 truncate">
                          <span className="font-black text-white">{it.cantidad}x</span>{' '}
                          {it.producto_nombre}
                        </span>
                        <span className="font-mono font-bold text-slate-300 shrink-0">
                          ${(it.cantidad * it.precio_unitario).toFixed(2)}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })()}

            <div className="flex gap-2 sm:gap-3">
              <button
                onClick={() => setMostrarConfirmacionPago(null)}
                disabled={procesando}
                className="flex-1 py-2 sm:py-2.5 rounded-lg sm:rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-40 disabled:pointer-events-none text-slate-300 font-bold text-[10px] sm:text-xs transition"
              >
                Cancelar
              </button>

              <button
                onClick={ejecutarConfirmacionPago}
                disabled={procesando}
                className="flex-1 py-2 sm:py-2.5 rounded-lg sm:rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-40 disabled:pointer-events-none text-white font-extrabold text-[10px] sm:text-xs transition shadow-lg shadow-emerald-600/20 flex items-center justify-center gap-1.5"
              >
                <Icon
                  icon="solar:check-circle-bold"
                  className="w-3.5 h-3.5 sm:w-4 sm:h-4"
                />
                <span>{procesando ? "Confirmando..." : "Aceptar"}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      <Footer />
    </div>
  );
}
