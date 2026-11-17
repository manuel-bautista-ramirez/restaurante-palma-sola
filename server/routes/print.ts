import { Router, Request, Response } from 'express';
import { verificarToken } from '../middleware/auth';
import { imprimirTicket, getPrinters, PrintOptions } from '../services/print.service';
import { container } from '@/core/container';
import { HTTP_STATUS } from '../constants/index.js';

const router = Router();

// ============================================================
// GET /api/print/printers
// Lista las impresoras disponibles en el sistema Windows
// ============================================================
router.get('/printers', verificarToken, async (_req: Request, res: Response) => {
    try {
        const printers = await getPrinters();
        res.json({ ok: true, data: printers });
    } catch (error: any) {
        res.status(HTTP_STATUS.INTERNAL_SERVER_ERROR).json({ ok: false, message: error?.message ?? 'Error al obtener impresoras' });
    }
});

// ============================================================
// POST /api/print/ticket
// Imprime un ticket directo a la impresora térmica
// Body: { ticket: TicketData, printerName?: string, paperWidth?: 80 | 58 }
// ============================================================
router.post('/ticket', verificarToken, async (req: Request, res: Response) => {
    try {
        const { ticket, printerName, paperWidth } = req.body;

        if (!ticket || !ticket.folio) {
            res.status(HTTP_STATUS.BAD_REQUEST).json({ ok: false, message: 'Datos del ticket inválidos o incompletos.' });
            return;
        }

        // ✅ FIX: Validar que printerName sea seguro antes de pasarlo al script PowerShell
        if (printerName !== undefined) {
            const SAFE_PRINTER_RE = /^[\w\s\-\.()[\]]+$/;
            if (typeof printerName !== 'string' || !SAFE_PRINTER_RE.test(printerName) || printerName.length > 256) {
                res.status(HTTP_STATUS.BAD_REQUEST).json({ ok: false, message: 'Nombre de impresora inválido o no seguro.' });
                return;
            }
        }

        // Obtener configuración del restaurante de la base de datos
        const configuracion = await container.configuracionRepository.get();

        // Agregar configuración al ticket
        const ticketConConfig = {
            ...ticket,
            configuracion: {
                nombre_comercial: configuracion.nombre_comercial,
                telefono: configuracion.telefono,
                direccion: configuracion.direccion,
                horario_atencion: configuracion.horario_atencion
            }
        };

        const opts: PrintOptions = {};
        if (printerName) opts.printerName = String(printerName);
        if (paperWidth)  opts.paperWidth  = Number(paperWidth) === 58 ? 58 : 80;

        const result = await imprimirTicket(ticketConConfig, opts);

        if (result.ok) {
            res.json({ ok: true, message: result.message });
        } else {
            res.status(HTTP_STATUS.INTERNAL_SERVER_ERROR).json({ ok: false, message: result.message });
        }
    } catch (error: any) {
        console.error('[PrintRoute] Error:', error);
        res.status(HTTP_STATUS.INTERNAL_SERVER_ERROR).json({ ok: false, message: error?.message ?? 'Error interno al imprimir.' });
    }
});

export default router;
