import { exec } from 'child_process';
import { promisify } from 'util';
import { writeFile, unlink } from 'fs/promises';
import { tmpdir } from 'os';
import { join } from 'path';
import { randomUUID } from 'crypto';
import { PAYMENT_METHODS, BUSINESS_TIMEZONE, DEFAULT_BUSINESS_NAME, FALLBACK_NAMES, PRINT_MESSAGES } from '@/constants/index';

const execAsync = promisify(exec);

/** Estado por defecto que reporta Windows cuando la impresora no expone PrinterStatus. */
const PRINTER_STATUS_NORMAL = 'Normal';

// ============================================================
// ESC/POS Comandos básicos para impresoras térmicas
// ============================================================
const ESC = '\x1B';
const GS = '\x1D';

const CMD = {
    INIT:            ESC + '@',
    ALIGN_LEFT:      ESC + 'a\x00',
    ALIGN_CENTER:    ESC + 'a\x01',
    BOLD_ON:         ESC + 'E\x01',
    BOLD_OFF:        ESC + 'E\x00',
    DOUBLE_BOTH:     ESC + '!' + '\x30',
    NORMAL_SIZE:     ESC + '!' + '\x00',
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
// Tipos de datos del ticket
// ============================================================
export interface TicketItem {
  cantidad: number;
  producto_nombre: string;
  precio_unitario: number;
  subtotal: number;
  observaciones?: string;
}

export interface TicketPago {
  metodo_pago: string;
  monto: number;
  efectivo_recibido?: number;
  cambio?: number;
  referencia?: string;
}

export interface ConfiguracionRestaurante {
  nombre_comercial: string;
  telefono: string | null;
  direccion: string | null;
  horario_atencion: string;
}

export interface TicketData {
  folio: string;
  mesa_numero: number | string;
  fecha_cierre?: string;
  fecha_apertura?: string;
  mesero_nombre?: string;
  cajero_nombre?: string;
  items: TicketItem[];
  pagos: TicketPago[];
  subtotal: number;
  descuento: number;
  total: number;
  configuracion?: ConfiguracionRestaurante;
}

export interface PrintOptions {
  printerName?: string;
  paperWidth?: 80 | 58;
}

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

// ============================================================
// Generador de texto ESC/POS
// ============================================================
function generarEscPos(ticket: TicketData, colWidth = 48): string {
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

  const fecha = (() => {
    try {
      const d = new Date(ticket.fecha_cierre || ticket.fecha_apertura || '');
      // Forzar zona horaria de Mexico para fecha/hora correctas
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
  })();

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

// ============================================================
// Obtener impresoras disponibles en Windows via PowerShell
// ============================================================
export async function getPrinters(): Promise<{ name: string; isDefault: boolean; status: string }[]> {
  try {
    const { stdout } = await execAsync(
      `powershell -NoProfile -Command "Get-Printer | Select-Object Name, Default, PrinterStatus | ConvertTo-Json"`,
      { timeout: 10000 }
    );

    const raw = JSON.parse(stdout.trim());
    const arr = Array.isArray(raw) ? raw : [raw];

    return arr.map((p: { Name?: string; Default?: boolean; PrinterStatus?: unknown }) => ({
      name: p.Name ?? '',
      isDefault: p.Default === true,
      status: p.PrinterStatus?.toString() ?? PRINTER_STATUS_NORMAL,
    }));
  } catch (e) {
    console.error('[PrintService] Error al obtener impresoras:', e);
    return [];
  }
}

// ============================================================
// Script PowerShell que usa Windows Spooler API via P/Invoke
// Envía datos RAW directo al driver sin necesitar compartir
// la impresora en red ni instalar módulos nativos de Node.js
// ============================================================
function buildPsScript(filePath: string, printerName: string): string {
  // Escapar comillas simples para PS single-quoted strings
  const safeFile = filePath.replace(/'/g, "''");
  const safePrinter = printerName.replace(/'/g, "''");

  // Usamos array de strings para evitar template literals con backticks
  // que conflictan con el heredoc @" "@ de PowerShell
  const lines: string[] = [
    `$filePath    = '${safeFile}'`,
    `$printerName = '${safePrinter}'`,
    `$bytes = [System.IO.File]::ReadAllBytes($filePath)`,
    ``,
    `# Cargar la API del Spooler de Windows via P/Invoke`,
    `Add-Type -TypeDefinition @'`,
    `using System;`,
    `using System.Runtime.InteropServices;`,
    ``,
    `[StructLayout(LayoutKind.Sequential, CharSet=CharSet.Ansi)]`,
    `public struct DOCINFO {`,
    `    [MarshalAs(UnmanagedType.LPStr)] public string pDocName;`,
    `    [MarshalAs(UnmanagedType.LPStr)] public string pOutputFile;`,
    `    [MarshalAs(UnmanagedType.LPStr)] public string pDataType;`,
    `}`,
    ``,
    `public static class WinSpooler {`,
    `    [DllImport("winspool.drv", EntryPoint="OpenPrinterA", CharSet=CharSet.Ansi, SetLastError=true)]`,
    `    public static extern bool OpenPrinter(string name, out IntPtr hPrinter, IntPtr defaults);`,
    ``,
    `    [DllImport("winspool.drv", EntryPoint="ClosePrinter", SetLastError=true)]`,
    `    public static extern bool ClosePrinter(IntPtr hPrinter);`,
    ``,
    `    [DllImport("winspool.drv", EntryPoint="StartDocPrinterA", CharSet=CharSet.Ansi, SetLastError=true)]`,
    `    public static extern int StartDocPrinter(IntPtr hPrinter, int level, ref DOCINFO di);`,
    ``,
    `    [DllImport("winspool.drv", EntryPoint="StartPagePrinter", SetLastError=true)]`,
    `    public static extern bool StartPagePrinter(IntPtr hPrinter);`,
    ``,
    `    [DllImport("winspool.drv", EntryPoint="WritePrinter", SetLastError=true)]`,
    `    public static extern bool WritePrinter(IntPtr hPrinter, IntPtr buf, int count, out int written);`,
    ``,
    `    [DllImport("winspool.drv", EntryPoint="EndPagePrinter", SetLastError=true)]`,
    `    public static extern bool EndPagePrinter(IntPtr hPrinter);`,
    ``,
    `    [DllImport("winspool.drv", EntryPoint="EndDocPrinter", SetLastError=true)]`,
    `    public static extern bool EndDocPrinter(IntPtr hPrinter);`,
    `}`,
    `'@ -Language CSharp`,
    ``,
    `# Abrir handle a la impresora`,
    `$hPrinter = [IntPtr]::Zero`,
    `if (-not [WinSpooler]::OpenPrinter($printerName, [ref]$hPrinter, [IntPtr]::Zero)) {`,
    `    throw "No se pudo abrir la impresora '$printerName'. Verifique que este instalada."`,
    `}`,
    ``,
    `try {`,
    `    # Iniciar trabajo de impresion RAW`,
    `    $di = New-Object DOCINFO`,
    `    $di.pDocName  = 'Ticket'`,
    `    $di.pDataType = 'RAW'`,
    `    [void][WinSpooler]::StartDocPrinter($hPrinter, 1, [ref]$di)`,
    `    [void][WinSpooler]::StartPagePrinter($hPrinter)`,
    ``,
    `    # Copiar bytes al spooler`,
    `    $ptr = [System.Runtime.InteropServices.Marshal]::AllocHGlobal($bytes.Length)`,
    `    [System.Runtime.InteropServices.Marshal]::Copy($bytes, 0, $ptr, $bytes.Length)`,
    `    $written = 0`,
    `    [void][WinSpooler]::WritePrinter($hPrinter, $ptr, $bytes.Length, [ref]$written)`,
    `    [System.Runtime.InteropServices.Marshal]::FreeHGlobal($ptr)`,
    ``,
    `    [void][WinSpooler]::EndPagePrinter($hPrinter)`,
    `    [void][WinSpooler]::EndDocPrinter($hPrinter)`,
    `    Write-Output "OK:$written"`,
    `} finally {`,
    `    [void][WinSpooler]::ClosePrinter($hPrinter)`,
    `}`,
  ];

  return lines.join('\r\n');
}

// ============================================================
// Imprimir ticket directamente usando Windows Spooler API
// ============================================================
export async function imprimirTicket(
  ticket: TicketData,
  opts: PrintOptions = {}
): Promise<{ ok: boolean; message: string }> {

  const colWidth = opts.paperWidth === 58 ? 32 : 48;
  const escData = generarEscPos(ticket, colWidth);

  // Archivos temporales
  const tmpBin = join(tmpdir(), `ticket_${randomUUID()}.bin`);
  const tmpPs = join(tmpdir(), `print_${randomUUID()}.ps1`);

  try {
    // 1. Escribir bytes ESC/POS
    await writeFile(tmpBin, Buffer.from(escData, 'binary'));

    // 2. Resolver impresora
    let printerName = opts.printerName;
    if (!printerName) {
      const printers = await getPrinters();
      const pos = printers.find(p =>
        /pos|thermal|termica|receipt|80mm|58mm|zj|eppos|star|bixolon/i.test(p.name)
      );
      const def = printers.find(p => p.isDefault);
      printerName = pos?.name ?? def?.name;
    }

    if (!printerName) {
      return { ok: false, message: PRINT_MESSAGES.NO_PRINTER_AVAILABLE };
    }

    console.log(`[PrintService] Enviando a impresora: "${printerName}"`);

    // 3. Generar y ejecutar script PowerShell
    const script = buildPsScript(tmpBin, printerName);
    await writeFile(tmpPs, script, 'utf8');

    const { stdout, stderr } = await execAsync(
      `powershell.exe -NoProfile -ExecutionPolicy Bypass -File "${tmpPs}"`,
      { timeout: 20000 }
    );

    const out = stdout.trim();
    const err = stderr.trim();

    if (err) {
      console.error('[PrintService] PowerShell error:', err);
      return { ok: false, message: PRINT_MESSAGES.PRINTER_ERROR(err) };
    }

    if (out.startsWith('OK')) {
      const bytes = out.split(':')[1] ?? '?';
      console.log(`[PrintService] ✅ Impreso: ${bytes} bytes → "${printerName}"`);
      return { ok: true, message: PRINT_MESSAGES.PRINT_OK(ticket.folio, printerName) };
    }

    return { ok: false, message: PRINT_MESSAGES.UNEXPECTED_RESPONSE(out) };

  } catch (error) {
    const message = error instanceof Error ? error.message : PRINT_MESSAGES.UNKNOWN_ERROR;
    console.error('[PrintService] Excepción:', message);
    return { ok: false, message };
  } finally {
    try { await unlink(tmpBin); } catch { /* ok */ }
    try { await unlink(tmpPs); } catch { /* ok */ }
  }
}
