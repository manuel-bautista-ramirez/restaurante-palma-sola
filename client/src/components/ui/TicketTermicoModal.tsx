'use client';

import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import Icon from '@/components/ui/Icon';
import { VentaTicket, api } from '@/services/api';
import { useToastStore } from '@/stores/toastStore';
import { PAYMENT_METHODS } from '@/constants/domain';

interface ConfiguracionRestaurante {
  nombre_comercial: string;
  telefono: string | null;
  direccion: string | null;
  horario_atencion: string;
}

// -------------------------------------------------------
// Transliteracion de acentos — identica al servidor
// para que la preview muestre exactamente lo que imprime
// -------------------------------------------------------
function norm(text: string): string {
  return text
    .replace(/[áàäâã]/g, 'a').replace(/[ÁÀÄÂÃ]/g, 'A')
    .replace(/[éèëê]/g,  'e').replace(/[ÉÈËÊ]/g,  'E')
    .replace(/[íìïî]/g,  'i').replace(/[ÍÌÏÎ]/g,  'I')
    .replace(/[óòöôõ]/g, 'o').replace(/[ÓÒÖÔÕ]/g, 'O')
    .replace(/[úùüû]/g,  'u').replace(/[ÚÙÜÛ]/g,  'U')
    .replace(/ñ/g, 'n').replace(/Ñ/g, 'N')
    .replace(/[¿¡]/g, '')
    // eslint-disable-next-line no-control-regex
    .replace(/[^\x20-\x7E\n\r]/g, '?');
}

