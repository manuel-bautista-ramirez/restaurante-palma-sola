import { Router } from 'express';
import { verificarToken, autorizarRol } from '../middleware/auth.js';
import { validate } from '@/core/middlewares/validate';
import { idempotency } from '@/core/middlewares/idempotency';
import { procesarPagoSchema, confirmarPagoSchema } from '@/schemas/pagos.schema';
import { container } from '@/core/container';

const router = Router();
const controller = container.pagosController;

router.get('/', verificarToken, autorizarRol('cajero', 'administrador', 'mesero'), controller.getAll);

// Nuevo: Mesero procesa pago (pendiente de confirmación)
router.post(
    '/procesar-pendiente',
    verificarToken,
    autorizarRol('mesero', 'administrador'),
    idempotency(),
    validate(procesarPagoSchema),
    controller.procesarPagoPendiente
);

// Nuevo: Cajero confirma pago (mesero también puede confirmar si está en caja)
router.post(
    '/confirmar',
    verificarToken,
    autorizarRol('cajero', 'administrador', 'mesero'),
    validate(confirmarPagoSchema),
    controller.confirmarPago
);

// Original: Mantener para compatibilidad con cajeros directos
router.post(
    '/procesar',
    verificarToken,
    autorizarRol('cajero', 'administrador'),
    idempotency(),
    validate(procesarPagoSchema),
    controller.procesarPago
);

export default router;
