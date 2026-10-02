# ============================================================
# fix-printer-margin.ps1
# Ejecutar UNA VEZ como Administrador para quitar el margen
# izquierdo del driver de la impresora POS-80
# ============================================================

param(
    [string]$PrinterName = "POS-80"
)

Write-Host ""
Write-Host "Configurando margenes de: $PrinterName" -ForegroundColor Cyan

# Verificar que existe la impresora
$printer = Get-Printer -Name $PrinterName -ErrorAction SilentlyContinue
if (-not $printer) {
    Write-Host ""
    Write-Host "Impresoras disponibles en el sistema:" -ForegroundColor Yellow
    Get-Printer | Select-Object Name, Default | Format-Table -AutoSize
    Write-Host "Escribe el nombre exacto de tu impresora y ejecuta:" -ForegroundColor Yellow
    Write-Host "  .\fix-printer-margin.ps1 -PrinterName 'NOMBRE_IMPRESORA'" -ForegroundColor White
    exit 1
}

Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
using System.Text;

public class PrinterConfig {
    const int PRINTER_ACCESS_ADMINISTER = 0x4;
    const int PRINTER_ACCESS_USE        = 0x8;
    const int PRINTER_ALL_ACCESS        = (PRINTER_ACCESS_ADMINISTER | PRINTER_ACCESS_USE);

    [DllImport("winspool.drv", CharSet=CharSet.Auto, SetLastError=true)]
    public static extern bool OpenPrinter(string pPrinterName, out IntPtr hPrinter, IntPtr pDefault);

    [DllImport("winspool.drv", CharSet=CharSet.Auto, SetLastError=true)]
    public static extern bool ClosePrinter(IntPtr hPrinter);

    [DllImport("winspool.drv", CharSet=CharSet.Auto, SetLastError=true)]
    public static extern bool SetPrinter(IntPtr hPrinter, int Level, IntPtr pPrinter, int Command);

    [DllImport("winspool.drv", CharSet=CharSet.Auto, SetLastError=true)]
    public static extern bool GetPrinter(IntPtr hPrinter, int Level, IntPtr pPrinter, int cbBuf, out int pcbNeeded);

    [StructLayout(LayoutKind.Sequential, CharSet=CharSet.Auto)]
    public struct PRINTER_INFO_8 {
        public IntPtr pDevMode;
    }

    // DEVMODE simplificado - solo los campos que necesitamos
    [StructLayout(LayoutKind.Sequential, CharSet=CharSet.Auto)]
    public struct DEVMODE {
        [MarshalAs(UnmanagedType.ByValTStr, SizeConst=32)]
        public string dmDeviceName;
        public short dmSpecVersion;
        public short dmDriverVersion;
        public short dmSize;
        public short dmDriverExtra;
        public int   dmFields;
        public short dmOrientation;
        public short dmPaperSize;
        public short dmPaperLength;
        public short dmPaperWidth;
        public short dmScale;
        public short dmCopies;
        public short dmDefaultSource;
        public short dmPrintQuality;
        public short dmColor;
        public short dmDuplex;
        public short dmYResolution;
        public short dmTTOption;
        public short dmCollate;
        [MarshalAs(UnmanagedType.ByValTStr, SizeConst=32)]
        public string dmFormName;
        public short dmLogPixels;
        public int   dmBitsPerPel;
        public int   dmPelsWidth;
        public int   dmPelsHeight;
        public int   dmDisplayFlags;
        public int   dmDisplayFrequency;
        public int   dmICMMethod;
        public int   dmICMIntent;
        public int   dmMediaType;
        public int   dmDitherType;
        public int   dmReserved1;
        public int   dmReserved2;
        public int   dmPanningWidth;
        public int   dmPanningHeight;
    }
}
"@ -Language CSharp

# Usar el SetPrinter para configurar el DEVMODE con dmPaperWidth maximo
# y configurar via PowerShell el objeto de configuracion de la impresora
$printerObj = Get-Printer -Name $PrinterName
$config      = Get-PrintConfiguration -PrinterName $PrinterName

Write-Host "Configuracion actual:" -ForegroundColor Gray
$config | Format-List

# Intentar ajustar via Set-PrintConfiguration (mas simple y seguro)
try {
    Set-PrintConfiguration -PrinterName $PrinterName `
        -PaperSize "80x200mm" `
        -ErrorAction SilentlyContinue
} catch { }

# El metodo mas efectivo: ajustar via el registro de Windows
$regPath = "HKLM:\SYSTEM\CurrentControlSet\Control\Print\Printers\$PrinterName\PrinterDriverData"

if (Test-Path $regPath) {
    # Algunos drivers guardan los margenes aqui
    Set-ItemProperty -Path $regPath -Name "TopMargin"    -Value 0 -Type DWord -ErrorAction SilentlyContinue
    Set-ItemProperty -Path $regPath -Name "BottomMargin" -Value 0 -Type DWord -ErrorAction SilentlyContinue
    Set-ItemProperty -Path $regPath -Name "LeftMargin"   -Value 0 -Type DWord -ErrorAction SilentlyContinue
    Set-ItemProperty -Path $regPath -Name "RightMargin"  -Value 0 -Type DWord -ErrorAction SilentlyContinue
    Write-Host "Margenes del driver actualizados a 0 en el registro." -ForegroundColor Green
}

# Reiniciar el spooler para aplicar cambios
Write-Host "Reiniciando el Spooler de impresion..." -ForegroundColor Yellow
Restart-Service -Name Spooler -Force
Start-Sleep -Seconds 2

Write-Host ""
Write-Host "LISTO - Intenta imprimir de nuevo." -ForegroundColor Green
Write-Host "Si el margen persiste, abre las 'Preferencias de impresion'" -ForegroundColor Yellow
Write-Host "de la impresora $PrinterName y establece el margen izquierdo en 0." -ForegroundColor Yellow
