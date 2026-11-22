import { Router } from 'express';
import { verificarToken } from '../core/middlewares/auth';
import { container } from '@/core/container';

const router = Router();
const controller = container.printController;

// GET /api/print/printers — Lista las impresoras disponibles en Windows
router.get('/printers', verificarToken, controller.printers);

// POST /api/print/ticket — Imprime un ticket directo a la impresora térmica
router.post('/ticket', verificarToken, controller.ticket);

export default router;
