import { PAYMENT_METHODS, BUSINESS_TIMEZONE, DEFAULT_BUSINESS_NAME, FALLBACK_NAMES } from '@/constants/index';
import type { TicketData } from './ticketTypes';

// ============================================================
// ESC/POS Comandos básicos para impresoras térmicas
// ============================================================
const ESC = '\x1B';
const GS = '\x1D';

const CMD = {
    INIT:            ESC + '@',
    ALIGN_LEFT:      ESC + 'a\x00',
    BOLD_ON:         ESC + 'E\x01',
    BOLD_OFF:        ESC + 'E\x00',
    CUT_PARTIAL:     GS  + 'V\x01',
    FEED_5:          ESC + 'd\x05',
    // Eliminar margen izquierdo (GS L nL nH) → margen = 0
    NO_LEFT_MARGIN:  GS  + 'L\x00\x00',
    // Eliminar margen derecho → area de impresión ocupa todo el ancho
    // (GS W nL nH) → 576 dots = 0x0240 → nL=0x40, nH=0x02
    MAX_PRINT_WIDTH: GS  + 'W\x40\x02',
    // Espaciado entre caracteres a 0 (ESC SP n) → sin espacio extra
    NO_CHAR_SPACING: ESC + ' \x00',
    // Margen derecho a 0 (solo en algunas impresoras: ESC $ nL nH)
    NO_RIGHT_MARGIN: ESC + '\x24\x00\x00',
};

// ============================================================
// Normalizar texto: transliterar acentos a ASCII puro
// Las impresoras POS usan Code Page 437/850, no Latin-1/UTF-8.
// Sin esto, á→a, é→e, ó→o, ñ→n, etc. salen como basura.
// ============================================================
function norm(text: string): string {
  return text
    .replace(/[áàäâã]/g, 'a').replace(/[ÁÀÄÂÃ]/g, 'A')
    .replace(/[éèëê]/g, 'e').replace(/[ÉÈËÊ]/g, 'E')
    .replace(/[íìïî]/g, 'i').replace(/[ÍÌÏÎ]/g, 'I')
    .replace(/[óòöôõ]/g, 'o').replace(/[ÓÒÖÔÕ]/g, 'O')
    .replace(/[úùüû]/g, 'u').replace(/[ÚÙÜÛ]/g, 'U')
    .replace(/ñ/g, 'n').replace(/Ñ/g, 'N')
    .replace(/[¿¡]/g, '')
    .replace(/[^\x20-\x7E\n\r]/g, '?');
}

/** Formatea la fecha del ticket en la zona horaria del negocio. */
function formatFecha(ticket: TicketData): string {
  try {
    const d = new Date(ticket.fecha_cierre || ticket.fecha_apertura || '');
    const fmt = new Intl.DateTimeFormat('es-MX', {
      timeZone: BUSINESS_TIMEZONE,
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    });
    const p = Object.fromEntries(
      fmt.formatToParts(d).map(({ type, value }) => [type, value])
    );
    return `${p.day}/${p.month}/${p.year} ${p.hour}:${p.minute}`;
  } catch {
    return String(ticket.fecha_cierre || ticket.fecha_apertura || '');
  }
}

/**
 * Genera el flujo de bytes ESC/POS del ticket.
 * Función pura: ticket + ancho de columna → string binario.
 */
