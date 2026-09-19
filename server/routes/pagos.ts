import { Router } from 'express';
import { verificarToken, autorizarRol } from '../middleware/auth.js';
import { validate } from '@/core/middlewares/validate';
import { idempotency } from '@/core/middlewares/idempotency';
import { procesarPagoSchema } from '@/schemas/pagos.schema';
import { container } from '@/core/container';

const router = Router();
const controller = container.pagosController;

router.get('/', verificarToken, autorizarRol('cajero', 'administrador', 'mesero'), controller.getAll);
router.post(
    '/procesar',
    verificarToken,
    autorizarRol('cajero', 'administrador', 'mesero'),
    idempotency(),
    validate(procesarPagoSchema),
    controller.procesarPago
);

export default router;
