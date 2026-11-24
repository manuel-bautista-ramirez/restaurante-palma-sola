'use client';

import { useState, useEffect } from 'react';
import Icon from '@/components/ui/Icon';
import { api, isNetworkOrServerError, type Mesa } from '@/services/api';
import { usePagination } from '@/components/providers/PaginationProvider';
import PaginationControls from '@/components/ui/PaginationControls';
import { MESA_STATES } from '@/constants/domain';;
import { confirmDialog } from '@/stores/confirmStore';

const ESTADOS_CON_SERVICIO: Mesa['estado'][] = [
  MESA_STATES.OCCUPIED,
  MESA_STATES.IN_PROGRESS,
  MESA_STATES.SERVED,
  MESA_STATES.WAITING_PAYMENT,
];

// Una mesa "tiene pedido abierto" si el servidor reporta cuenta_abierta
// o su estado es de servicio activo (por si el flag aún no llegó).
const tienePedidoAbierto = (mesa: Mesa): boolean =>
  mesa.cuenta_abierta === true || ESTADOS_CON_SERVICIO.includes(mesa.estado);

const etiquetaEstadoMesa = (mesa: Mesa): string => {
  if (mesa.estado === MESA_STATES.OUT_OF_SERVICE) return 'Fuera de servicio';
  if (mesa.estado === MESA_STATES.RESERVED) return 'Reservada';
  if (tienePedidoAbierto(mesa)) return 'Ocupada en pedido';
  if (mesa.estado === MESA_STATES.PAID) return 'Pagada';
  return mesa.estado === MESA_STATES.AVAILABLE ? 'Disponible' : mesa.estado.replace(/_/g, ' ');
};

const iconoEstadoMesa = (mesa: Mesa): string => {
  if (mesa.estado === MESA_STATES.OUT_OF_SERVICE) return 'solar:shield-cross-bold';
  if (mesa.estado === MESA_STATES.RESERVED) return 'solar:clock-circle-bold';
  if (tienePedidoAbierto(mesa)) return 'solar:receipt-bold';
  return 'solar:check-circle-bold';
};

const claseBadgeEstado = (mesa: Mesa, tamaño: 'sm' | 'md' = 'sm'): string => {
  const base = tamaño === 'sm'
    ? 'inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-bold'
    : 'inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-bold';
  if (mesa.estado === MESA_STATES.OUT_OF_SERVICE) return `${base} bg-rose-950 text-rose-300 border border-rose-700/60`;
  if (mesa.estado === MESA_STATES.RESERVED) return `${base} bg-cyan-950 text-cyan-300 border border-cyan-700/60`;
  if (tienePedidoAbierto(mesa)) return `${base} bg-amber-950 text-amber-300 border border-amber-700/60`;
  return `${base} bg-emerald-950 text-emerald-300 border border-emerald-700/60`;
};