export function generarEscPos(ticket: TicketData, colWidth = 48): string {
  const divider = '-'.repeat(colWidth);
  const dblDivider = '='.repeat(colWidth);

  const padBetween = (left: string, right: string) => {
    const maxLeft = colWidth - right.length - 1;
    const safeLeft = left.slice(0, maxLeft);
    const space = Math.max(1, colWidth - safeLeft.length - right.length);
    return safeLeft + ' '.repeat(space) + right;
  };

  // Centrado manual: pad con espacios para centrar dentro de colWidth
  // Más confiable que ESC/POS ALIGN_CENTER que depende del driver
  const center = (text: string) => {
    const pad = Math.max(0, Math.floor((colWidth - text.length) / 2));
    return ' '.repeat(pad) + text;
  };

  // Limpiar rol entre paréntesis: "Carlos Mendez (Mesero)" → "Carlos Mendez"
  const stripRole = (name: string) =>
    name.replace(/\s*\([^)]*\)\s*/g, '').trim();

  const fecha = formatFecha(ticket);

  let buf = '';

  // Encabezado (centrado manual para alineación perfecta)
  buf += CMD.INIT;             // Reset impresora
  buf += CMD.NO_LEFT_MARGIN;   // Eliminar margen izquierdo → pegado al borde
  buf += CMD.MAX_PRINT_WIDTH;  // Usar todo el ancho imprimible (576 dots)
  buf += CMD.NO_CHAR_SPACING;  // Sin espaciado extra entre caracteres
  buf += CMD.ALIGN_LEFT;       // Todo alineado a la izquierda, centrado con espacios
  buf += CMD.BOLD_ON;
  buf += center(norm(ticket.configuracion?.nombre_comercial || DEFAULT_BUSINESS_NAME)) + '\n';
  buf += CMD.BOLD_OFF;
  if (ticket.configuracion?.direccion) {
    buf += center(norm(ticket.configuracion.direccion)) + '\n';
  }
  if (ticket.configuracion?.telefono) {
    buf += center(`Tel: ${norm(ticket.configuracion.telefono)}`) + '\n';
  }
  if (ticket.configuracion?.horario_atencion) {
    buf += center(`Horario: ${norm(ticket.configuracion.horario_atencion)}`) + '\n';
  }
  buf += dblDivider + '\n';

  // Metadatos (sin acentos)
  buf += CMD.BOLD_ON;
  buf += padBetween(`TICKET: ${ticket.folio}`, `MESA: #${ticket.mesa_numero}`) + '\n';
  buf += CMD.BOLD_OFF;
  buf += padBetween(`FECHA: ${fecha}`, '') + '\n';
  buf += padBetween(`MESERO: ${norm(stripRole(ticket.mesero_nombre || FALLBACK_NAMES.NOT_AVAILABLE))}`, '') + '\n';
  buf += padBetween(`CAJERO: ${norm(stripRole(ticket.cajero_nombre || FALLBACK_NAMES.CAJERO))}`, '') + '\n';
  buf += divider + '\n';

  // Productos
  buf += CMD.BOLD_ON;
  buf += padBetween('CANT  DESCRIPCION', 'IMPORTE') + '\n';
  buf += CMD.BOLD_OFF;
  buf += divider + '\n';

  for (const item of ticket.items) {
    const sub = `$${Number(item.subtotal || item.cantidad * item.precio_unitario).toFixed(2)}`;
    const desc = norm(`${item.cantidad}x ${item.producto_nombre}`);
    buf += padBetween(desc.slice(0, colWidth - sub.length - 2), sub) + '\n';
    if (item.observaciones) {
      buf += `   * ${norm(item.observaciones)}\n`;
    }
  }

  // Totales
  buf += divider + '\n';
  buf += padBetween('SUBTOTAL:', `$${Number(ticket.subtotal).toFixed(2)}`) + '\n';
  if (Number(ticket.descuento) > 0) {
    buf += padBetween('DESCUENTO:', `-$${Number(ticket.descuento).toFixed(2)}`) + '\n';
  }
  buf += CMD.BOLD_ON;
  buf += padBetween('TOTAL A PAGAR:', `$${Number(ticket.total).toFixed(2)}`) + '\n';
  buf += CMD.BOLD_OFF;
  buf += divider + '\n';

  // Pagos
  buf += 'FORMA(S) DE PAGO:\n';
  for (const p of ticket.pagos) {
    buf += padBetween(`* ${norm(p.metodo_pago).toUpperCase()}:`, `$${Number(p.monto).toFixed(2)}`) + '\n';
    if (p.metodo_pago === PAYMENT_METHODS.CASH && Number(p.efectivo_recibido) > 0) {
      buf += padBetween('  Recibido:', `$${Number(p.efectivo_recibido).toFixed(2)}`) + '\n';
      buf += padBetween('  Cambio:', `$${Number(p.cambio || 0).toFixed(2)}`) + '\n';
    }
    if (p.referencia) buf += `  Ref: ${norm(p.referencia)}\n`;
  }

  // Pie (centrado manual para alineación perfecta)
  buf += dblDivider + '\n';
  buf += CMD.BOLD_ON;
  buf += center('** GRACIAS POR SU PREFERENCIA **') + '\n';
  buf += CMD.BOLD_OFF;
  buf += center('Propina no incluida en el total') + '\n';
  buf += center('Conserve este ticket para aclaraciones') + '\n';
  buf += center(`*${ticket.folio}*`) + '\n';
  buf += divider + '\n';
  buf += CMD.FEED_5;
  buf += CMD.CUT_PARTIAL;

  return buf;
}