// -------------------------------------------------------
// Preview idéntica al ticket físico (texto plano)
// -------------------------------------------------------
function TicketPreviewText({
  ticket,
  paperWidth,
  configuracion,
}: {
  ticket: VentaTicket;
  paperWidth: '80mm' | '58mm';
  configuracion: ConfiguracionRestaurante | null;
}) {
  const colW = paperWidth === '80mm' ? 42 : 32;
  const div  = '-'.repeat(colW);
  const dbl  = '='.repeat(colW);

  const pad = (l: string, r: string) => {
    const maxL = colW - r.length - 1;
    const sl   = l.slice(0, maxL);
    const sp   = Math.max(1, colW - sl.length - r.length);
    return sl + ' '.repeat(sp) + r;
  };

  const fecha = (() => {
    try {
      const d  = new Date(ticket.fecha_cierre || ticket.fecha_apertura || '');
      const dd = String(d.getDate()).padStart(2, '0');
      const mm = String(d.getMonth() + 1).padStart(2, '0');
      const yy = String(d.getFullYear()).slice(2);
      const hh = String(d.getHours()).padStart(2, '0');
      const mi = String(d.getMinutes()).padStart(2, '0');
      return `${dd}/${mm}/${yy} ${hh}:${mi}`;
    } catch { return ''; }
  })();

  const lines: { text: string; bold?: boolean; center?: boolean }[] = [];
  const L  = (text: string, bold = false, center = false) => lines.push({ text, bold, center });
  const Lc = (text: string, bold = false) => L(text, bold, true);

  Lc(norm(configuracion?.nombre_comercial || 'RESTAURANTE LA PALMA SOLA'), true);
  if (configuracion?.direccion) {
    Lc(norm(configuracion.direccion));
  }
  if (configuracion?.telefono) {
    Lc(`Tel: ${norm(configuracion.telefono)}`);
  }
  if (configuracion?.horario_atencion) {
    Lc(`Horario: ${norm(configuracion.horario_atencion)}`);
  }
  L(dbl);
  L(pad(`TICKET: ${ticket.folio}`, `MESA: #${ticket.mesa_numero}`), true);
  L(pad(`FECHA: ${fecha}`, ''));
  L(pad(`MESERO: ${norm(ticket.mesero_nombre || 'N/A')}`, ''));
  L(pad(`CAJERO: ${norm(ticket.cajero_nombre || 'Cajero')}`, ''));
  L(div);
  L(pad('CANT  DESCRIPCION', 'IMPORTE'), true);
  L(div);

  for (const item of ticket.items) {
    const sub  = `$${Number(item.subtotal || item.cantidad * item.precio_unitario).toFixed(2)}`;
    const desc = norm(`${item.cantidad}x ${item.producto_nombre}`);
    L(pad(desc.slice(0, colW - sub.length - 2), sub));
    if (item.cantidad > 1) L(`   ($${Number(item.precio_unitario).toFixed(2)} c/u)`);
    if (item.observaciones) L(`   * ${norm(item.observaciones)}`);
  }

  L(div);
  L(pad('SUBTOTAL:', `$${Number(ticket.subtotal).toFixed(2)}`));
  if (Number(ticket.descuento) > 0)
    L(pad('DESCUENTO:', `-$${Number(ticket.descuento).toFixed(2)}`));
  L(pad('TOTAL A PAGAR:', `$${Number(ticket.total).toFixed(2)}`), true);
  L(div);
  L('FORMA(S) DE PAGO:');
  for (const p of ticket.pagos) {
    L(pad(`* ${norm(p.metodo_pago).toUpperCase()}:`, `$${Number(p.monto).toFixed(2)}`));
    if (p.metodo_pago === PAYMENT_METHODS.CASH && Number(p.efectivo_recibido) > 0) {
      L(pad('  Recibido:', `$${Number(p.efectivo_recibido).toFixed(2)}`));
      L(pad('  Cambio:',   `$${Number(p.cambio || 0).toFixed(2)}`));
    }
    if (p.referencia) L(`  Ref: ${norm(p.referencia)}`);
  }
  L(dbl);
  Lc('** GRACIAS POR SU PREFERENCIA **', true);
  Lc('Propina no incluida en el total');
  Lc('Conserve este ticket para aclaraciones');
  Lc(`*${ticket.folio}*`);

  const fontSize = paperWidth === '80mm' ? '11px' : '9.5px';
  const width    = paperWidth === '80mm' ? '300px' : '220px';

  return (
    <div
      style={{
        background: '#fff',
        color: '#000',
        fontFamily: "'Courier New', Courier, monospace",
        fontSize,
        lineHeight: 1.4,
        width,
        padding: '12px 8px',
        boxShadow: '0 10px 40px rgba(0,0,0,0.6)',
        borderTop: '6px dashed #ccc',
      }}
    >
      {lines.map((l, i) => (
        <div
          key={i}
          style={{
            fontWeight: l.bold ? 'bold' : 'normal',
            textAlign:  l.center ? 'center' : 'left',
            whiteSpace: 'pre',
            lineHeight: 1.35,
          }}
        >
          {l.text || '\u00A0'}
        </div>
      ))}
      <div style={{ height: 24 }} />
    </div>
  );
}

interface TicketTermicoModalProps {
  ticket: VentaTicket | null;
  onClose: () => void;
  autoPrint?: boolean;
}

interface Printer {
  name: string;
  isDefault: boolean;
  status: string;
}

