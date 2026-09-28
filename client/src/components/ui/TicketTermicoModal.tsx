'use client';

import { useState, useRef } from 'react';
import { Icon } from '@iconify/react';
import { VentaTicket } from '@/services/api';
import { useToastStore } from '@/stores/toastStore';

interface TicketTermicoModalProps {
  ticket: VentaTicket | null;
  onClose: () => void;
  autoPrint?: boolean;
}

export default function TicketTermicoModal({ ticket, onClose }: TicketTermicoModalProps) {
  const [paperWidth, setPaperWidth] = useState<'80mm' | '58mm'>('80mm');
  const [copiado, setCopiado] = useState(false);
  const { addToast } = useToastStore();
  const ticketRef = useRef<HTMLDivElement>(null);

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

  const handlePrint = () => {
    // Si tenemos iframe de impresión o window.print con CSS específico
    const printContent = ticketRef.current;
    if (!printContent) {
      window.print();
      return;
    }

    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    document.body.appendChild(iframe);

    const doc = iframe.contentWindow?.document;
    if (!doc) {
      window.print();
      return;
    }

    const widthCss = paperWidth === '80mm' ? '76mm' : '54mm';
    const pageCss = paperWidth === '80mm' ? '80mm auto' : '58mm auto';

    doc.open();
    doc.write(`
      <!DOCTYPE html>
      <html>
        <head>
          <meta charset="utf-8">
          <title>Ticket ${ticket.folio}</title>
          <style>
            @page {
              margin: 0;
              size: ${pageCss};
            }
            body {
              margin: 0;
              padding: 6px 4px;
              width: ${widthCss};
              max-width: ${widthCss};
              font-family: 'Courier New', Courier, monospace;
              font-size: ${paperWidth === '80mm' ? '12px' : '10px'};
              line-height: 1.25;
              color: #000000;
              background: #ffffff;
              -webkit-print-color-adjust: exact;
              print-color-adjust: exact;
            }
            .text-center { text-align: center; }
            .text-right { text-align: right; }
            .text-left { text-align: left; }
            .font-bold { font-weight: bold; }
            .font-black { font-weight: 900; }
            .text-lg { font-size: ${paperWidth === '80mm' ? '15px' : '13px'}; }
            .text-xl { font-size: ${paperWidth === '80mm' ? '17px' : '14px'}; }
            .text-sm { font-size: ${paperWidth === '80mm' ? '11px' : '9px'}; }
            .text-xs { font-size: ${paperWidth === '80mm' ? '10px' : '8px'}; }
            .divider-solid { border-top: 1.5px solid #000; margin: 4px 0; }
            .divider-dashed { border-top: 1px dashed #000; margin: 4px 0; }
            .divider-double { border-top: 2px double #000; margin: 4px 0; }
            .flex-between { display: flex; justify-content: space-between; }
            .item-row { display: flex; justify-content: space-between; margin-bottom: 2px; }
            .item-name { word-break: break-word; flex: 1; padding-right: 4px; }
            .item-price { white-space: nowrap; }
            .barcode-line { height: 28px; background: repeating-linear-gradient(90deg, #000, #000 2px, transparent 2px, transparent 4px, #000 4px, #000 7px, transparent 7px, transparent 9px); margin: 6px auto; width: 80%; }
          </style>
        </head>
        <body>
          ${printContent.innerHTML}
        </body>
      </html>
    `);
    doc.close();

    iframe.contentWindow?.focus();
    setTimeout(() => {
      iframe.contentWindow?.print();
      setTimeout(() => {
        document.body.removeChild(iframe);
      }, 1000);
    }, 250);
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
    t += center('RESTAURANTE LA PALMA SOLA') + '\n';
    t += center('Sabor Tradicional del Puerto') + '\n';
    t += center('Av. Costera Miguel Aleman') + '\n';
    t += center('Tel: (744) 123-4567') + '\n';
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
      if (p.metodo_pago === 'efectivo' && p.efectivo_recibido > 0) {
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

  return (
    <div className="fixed inset-0 z-70 flex items-center justify-center overflow-y-auto bg-black/85 p-2 backdrop-blur-md animate-fade-in sm:p-4">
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
        <div className="mb-3 flex shrink-0 flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800/80 bg-slate-950/70 p-2 sm:mb-4 sm:rounded-2xl sm:p-2.5">
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-bold text-slate-400 pl-1">Formato de Papel:</span>
            <div className="flex bg-slate-900 border border-slate-700/80 rounded-xl p-0.5">
              <button
                onClick={() => setPaperWidth('80mm')}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition ${
                  paperWidth === '80mm'
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                80 mm (Estándar POS)
              </button>
              <button
                onClick={() => setPaperWidth('58mm')}
                className={`px-3 py-1 rounded-lg text-xs font-bold transition ${
                  paperWidth === '58mm'
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                58 mm (Compacta)
              </button>
            </div>
          </div>

          <button
            onClick={handleCopyPlainText}
            className="px-2.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white text-xs font-bold transition flex items-center gap-1.5 cursor-pointer border border-slate-700/60"
            title="Copiar texto plano para aplicaciones de impresión directa Bluetooth o USB"
          >
            <Icon icon={copiado ? 'solar:check-read-bold' : 'solar:copy-bold'} className="w-4 h-4 text-emerald-400" />
            <span>{copiado ? '¡Copiado!' : 'Copiar Texto ESC/POS'}</span>
          </button>
        </div>

        {/* Vista Previa del Ticket Térmico en Papel */}
        <div className="flex min-h-0 flex-1 items-start justify-center overflow-auto rounded-xl border border-slate-800 bg-slate-950/90 p-3 shadow-inner sm:rounded-2xl sm:p-5">
          <div
            className={`bg-white text-black font-mono shadow-2xl p-4 sm:p-6 transition-all duration-300 rounded-xs border-t-4 border-dashed border-slate-300 ${
              paperWidth === '80mm' ? 'w-[320px] text-xs' : 'w-60 text-[10px]'
            }`}
            style={{
              fontFamily: "'Courier New', Courier, monospace",
              filter: 'drop-shadow(0 10px 15px rgba(0,0,0,0.5))',
            }}
          >
            {/* Contenedor imprimible */}
            <div ref={ticketRef}>
              {/* Encabezado */}
              <div className="text-center space-y-0.5 pb-2">
                <p className="font-black text-sm sm:text-base tracking-wide uppercase">
                  🌴 RESTAURANTE LA PALMA SOLA 🌴
                </p>
                <p className="text-[9px] sm:text-[10px] text-gray-700 font-semibold">
                  Especialidades del Mar y Parrilla
                </p>
                <p className="text-[8px] sm:text-[9px] text-gray-600">
                  Av. Costera Miguel Alemán S/N, Playa Palma Sola
                </p>
                <p className="text-[8px] sm:text-[9px] text-gray-600">
                  Tel: (744) 123-4567 • RFC: RPSA-240101-XXX
                </p>
              </div>

              <div className="border-t-2 border-dashed border-black my-1.5" />

              {/* Metadatos */}
              <div className="space-y-0.5 text-[9px] sm:text-[10px]">
                <div className="flex justify-between font-black text-xs">
                  <span>FOLIO:</span>
                  <span>{ticket.folio}</span>
                </div>
                <div className="flex justify-between font-bold">
                  <span>FECHA:</span>
                  <span>{fechaFormateada}</span>
                </div>
                <div className="flex justify-between">
                  <span>MESA:</span>
                  <span className="font-bold">Mesa #{ticket.mesa_numero}</span>
                </div>
                <div className="flex justify-between">
                  <span>MESERO:</span>
                  <span>{ticket.mesero_nombre || 'Mesero'}</span>
                </div>
                <div className="flex justify-between">
                  <span>CAJERO:</span>
                  <span>{ticket.cajero_nombre || 'Cajero'}</span>
                </div>
                <div className="flex justify-between">
                  <span>ESTADO:</span>
                  <span className="font-black">PAGADA (LIQUIDADA)</span>
                </div>
              </div>

              <div className="border-t-2 border-dashed border-black my-1.5" />

              {/* Detalle de Productos */}
              <div className="space-y-1">
                <div className="flex justify-between font-bold border-b border-black pb-0.5 text-[9px] sm:text-[10px]">
                  <span>CANT DESCRIPCIÓN</span>
                  <span>IMPORTE</span>
                </div>

                {ticket.items.map((item, idx) => (
                  <div key={idx} className="space-y-0.5">
                    <div className="flex justify-between items-start gap-1">
                      <span className="font-bold flex-1">
                        {item.cantidad}x {item.producto_nombre}
                      </span>
                      <span className="font-black text-right whitespace-nowrap">
                        ${Number(item.subtotal || item.cantidad * item.precio_unitario).toFixed(2)}
                      </span>
                    </div>
                    {item.cantidad > 1 && (
                      <div className="text-[8px] sm:text-[9px] text-gray-600 pl-4">
                        (${Number(item.precio_unitario).toFixed(2)} c/u)
                      </div>
                    )}
                    {item.observaciones && (
                      <div className="text-[8px] sm:text-[9px] italic text-gray-700 pl-4">
                        * {item.observaciones}
                      </div>
                    )}
                  </div>
                ))}
              </div>

              <div className="border-t-2 border-dashed border-black my-2" />

              {/* Totales */}
              <div className="space-y-1 text-[10px] sm:text-xs">
                <div className="flex justify-between">
                  <span>SUBTOTAL:</span>
                  <span>${Number(ticket.subtotal).toFixed(2)}</span>
                </div>

                {Number(ticket.descuento) > 0 && (
                  <div className="flex justify-between font-bold text-gray-800">
                    <span>DESCUENTO:</span>
                    <span>-${Number(ticket.descuento).toFixed(2)}</span>
                  </div>
                )}

                <div className="flex justify-between items-center font-black text-sm sm:text-base border-t border-b border-black py-1 my-1">
                  <span>TOTAL A PAGAR:</span>
                  <span>${Number(ticket.total).toFixed(2)}</span>
                </div>
              </div>

              {/* Desglose de Pagos */}
              <div className="mt-2 pt-1 border-t border-dotted border-black text-[9px] sm:text-[10px] space-y-0.5">
                <p className="font-bold">DESGLOSE DE PAGO:</p>
                {ticket.pagos.map((p, idx) => (
                  <div key={idx} className="space-y-0.5">
                    <div className="flex justify-between">
                      <span className="uppercase font-semibold">• {p.metodo_pago}:</span>
                      <span className="font-bold">${Number(p.monto).toFixed(2)}</span>
                    </div>
                    {p.metodo_pago === 'efectivo' && Number(p.efectivo_recibido) > 0 && (
                      <>
                        <div className="flex justify-between pl-3 text-gray-700">
                          <span>Efectivo Recibido:</span>
                          <span>${Number(p.efectivo_recibido).toFixed(2)}</span>
                        </div>
                        <div className="flex justify-between pl-3 font-bold">
                          <span>Cambio Entregado:</span>
                          <span>${Number(p.cambio).toFixed(2)}</span>
                        </div>
                      </>
                    )}
                    {p.referencia && (
                      <div className="text-[8px] pl-3 text-gray-600">
                        Ref: {p.referencia}
                      </div>
                    )}
                  </div>
                ))}
              </div>

              <div className="border-t-2 border-dashed border-black my-2.5" />

              {/* Pie de Página */}
              <div className="text-center space-y-1 pt-1 text-[8px] sm:text-[9px]">
                <p className="font-black text-[9px] sm:text-[10px]">
                  ¡GRACIAS POR SU PREFERENCIA!
                </p>
                <p className="text-gray-600">
                  Propina no incluida en el total
                </p>
                <p className="text-gray-600">
                  Conserve este ticket para cualquier aclaración
                </p>

                {/* Código de barras decorativo para impresora térmica */}
                <div className="pt-2 pb-1 flex flex-col items-center">
                  <div
                    className="h-7 w-3/4"
                    style={{
                      background:
                        'repeating-linear-gradient(90deg, #000, #000 2px, transparent 2px, transparent 4px, #000 4px, #000 7px, transparent 7px, transparent 9px)',
                    }}
                  />
                  <p className="text-[8px] font-mono tracking-widest text-gray-700 mt-0.5">
                    *{ticket.folio}*
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Acciones del Modal */}
        <div className="mt-3 flex shrink-0 gap-2 border-t border-slate-800 pt-3 sm:mt-4 sm:gap-3 sm:pt-4">
          <button
            onClick={onClose}
            className="flex-1 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-bold text-xs sm:text-sm transition cursor-pointer"
          >
            Cerrar
          </button>

          <button
            onClick={handlePrint}
            className="flex-1 py-2.5 rounded-xl bg-linear-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-extrabold text-xs sm:text-sm transition shadow-lg shadow-emerald-600/30 flex items-center justify-center gap-2 cursor-pointer"
          >
            <Icon icon="solar:printer-bold" className="w-5 h-5" />
            <span>Imprimir en Impresora de Calor</span>
          </button>
        </div>
      </div>
    </div>
  );
}
