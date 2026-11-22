import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

/** Estado por defecto que reporta Windows cuando la impresora no expone PrinterStatus. */
const PRINTER_STATUS_NORMAL = 'Normal';

export interface PrinterInfo {
  name: string;
  isDefault: boolean;
  status: string;
}

// ============================================================
// Obtener impresoras disponibles en Windows via PowerShell
// ============================================================
export async function getPrinters(): Promise<PrinterInfo[]> {
  try {
    const { stdout } = await execAsync(
      `powershell -NoProfile -Command "Get-Printer | Select-Object Name, Default, PrinterStatus | ConvertTo-Json"`,
      { timeout: 10000 }
    );

    const raw = JSON.parse(stdout.trim()) as unknown;
    const arr = Array.isArray(raw) ? raw : [raw];

    return arr.map((p) => {
      const printer = p as { Name?: string; Default?: boolean; PrinterStatus?: unknown };
      return {
        name: printer.Name ?? '',
        isDefault: printer.Default === true,
        status: printer.PrinterStatus?.toString() ?? PRINTER_STATUS_NORMAL,
      };
    });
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
export function buildPsScript(filePath: string, printerName: string): string {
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

/**
 * Resuelve qué impresora usar: la indicada, o la primera que parezca
 * térmica POS, o la predeterminada de Windows.
 */
export async function resolverImpresora(printerName?: string): Promise<string | undefined> {
  if (printerName) return printerName;
  const printers = await getPrinters();
  const pos = printers.find(p =>
    /pos|thermal|termica|receipt|80mm|58mm|zj|eppos|star|bixolon/i.test(p.name)
  );
  const def = printers.find(p => p.isDefault);
  return pos?.name ?? def?.name;
}
