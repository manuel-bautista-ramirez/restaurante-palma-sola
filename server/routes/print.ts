import { Router } from 'express';
import { verificarToken } from '../middleware/auth';
import { container } from '@/core/container';

const router = Router();

// GET /api/print/printers — Lista las impresoras disponibles en Windows
router.get('/printers', verificarToken, container.printController.printers.bind(container.printController));

// POST /api/print/ticket — Imprime un ticket directo a la impresora térmica
router.post('/ticket', verificarToken, container.printController.ticket.bind(container.printController));

export default router;
