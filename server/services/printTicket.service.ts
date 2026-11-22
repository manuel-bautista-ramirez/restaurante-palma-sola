import { BadRequestError } from '@/core/errors/AppError';
import type { IConfiguracionRepository } from '@/repositories/interfaces/IConfiguracionRepository';
import {
    getPrinters,
    imprimirTicket,
    type TicketData,
    type PrintOptions,
} from './print.service';
import { PRINT_MESSAGES } from '@/constants/index.js';

// Nombre de impresora seguro para interpolar en el script PowerShell
const SAFE_PRINTER_NAME_RE = /^[\w\s\-\.()[\]]+$/;
const MAX_PRINTER_NAME_LENGTH = 256;

/**
 * Servicio de aplicación para impresión de tickets.
 * Orquesta: validación de entrada → configuración del restaurante →
 * motor de impresión ESC/POS (print.service.ts, infraestructura).
 */
export class PrintTicketService {
    constructor(private readonly configuracionRepo: IConfiguracionRepository) {}

    async listarImpresoras() {
        return getPrinters();
    }

    /**
     * Imprime un ticket. Retorna el contrato { ok, message } que
     * espera el cliente de impresión.
     */
    async imprimir(
        ticket: TicketData | undefined,
        printerName?: string,
        paperWidth?: number
    ): Promise<{ ok: boolean; message: string }> {
        if (!ticket || !ticket.folio) {
            throw new BadRequestError(PRINT_MESSAGES.INVALID_TICKET_DATA);
        }

        // Validar printerName antes de pasarlo al script PowerShell
        if (printerName !== undefined) {
            if (
                typeof printerName !== 'string' ||
                !SAFE_PRINTER_NAME_RE.test(printerName) ||
                printerName.length > MAX_PRINTER_NAME_LENGTH
            ) {
                throw new BadRequestError(PRINT_MESSAGES.INVALID_PRINTER_NAME);
            }
        }

        // Configuración del restaurante desde la base de datos
        const configuracion = await this.configuracionRepo.get();

        const ticketConConfig: TicketData = {
            ...ticket,
            configuracion: {
                nombre_comercial: configuracion.nombre_comercial,
                telefono: configuracion.telefono,
                direccion: configuracion.direccion,
                horario_atencion: configuracion.horario_atencion,
            },
        };

        const opts: PrintOptions = {};
        if (printerName) opts.printerName = String(printerName);
        if (paperWidth) opts.paperWidth = Number(paperWidth) === 58 ? 58 : 80;

        return imprimirTicket(ticketConConfig, opts);
    }
}
