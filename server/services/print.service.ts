import { exec } from 'child_process';
import { promisify } from 'util';
import { writeFile, unlink } from 'fs/promises';
import { tmpdir } from 'os';
import { join } from 'path';
import { randomUUID } from 'crypto';
import { PRINT_MESSAGES } from '@/constants/index';
import { generarEscPos } from './print/ticketFormatter';
import { buildPsScript, resolverImpresora } from './print/windowsSpooler';
import type { TicketData, PrintOptions } from './print/ticketTypes';

const execAsync = promisify(exec);

// API pública (re-export para consumidores existentes)
export { getPrinters } from './print/windowsSpooler';
export type {
    TicketItem,
    TicketPago,
    ConfiguracionRestaurante,
    TicketData,
    PrintOptions,
} from './print/ticketTypes';

// ============================================================
// Imprimir ticket directamente usando Windows Spooler API
// ============================================================
export async function imprimirTicket(
    ticket: TicketData,
    opts: PrintOptions = {},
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
        const printerName = await resolverImpresora(opts.printerName);

        if (!printerName) {
            return { ok: false, message: PRINT_MESSAGES.NO_PRINTER_AVAILABLE };
        }

        console.log(`[PrintService] Enviando a impresora: "${printerName}"`);

        // 3. Generar y ejecutar script PowerShell
        const script = buildPsScript(tmpBin, printerName);
        await writeFile(tmpPs, script, 'utf8');

        const { stdout, stderr } = await execAsync(
            `powershell.exe -NoProfile -ExecutionPolicy Bypass -File "${tmpPs}"`,
            { timeout: 20000 },
        );

        const out = stdout.trim();
        const err = stderr.trim();

        if (err) {
            console.error('[PrintService] PowerShell error:', err);
            return { ok: false, message: PRINT_MESSAGES.PRINTER_ERROR(err) };
        }

        if (out.startsWith('OK')) {
            const bytes = out.split(':')[1] ?? '?';
            console.log(
                `[PrintService] Impreso: ${bytes} bytes → "${printerName}"`,
            );
            return {
                ok: true,
                message: PRINT_MESSAGES.PRINT_OK(ticket.folio, printerName),
            };
        }

        return { ok: false, message: PRINT_MESSAGES.UNEXPECTED_RESPONSE(out) };
    } catch (error) {
        const message =
            error instanceof Error
                ? error.message
                : PRINT_MESSAGES.UNKNOWN_ERROR;
        console.error('[PrintService] Excepción:', message);
        return { ok: false, message };
    } finally {
        try {
            await unlink(tmpBin);
        } catch {
            /* ok */
        }
        try {
            await unlink(tmpPs);
        } catch {
            /* ok */
        }
    }
}