export default function MesasAdminTab() {
  const [mesas, setMesas] = useState<Mesa[]>([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  // Modal Crear / Editar Mesa
  const [modalAbierto, setModalAbierto] = useState(false);
  const [mesaEditando, setMesaEditando] = useState<Mesa | null>(null);
  const [formMesa, setFormMesa] = useState({
    numero: 1,
    zona: '',
  });

  // Modal Reservar Mesa
  const [modalReservaAbierto, setModalReservaAbierto] = useState(false);
  const [mesaReservando, setMesaReservando] = useState<Mesa | null>(null);
  const [formReserva, setFormReserva] = useState({
    cliente: '',
  });

  const pagination = usePagination<Mesa>({
    data: mesas,
    initialPageSize: 12,
    pageSizeOptions: [6, 12, 24, 48],
  });

  const cargarMesas = async () => {
    try {
      setLoading(true);
      const data = await api.getMesas();
      setMesas(Array.isArray(data) ? data : []);
    } catch (err: any) {
      if (!isNetworkOrServerError(err)) {
        setError(err?.message || 'Error al cargar mesas');
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    cargarMesas();
  }, []);

  const abrirModalNuevo = () => {
    setMesaEditando(null);
    const siguienteNumero = mesas.length > 0 ? Math.max(...mesas.map(m => m.numero)) + 1 : 1;
    setFormMesa({
      numero: siguienteNumero,
      zona: '',
    });
    setModalAbierto(true);
    setError('');
  };

  const abrirModalEditar = (mesa: Mesa) => {
    // Validar: solo se puede editar si está disponible
    if (mesa.estado !== MESA_STATES.AVAILABLE) {
      setError('Solo se pueden editar mesas que estén disponibles. La mesa actual está ' + mesa.estado.replace(/_/g, ' '));
      setTimeout(() => setError(''), 3000);
      return;
    }

    setMesaEditando(mesa);
    setFormMesa({
      numero: mesa.numero,
      zona: mesa.zona || '',
    });
    setModalAbierto(true);
    setError('');
  };

  const handleGuardarMesa = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setMessage('');

    if (!formMesa.numero) {
      setError('Por favor complete los campos obligatorios');
      return;
    }

    try {
      if (mesaEditando) {
        await api.updateMesa(mesaEditando.id, {
          numero: formMesa.numero,
          zona: formMesa.zona.trim() || undefined,
        });
        setMessage('Mesa actualizada correctamente.');
      } else {
        await api.createMesa({
          numero: formMesa.numero,
          zona: formMesa.zona.trim() || undefined,
        });
        setMessage('Mesa creada exitosamente.');
      }
      setModalAbierto(false);
      await cargarMesas();
      setTimeout(() => setMessage(''), 3000);
    } catch (err: any) {
      if (!isNetworkOrServerError(err)) {
        setError(err?.message || 'Error al guardar la mesa');
      }
    }
  };

  const handleEliminarMesa = async (mesa: Mesa) => {
    // Validar: solo se puede eliminar si está disponible
    if (mesa.estado !== MESA_STATES.AVAILABLE) {
      setError('Solo se pueden eliminar mesas que estén disponibles. La mesa actual está ' + mesa.estado.replace(/_/g, ' '));
      setTimeout(() => setError(''), 3000);
      return;
    }

    if (!(await confirmDialog(`¿Eliminar la mesa "${mesa.numero}"?`))) return;

    try {
      await api.deleteMesa(mesa.id);
      setMessage('Mesa eliminada correctamente.');
      await cargarMesas();
      setTimeout(() => setMessage(''), 3000);
    } catch (err: any) {
      if (!isNetworkOrServerError(err)) {
        setError(err?.message || 'Error al eliminar la mesa');
      }
    }
  };

  const handleToggleEstado = async (mesa: Mesa) => {
    // Validar: no se puede poner fuera de servicio si está reservada
    if (mesa.estado === MESA_STATES.RESERVED) {
      setError('No se puede poner fuera de servicio una mesa reservada. Primero libere la reserva.');
      setTimeout(() => setError(''), 3000);
      return;
    }

    // Validar: no se puede poner fuera de servicio con pedido/cuenta abierta
    if (mesa.estado !== MESA_STATES.OUT_OF_SERVICE && tienePedidoAbierto(mesa)) {
      setError('La mesa tiene un pedido o cuenta abierta. Cóbrela o cancele el pedido antes de ponerla fuera de servicio.');
      setTimeout(() => setError(''), 3000);
      return;
    }

    const nuevoEstado = mesa.estado === MESA_STATES.AVAILABLE ? MESA_STATES.OUT_OF_SERVICE : MESA_STATES.AVAILABLE;
    try {
      await api.updateEstadoMesa(mesa.id, nuevoEstado);
      setMesas((prev) =>
        prev.map((m) => (m.id === mesa.id ? { ...m, estado: nuevoEstado } : m))
      );
      setMessage(`Mesa ${mesa.numero} ahora está ${nuevoEstado.replace(/_/g, ' ')}`);
      setTimeout(() => setMessage(''), 3000);
    } catch (err: any) {
      if (!isNetworkOrServerError(err)) {
        setError(err?.message || 'Error al cambiar estado');
      }
    }
  };

  const handleReservarMesa = async (mesa: Mesa) => {
    // Validar: no se puede reservar si está fuera de servicio
    if (mesa.estado === MESA_STATES.OUT_OF_SERVICE) {
      setError('No se puede reservar una mesa fuera de servicio. Primero actívela.');
      setTimeout(() => setError(''), 3000);
      return;
    }

    // Validar: no se puede reservar con pedido/cuenta abierta
    if (tienePedidoAbierto(mesa)) {
      setError('La mesa tiene un pedido o cuenta abierta. Cóbrela o cancele el pedido antes de reservarla.');
      setTimeout(() => setError(''), 3000);
      return;
    }

    setMesaReservando(mesa);
    setFormReserva({ cliente: '' });
    setModalReservaAbierto(true);
  };

  const handleGuardarReserva = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mesaReservando) return;

    try {
      const clienteTrimmed = formReserva.cliente.trim();
      await api.updateEstadoMesa(mesaReservando.id, MESA_STATES.RESERVED, clienteTrimmed || undefined);
      setMesas((prev) =>
        prev.map((m) => (m.id === mesaReservando.id ? { ...m, estado: MESA_STATES.RESERVED, cliente_reserva: clienteTrimmed || null } : m))
      );
      setMessage(`Mesa ${mesaReservando.numero} reservada para ${formReserva.cliente || 'cliente'}`);
      setModalReservaAbierto(false);
      setTimeout(() => setMessage(''), 3000);
    } catch (err: any) {
      if (!isNetworkOrServerError(err)) {
        setError(err?.message || 'Error al reservar mesa');
      }
    }
  };

  const handleLiberarMesa = async (mesa: Mesa) => {
    try {
      await api.updateEstadoMesa(mesa.id, MESA_STATES.AVAILABLE);
      setMesas((prev) =>
        prev.map((m) => (m.id === mesa.id ? { ...m, estado: MESA_STATES.AVAILABLE } : m))
      );
      setMessage(`Mesa ${mesa.numero} liberada y disponible`);
      setTimeout(() => setMessage(''), 3000);
    } catch (err: any) {
      if (!isNetworkOrServerError(err)) {
        setError(err?.message || 'Error al liberar mesa');
      }
    }
  };

  const mesasPorEstado = {
    disponible: mesas.filter((m) => m.estado === MESA_STATES.AVAILABLE).length,
    fuera_de_servicio: mesas.filter((m) => m.estado === MESA_STATES.OUT_OF_SERVICE).length,
    reservada: mesas.filter((m) => m.estado === MESA_STATES.RESERVED).length,
  };

  return (
    <div className="flex flex-col h-full space-y-2">
      {/* Notificaciones */}
      {(message || (error && !isNetworkOrServerError(error))) && (
        <div
          className={`rounded border px-2 py-1 text-[9px] font-semibold flex items-center justify-between shadow ${error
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
      <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:justify-between bg-slate-900/60 border border-slate-800 p-1.5 rounded-lg">
        <div className="flex items-center gap-1.5">
          <div className="w-6 h-6 rounded-md bg-purple-500/10 border border-purple-500/30 flex items-center justify-center text-purple-400">
            <Icon icon="solar:server-bold" className="text-sm" />
          </div>
          <div>
            <h2 className="text-[10px] font-black text-white">Administración de Mesas</h2>
            <p className="text-[9px] text-slate-400">
              {mesas.length} mesas · {mesasPorEstado.disponible} disponibles · {mesasPorEstado.fuera_de_servicio} fuera de servicio
            </p>
          </div>
        </div>

        <button
          onClick={abrirModalNuevo}
          className="flex items-center gap-0.5 rounded-md bg-purple-600 hover:bg-purple-500 px-1.5 py-0.5 text-[9px] font-black text-white shadow-lg shadow-purple-950/40 transition cursor-pointer"
        >
          <Icon icon="solar:add-circle-bold" className="text-[9px]" />
          <span>Nueva Mesa</span>
        </button>
      </div>

      {/* Cards para móvil y tablet */}
      <div className="lg:hidden flex-1 overflow-auto pr-1">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          {pagination.paginatedData.map((mesa) => (
            <div
              key={mesa.id}
              className={`rounded-xl border bg-slate-900/80 p-3 transition shadow-md ${mesa.estado === MESA_STATES.OUT_OF_SERVICE
                  ? 'border-rose-900/40 bg-rose-950/30'
                  : mesa.estado === MESA_STATES.RESERVED
                    ? 'border-cyan-900/40 bg-cyan-950/30'
                    : tienePedidoAbierto(mesa)
                      ? 'border-amber-900/40 bg-amber-950/30'
                      : 'border-slate-800'
                }`}
            >
              <div className="flex items-start justify-between gap-2 mb-2">
                <div className="flex items-center gap-2">
                  <div className="w-10 h-10 rounded-lg bg-slate-950 border border-slate-700 flex items-center justify-center">
                    <span className="text-lg font-black text-white">{mesa.numero}</span>
                  </div>
                </div>
                <span className={claseBadgeEstado(mesa)}>
                  <Icon icon={iconoEstadoMesa(mesa)} className="text-[9px]" />
                  {etiquetaEstadoMesa(mesa)}
                </span>
              </div>

              {mesa.zona && (
                <div className="mb-2">
                  <p className="text-[9px] text-slate-500 flex items-center gap-1">
                    <Icon icon="solar:map-bold" className="text-[8px]" />
                    Zona
                  </p>
                  <p className="text-xs font-semibold text-slate-300">{mesa.zona}</p>
                </div>
              )}

              {mesa.estado === MESA_STATES.RESERVED && mesa.cliente_reserva && (
                <div className="mb-2">
                  <p className="text-[9px] text-cyan-500 flex items-center gap-1">
                    <Icon icon="solar:user-bold" className="text-[8px]" />
                    Reserva a nombre de
                  </p>
                  <p className="text-xs font-semibold text-cyan-300">{mesa.cliente_reserva}</p>
                </div>
              )}

              <div className="flex gap-1 pt-2 border-t border-slate-800">
                {mesa.estado === MESA_STATES.RESERVED ? (
                  <button
                    onClick={() => handleLiberarMesa(mesa)}
                    className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg bg-cyan-600 hover:bg-cyan-500 px-2 py-1 text-[10px] font-bold text-white transition cursor-pointer"
                  >
                    <Icon icon="solar:check-circle-bold" className="text-xs" />
                    <span>Liberar</span>
                  </button>
                ) : (
                  <button
                    onClick={() => handleReservarMesa(mesa)}
                    disabled={mesa.estado === MESA_STATES.OUT_OF_SERVICE || tienePedidoAbierto(mesa)}
                    className={`flex-1 inline-flex items-center justify-center gap-1 rounded-lg px-2 py-1 text-[10px] font-bold transition cursor-pointer border ${
                      mesa.estado === MESA_STATES.OUT_OF_SERVICE || tienePedidoAbierto(mesa)
                        ? 'bg-slate-800 text-slate-500 border-slate-700 cursor-not-allowed'
                        : 'bg-cyan-950/30 hover:bg-cyan-900/50 border border-cyan-500/40 text-cyan-300'
                    }`}
                  >
                    <Icon icon="solar:clock-circle-bold" className="text-xs" />
                    <span>Reservar</span>
                  </button>
                )}
                <button
                  onClick={() => handleToggleEstado(mesa)}
                  disabled={mesa.estado === MESA_STATES.RESERVED || (mesa.estado !== MESA_STATES.OUT_OF_SERVICE && tienePedidoAbierto(mesa))}
                  className={`flex-1 inline-flex items-center justify-center gap-1 rounded-lg px-2 py-1 text-[10px] font-bold transition cursor-pointer border ${
                    mesa.estado === MESA_STATES.OUT_OF_SERVICE
                      ? 'bg-emerald-600 hover:bg-emerald-500 text-white border-emerald-500'
                      : mesa.estado === MESA_STATES.RESERVED || tienePedidoAbierto(mesa)
                        ? 'bg-slate-800 text-slate-500 border-slate-700 cursor-not-allowed'
                        : 'bg-rose-950/30 hover:bg-rose-900/50 border border-rose-900/60 text-rose-300'
                  }`}
                >
                  <Icon icon={mesa.estado === MESA_STATES.OUT_OF_SERVICE ? 'solar:check-circle-bold' : 'solar:shield-cross-bold'} className="text-xs" />
                  <span>{mesa.estado === MESA_STATES.OUT_OF_SERVICE ? 'Activar' : 'Fuera Serv.'}</span>
                </button>
                <button
                  onClick={() => abrirModalEditar(mesa)}
                  disabled={mesa.estado !== MESA_STATES.AVAILABLE}
                  className={`flex-1 inline-flex items-center justify-center gap-1 rounded-lg px-2 py-1 text-[10px] font-bold transition cursor-pointer border ${
                    mesa.estado === MESA_STATES.AVAILABLE
                      ? 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-700'
                      : 'bg-slate-800 text-slate-500 border-slate-700 cursor-not-allowed'
                  }`}
                >
                  <Icon icon="solar:pen-bold" className="text-xs" />
                  <span>Editar</span>
                </button>
                <button
                  onClick={() => handleEliminarMesa(mesa)}
                  disabled={mesa.estado !== MESA_STATES.AVAILABLE}
                  className={`inline-flex items-center justify-center rounded-lg border p-1.5 text-xs transition cursor-pointer ${
                    mesa.estado === MESA_STATES.AVAILABLE
                      ? 'bg-rose-950/30 hover:bg-rose-900/50 border-rose-900/60 text-rose-400'
                      : 'bg-slate-800 border-slate-700 text-slate-500 cursor-not-allowed'
                  }`}
                >
                  <Icon icon="solar:trash-bin-trash-bold" className="text-xs" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Tabla para desktop */}
      <div className="hidden lg:block flex-1 overflow-auto pr-1">
        <table className="w-full text-xs">
          <thead className="sticky top-0 z-10 bg-slate-950 text-[9px] uppercase font-bold text-slate-400">
            <tr>
              <th className="px-4 py-3 text-center">
                <div className="flex items-center justify-center gap-1.5">
                  <Icon icon="solar:server-bold" className="text-[10px]" />
                  <span>Mesa</span>
                </div>
              </th>
              <th className="px-4 py-3 text-center">
                <div className="flex items-center justify-center gap-1.5">
                  <Icon icon="solar:map-bold" className="text-[10px]" />
                  <span>Planta / Zona</span>
                </div>
              </th>
              <th className="px-4 py-3 text-center">
                <div className="flex items-center justify-center gap-1.5">
                  <Icon icon="solar:check-circle-bold" className="text-[10px]" />
                  <span>Estado</span>
                </div>
              </th>
              <th className="px-4 py-3 text-center">
                <div className="flex items-center justify-center gap-1.5">
                  <Icon icon="solar:settings-bold" className="text-[10px]" />
                  <span>Acciones</span>
                </div>
              </th>
            </tr>
          </thead>
          <tbody>
            {pagination.paginatedData.map((mesa) => (
              <tr key={mesa.id} className="border-t border-slate-800 hover:bg-slate-800/30 transition">
                <td className="px-4 py-3 text-center">
                  <div className="flex items-center justify-center">
                    <div className="w-12 h-12 rounded-xl bg-slate-950 border border-slate-700 flex items-center justify-center">
                      <span className="text-lg font-black text-white">{mesa.numero}</span>
                    </div>
                  </div>
                </td>
                <td className="px-4 py-3 text-center">
                  <div className="flex items-center justify-center gap-1.5">
                    {mesa.zona ? (
                      <>
                        <Icon icon="solar:map-bold" className="text-[10px] text-slate-500" />
                        <span className="text-slate-300 font-medium">{mesa.zona}</span>
                      </>
                    ) : (
                      <span className="text-slate-600">—</span>
                    )}
                  </div>
                </td>
                <td className="px-4 py-3 text-center">
                  <div className="flex flex-col items-center gap-1.5">
                    <span className={claseBadgeEstado(mesa, 'md')}>
                      <Icon icon={iconoEstadoMesa(mesa)} className="text-[10px]" />
                      {etiquetaEstadoMesa(mesa)}
                    </span>
                    {mesa.estado === MESA_STATES.RESERVED && mesa.cliente_reserva && (
                      <div className="flex items-center gap-1 text-[9px] text-cyan-400">
                        <Icon icon="solar:user-bold" className="text-[9px]" />
                        <span className="font-semibold">{mesa.cliente_reserva}</span>
                      </div>
                    )}
                  </div>
                </td>
                <td className="px-4 py-3 text-center">
                  <div className="inline-flex items-center justify-center gap-1.5">
                    {mesa.estado === MESA_STATES.RESERVED ? (
                      <button
                        onClick={() => handleLiberarMesa(mesa)}
                        className="inline-flex items-center gap-1 rounded-lg bg-cyan-600 hover:bg-cyan-500 px-2.5 py-1.5 text-[10px] font-bold text-white transition cursor-pointer"
                      >
                        <Icon icon="solar:check-circle-bold" className="text-xs" />
                        <span>Liberar</span>
                      </button>
                    ) : (
                      <button
                        onClick={() => handleReservarMesa(mesa)}
                        disabled={mesa.estado === MESA_STATES.OUT_OF_SERVICE || tienePedidoAbierto(mesa)}
                        className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[10px] font-bold transition cursor-pointer border ${
                          mesa.estado === MESA_STATES.OUT_OF_SERVICE || tienePedidoAbierto(mesa)
                            ? 'bg-slate-800 text-slate-500 border-slate-700 cursor-not-allowed'
                            : 'bg-cyan-950/30 hover:bg-cyan-900/50 border border-cyan-500/40 text-cyan-300'
                        }`}
                      >
                        <Icon icon="solar:clock-circle-bold" className="text-xs" />
                        <span>Reservar</span>
                      </button>
                    )}
                    <button
                      onClick={() => handleToggleEstado(mesa)}
                      disabled={mesa.estado === MESA_STATES.RESERVED || (mesa.estado !== MESA_STATES.OUT_OF_SERVICE && tienePedidoAbierto(mesa))}
                      className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[10px] font-bold transition cursor-pointer border ${
                        mesa.estado === MESA_STATES.OUT_OF_SERVICE
                          ? 'bg-emerald-600 hover:bg-emerald-500 text-white border-emerald-500'
                          : mesa.estado === MESA_STATES.RESERVED || tienePedidoAbierto(mesa)
                            ? 'bg-slate-800 text-slate-500 border-slate-700 cursor-not-allowed'
                            : 'bg-rose-950/30 hover:bg-rose-900/50 border border-rose-900/60 text-rose-300'
                      }`}
                    >
                      <Icon icon={mesa.estado === MESA_STATES.OUT_OF_SERVICE ? 'solar:check-circle-bold' : 'solar:shield-cross-bold'} className="text-xs" />
                      <span>{mesa.estado === MESA_STATES.OUT_OF_SERVICE ? 'Activar' : 'Fuera Serv.'}</span>
                    </button>
                    <button
                      onClick={() => abrirModalEditar(mesa)}
                      disabled={mesa.estado !== MESA_STATES.AVAILABLE}
                      className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[10px] font-bold transition cursor-pointer border ${
                        mesa.estado === MESA_STATES.AVAILABLE
                          ? 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-700'
                          : 'bg-slate-800 text-slate-500 border-slate-700 cursor-not-allowed'
                      }`}
                    >
                      <Icon icon="solar:pen-bold" className="text-xs" />
                      <span>Editar</span>
                    </button>
                    <button
                      onClick={() => handleEliminarMesa(mesa)}
                      disabled={mesa.estado !== MESA_STATES.AVAILABLE}
                      className={`inline-flex items-center rounded-lg border p-1.5 text-xs transition cursor-pointer ${
                        mesa.estado === MESA_STATES.AVAILABLE
                          ? 'bg-rose-950/30 hover:bg-rose-900/50 border-rose-900/60 text-rose-400'
                          : 'bg-slate-800 border-slate-700 text-slate-500 cursor-not-allowed'
                      }`}
                    >
                      <Icon icon="solar:trash-bin-trash-bold" className="text-xs" />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <PaginationControls pagination={pagination} itemLabel="mesas" />

      {/* MODAL CREAR / EDITAR MESA */}
      {modalAbierto && (
        <div
          className="fixed inset-0 z-100 flex items-center justify-center bg-black/80 backdrop-blur-sm p-3 sm:p-5 overflow-y-auto"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setModalAbierto(false);
          }}
        >
          <div className="bg-slate-900 border border-slate-700 rounded-3xl max-w-sm w-full p-5 sm:p-6 shadow-2xl text-white">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-purple-500/20 text-purple-400 border border-purple-500/30 flex items-center justify-center">
                  <Icon icon="solar:table-chair-bold" className="text-lg" />
                </div>
                <div>
                  <h4 className="font-extrabold text-sm text-white">
                    {mesaEditando ? `Editar Mesa ${mesaEditando.numero}` : 'Nueva Mesa'}
                  </h4>
                  <p className="text-[10px] text-slate-400">Configuración de la mesa</p>
                </div>
              </div>
              <button
                onClick={() => setModalAbierto(false)}
                className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition"
              >
                <Icon icon="solar:close-circle-bold" className="text-xl" />
              </button>
            </div>

            <form onSubmit={handleGuardarMesa} className="space-y-3">
              <div>
                <label className="text-xs font-bold text-slate-300 mb-1 block">Número de Mesa *</label>
                <input
                  type="number"
                  required
                  min="1"
                  value={formMesa.numero}
                  onChange={(e) => setFormMesa({ ...formMesa, numero: Number(e.target.value) })}
                  placeholder="Ej. 1, 2, 3..."
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-xs text-white outline-none focus:ring-1 focus:ring-purple-500"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-300 mb-1 flex items-center justify-between">
                  <span>Planta / Zona / Ubicación (opcional)</span>
                  <span className="text-[10px] text-purple-400 font-medium">Visible en plano para meseros</span>
                </label>
                <input
                  type="text"
                  value={formMesa.zona}
                  onChange={(e) => setFormMesa({ ...formMesa, zona: e.target.value })}
                  placeholder="Ej. Planta Alta, Terraza, Planta Baja, Playa..."
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-xs text-white outline-none focus:ring-1 focus:ring-purple-500"
                />
                <p className="text-[10px] text-slate-500 mt-1">
                  Describe la planta o zona donde está situada esta mesa para que los meseros y el personal la ubiquen fácilmente.
                </p>
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalAbierto(false)}
                  className="flex-1 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs transition cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-extrabold text-xs transition shadow-md shadow-purple-950 cursor-pointer"
                >
                  {mesaEditando ? 'Guardar' : 'Crear'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL RESERVAR MESA */}
      {modalReservaAbierto && (
        <div
          className="fixed inset-0 z-100 flex items-center justify-center bg-black/80 backdrop-blur-sm p-3 sm:p-5 overflow-y-auto"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setModalReservaAbierto(false);
          }}
        >
          <div className="bg-slate-900 border border-slate-700 rounded-3xl max-w-sm w-full p-5 sm:p-6 shadow-2xl text-white">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-xl bg-cyan-500/20 text-cyan-400 border border-cyan-500/30 flex items-center justify-center">
                  <Icon icon="solar:clock-circle-bold" className="text-lg" />
                </div>
                <div>
                  <h4 className="font-extrabold text-sm text-white">
                    Reservar Mesa #{mesaReservando?.numero}
                  </h4>
                  <p className="text-[10px] text-slate-400">Ingrese el nombre del cliente</p>
                </div>
              </div>
              <button
                onClick={() => setModalReservaAbierto(false)}
                className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800 transition"
              >
                <Icon icon="solar:close-circle-bold" className="text-xl" />
              </button>
            </div>

            <form onSubmit={handleGuardarReserva} className="space-y-3">
              <div>
                <label className="text-xs font-bold text-slate-300 mb-1 block">Nombre del Cliente *</label>
                <input
                  type="text"
                  required
                  value={formReserva.cliente}
                  onChange={(e) => setFormReserva({ ...formReserva, cliente: e.target.value })}
                  placeholder="Ej. Juan Pérez, Familia García..."
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-xs text-white outline-none focus:ring-2 focus:ring-cyan-500"
                />
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalReservaAbierto(false)}
                  className="flex-1 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs transition cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-extrabold text-xs transition shadow-md shadow-cyan-950 cursor-pointer"
                >
                  Reservar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