export default function TicketTermicoModal({ ticket, onClose }: TicketTermicoModalProps) {
  const [paperWidth, setPaperWidth] = useState<'80mm' | '58mm'>('80mm');
  const [copiado, setCopiado] = useState(false);
  const { addToast } = useToastStore();

  // Estado para impresión directa
  const [printers, setPrinters] = useState<Printer[]>([]);
  const [selectedPrinter, setSelectedPrinter] = useState<string>('');
  const [loadingPrinters, setLoadingPrinters] = useState(false);
  const [printing, setPrinting] = useState(false);

  // Estado para configuración del restaurante
  const [configuracion, setConfiguracion] = useState<ConfiguracionRestaurante | null>(null);
  const [loadingConfig, setLoadingConfig] = useState(false);

  // Cargar configuración e impresoras al abrir el modal
  useEffect(() => {
    if (!ticket) return;

    // Cargar configuración del restaurante
    setLoadingConfig(true);
    api.getConfiguracion()
      .then((config) => {
        setConfiguracion(config);
      })
      .catch(() => {
        // Si falla, usar valores por defecto
        setConfiguracion(null);
      })
      .finally(() => setLoadingConfig(false));

    // Cargar impresoras
    setLoadingPrinters(true);
    api.getPrinters()
      .then((list) => {
        setPrinters(list);
        // Preseleccionar la impresora POS/térmica o la predeterminada
        const pos = list.find(p =>
          /pos|thermal|termica|receipt|80mm|58mm|zj|eppos|star|bixolon/i.test(p.name)
        );
        const def = list.find(p => p.isDefault);
        setSelectedPrinter(pos?.name ?? def?.name ?? list[0]?.name ?? '');
      })
      .catch(() => {
        // Si falla (ej. no hay servidor), simplemente no mostramos selector
        setPrinters([]);
      })
      .finally(() => setLoadingPrinters(false));
  }, [ticket]);

  if (!ticket) return null;

  const fechaFormateada = (() => {
    try {
      const d = new Date(ticket.fecha_cierre || ticket.fecha_apertura);
      return d.toLocaleString('es-MX', {
        dateStyle: 'medium',
        timeStyle: 'medium',
      });
    } catch {
      return String(ticket.fecha_cierre || ticket.fecha_apertura);
    }
  })();

  const handlePrint = async () => {
    if (printing) return;
    setPrinting(true);

    try {
      const result = await api.printTicket(ticket, {
        printerName: selectedPrinter || undefined,
        paperWidth:  paperWidth === '58mm' ? 58 : 80,
      });

      if (result.ok) {
        addToast({
          title: '✅ Ticket Impreso',
          description: result.message,
          type: 'success',
          duration: 4000,
        });
        // Cerramos el modal automáticamente tras imprimir
        setTimeout(() => onClose(), 800);
      } else {
        addToast({
          title: 'Error al imprimir',
          description: result.message,
          type: 'warning',
          duration: 6000,
        });
      }
    } catch (error: any) {
      addToast({
        title: 'Error de impresión',
        description: error?.message ?? 'No se pudo conectar con la impresora.',
        type: 'warning',
        duration: 6000,
      });
    } finally {
      setPrinting(false);
    }
  };


  const handleCopyPlainText = () => {
    const colWidth = paperWidth === '80mm' ? 42 : 32;
    const divider = '-'.repeat(colWidth);
    const doubleDivider = '='.repeat(colWidth);

    const padBetween = (left: string, right: string) => {
      const space = Math.max(1, colWidth - left.length - right.length);
      return left + ' '.repeat(space) + right;
    };

    const center = (text: string) => {
      const pad = Math.max(0, Math.floor((colWidth - text.length) / 2));
      return ' '.repeat(pad) + text;
    };

    let t = '';
    t += center(norm(configuracion?.nombre_comercial || 'RESTAURANTE LA PALMA SOLA')) + '\n';
    if (configuracion?.direccion) {
      t += center(norm(configuracion.direccion)) + '\n';
    }
    if (configuracion?.telefono) {
      t += center(`Tel: ${norm(configuracion.telefono)}`) + '\n';
    }
    if (configuracion?.horario_atencion) {
      t += center(`Horario: ${norm(configuracion.horario_atencion)}`) + '\n';
    }
    t += doubleDivider + '\n';
    t += center(`TICKET DE VENTA: ${ticket.folio}`) + '\n';
    t += padBetween(`Mesa: #${ticket.mesa_numero}`, `Fecha: ${fechaFormateada.split(' ')[0]}`) + '\n';
    t += padBetween(`Mesero: ${ticket.mesero_nombre || 'N/A'}`, `Hora: ${fechaFormateada.split(' ')[1] || ''}`) + '\n';
    t += padBetween(`Cajero: ${ticket.cajero_nombre || 'Cajero'}`, `Estado: PAGADA`) + '\n';
    t += divider + '\n';
    t += padBetween('CANT DESCRIPCION', 'IMPORTE') + '\n';
    t += divider + '\n';

    ticket.items.forEach((item) => {
      const cantDesc = `${item.cantidad}x ${item.producto_nombre}`;
      const sub = `$${Number(item.subtotal || item.cantidad * item.precio_unitario).toFixed(2)}`;
      t += padBetween(cantDesc.slice(0, colWidth - 10), sub) + '\n';
      if (item.cantidad > 1) {
        t += `   ($${Number(item.precio_unitario).toFixed(2)} c/u)\n`;
      }
    });

    t += divider + '\n';
    t += padBetween('SUBTOTAL:', `$${Number(ticket.subtotal).toFixed(2)}`) + '\n';
    if (ticket.descuento > 0) {
      t += padBetween('DESCUENTO:', `-$${Number(ticket.descuento).toFixed(2)}`) + '\n';
    }
    t += padBetween('TOTAL A PAGAR:', `$${Number(ticket.total).toFixed(2)}`) + '\n';
    t += divider + '\n';

    t += 'FORMA(S) DE PAGO:\n';
    ticket.pagos.forEach((p) => {
      t += padBetween(`* ${p.metodo_pago.toUpperCase()}:`, `$${Number(p.monto).toFixed(2)}`) + '\n';
      if (p.metodo_pago === PAYMENT_METHODS.CASH && p.efectivo_recibido > 0) {
        t += padBetween('  Recibido:', `$${Number(p.efectivo_recibido).toFixed(2)}`) + '\n';
        t += padBetween('  Cambio:', `$${Number(p.cambio).toFixed(2)}`) + '\n';
      }
      if (p.referencia) {
        t += `  Ref: ${p.referencia}\n`;
      }
    });

    t += doubleDivider + '\n';
    t += center('¡GRACIAS POR SU PREFERENCIA!') + '\n';
    t += center('Propina no incluida') + '\n';
    t += center('Conserve este comprobante') + '\n\n\n';

    navigator.clipboard.writeText(t).then(() => {
      setCopiado(true);
      addToast({
        title: 'Ticket Copiado',
        description: 'Texto plano ESC/POS copiado al portapapeles.',
        type: 'success',
        duration: 3000,
      });
      setTimeout(() => setCopiado(false), 2500);
    });
  };

  return createPortal(
    <div className="fixed inset-0 z-200 flex items-center justify-center overflow-y-auto bg-black/85 p-2 backdrop-blur-md animate-fade-in sm:p-4">
      <div className="my-auto flex max-h-[calc(100dvh-1rem)] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-slate-800 bg-slate-900 p-3 text-white shadow-2xl sm:max-h-[calc(100dvh-2rem)] sm:rounded-3xl sm:p-5">
        {/* Header Modal */}
        <div className="mb-3 flex shrink-0 items-center justify-between border-b border-slate-800 pb-3 sm:mb-4 sm:pb-4">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 flex items-center justify-center">
              <Icon icon="solar:printer-bold" className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base sm:text-lg font-black font-display text-white">
                Impresión de Ticket Térmico
              </h3>
              <p className="text-[11px] text-slate-400">
                Folio: <span className="text-emerald-400 font-bold">{ticket.folio}</span> • Mesa #{ticket.mesa_numero}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-xl transition cursor-pointer"
            title="Cerrar"
          >
            <Icon icon="solar:close-circle-bold" className="w-6 h-6" />
          </button>
        </div>

        {/* Controles de Configuración de Impresora */}
        <div className="mb-3 flex shrink-0 flex-col gap-2 rounded-xl border border-slate-800/80 bg-slate-950/70 p-2 sm:mb-4 sm:rounded-2xl sm:p-2.5">
          {/* Fila 1: Papel + Copiar */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-bold text-slate-400 pl-1">Papel:</span>
              <div className="flex bg-slate-900 border border-slate-700/80 rounded-xl p-0.5">
                <button
                  onClick={() => setPaperWidth('80mm')}
                  className={`px-3 py-1 rounded-lg text-xs font-bold transition ${
                    paperWidth === '80mm'
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  80 mm (POS)
                </button>
                <button
                  onClick={() => setPaperWidth('58mm')}
                  className={`px-3 py-1 rounded-lg text-xs font-bold transition ${
                    paperWidth === '58mm'
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  58 mm
                </button>
              </div>
            </div>

            <button
              onClick={handleCopyPlainText}
              className="px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white text-xs font-bold transition flex items-center gap-1.5 cursor-pointer border border-slate-700/60"
              title="Copiar texto plano ESC/POS"
            >
              <Icon icon={copiado ? 'solar:check-read-bold' : 'solar:copy-bold'} className="w-4 h-4 text-emerald-400" />
              <span>{copiado ? '¡Copiado!' : 'Copiar ESC/POS'}</span>
            </button>
          </div>

          {/* Fila 2: Selector de impresora */}
          <div className="flex items-center gap-2">
            <Icon icon="solar:printer-bold" className="w-4 h-4 text-slate-400 shrink-0" />
            <span className="text-xs font-bold text-slate-400 whitespace-nowrap">Impresora:</span>
            {loadingPrinters ? (
              <div className="flex items-center gap-1.5 text-slate-500 text-xs">
                <Icon icon="svg-spinners:ring-resize" className="w-3.5 h-3.5" />
                <span>Detectando...</span>
              </div>
            ) : printers.length > 0 ? (
              <select
                value={selectedPrinter}
                onChange={(e) => setSelectedPrinter(e.target.value)}
                className="flex-1 min-w-0 bg-slate-800 border text-slate-200 text-xs rounded-lg px-2 py-1.5 cursor-pointer focus:outline-none focus:border-emerald-500 transition"
              >
                <option value="">— Auto detectar —</option>
                {printers.map((p) => (
                  <option key={p.name} value={p.name}>
                    {p.isDefault ? '★ ' : ''}{p.name}
                  </option>
                ))}
              </select>
            ) : (
              <span className="text-xs text-amber-400 italic">No se detectaron impresoras (se usará la predeterminada)</span>
            )}
          </div>
        </div>

        {/* Vista Previa del Ticket — igual al impreso físicamente */}
        <div className="flex min-h-0 flex-1 items-start justify-center overflow-auto rounded-xl border border-slate-800 bg-slate-950/90 p-3 shadow-inner sm:rounded-2xl sm:p-5">
          <TicketPreviewText ticket={ticket} paperWidth={paperWidth} configuracion={configuracion} />
        </div>

        {/* Acciones del Modal */}
        <div className="mt-3 flex shrink-0 gap-2 border-t border-slate-800 pt-3 sm:mt-4 sm:gap-3 sm:pt-4">
          <button
            onClick={onClose}
            disabled={printing}
            className="flex-1 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-slate-300 font-bold text-xs sm:text-sm transition cursor-pointer"
          >
            Cerrar
          </button>

          <button
            onClick={handlePrint}
            disabled={printing || loadingPrinters}
            className="flex-1 py-2.5 rounded-xl bg-linear-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 disabled:opacity-60 disabled:cursor-not-allowed text-white font-extrabold text-xs sm:text-sm transition shadow-lg shadow-emerald-600/30 flex items-center justify-center gap-2"
          >
            {printing ? (
              <>
                <Icon icon="svg-spinners:ring-resize" className="w-5 h-5" />
                <span>Imprimiendo...</span>
              </>
            ) : (
              <>
                <Icon icon="solar:printer-bold" className="w-5 h-5" />
                <span>Imprimir Directo 🖨️</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
