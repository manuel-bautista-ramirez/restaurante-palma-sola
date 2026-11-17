import type { Request, Response, NextFunction } from 'express';
import { AppError } from '@/core/errors/AppError';
import { HTTP_STATUS } from '@/constants/index';
import type { PrintTicketService } from '@/services/printTicket.service';

/**
 * Controlador de impresión.
 * Mantiene el contrato { ok, message } que usa el cliente de impresión.
 */
export class PrintController {
    constructor(private readonly printService: PrintTicketService) {}

    async printers(_req: Request, res: Response): Promise<void> {
        try {
            const printers = await this.printService.listarImpresoras();
            res.json({ ok: true, data: printers });
        } catch (error: any) {
            res.status(HTTP_STATUS.INTERNAL_SERVER_ERROR).json({
                ok: false,
                message: error?.message ?? 'Error al obtener impresoras',
            });
        }
    }

    async ticket(req: Request, res: Response, _next: NextFunction): Promise<void> {
        try {
            const { ticket, printerName, paperWidth } = req.body;
            const result = await this.printService.imprimir(ticket, printerName, paperWidth);

            res.status(result.ok ? HTTP_STATUS.OK : HTTP_STATUS.INTERNAL_SERVER_ERROR).json({
                ok: result.ok,
                message: result.message,
            });
        } catch (error: any) {
            if (error instanceof AppError) {
                res.status(error.statusCode).json({ ok: false, message: error.message });
                return;
            }
            console.error('[PrintController] Error:', error);
            res.status(HTTP_STATUS.INTERNAL_SERVER_ERROR).json({
                ok: false,
                message: error?.message ?? 'Error interno al imprimir.',
            });
        }
    }
}
