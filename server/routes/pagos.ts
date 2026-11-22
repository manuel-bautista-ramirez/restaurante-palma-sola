import { Router } from 'express';
import { verificarToken, autorizarRol } from '../core/middlewares/auth.js';
import { validate } from '@/core/middlewares/validate';
import { idempotency } from '@/core/middlewares/idempotency';
import { procesarPagoSchema, confirmarPagoSchema } from '@/schemas/pagos.schema';
import { container } from '@/core/container';
import { USER_ROLES } from '../constants/index.js';

const router = Router();
const controller = container.pagosController;

router.get('/', verificarToken, autorizarRol(USER_ROLES.CASHIER, USER_ROLES.ADMIN, USER_ROLES.WAITER), controller.getAll);

// Nuevo: Mesero procesa pago (pendiente de confirmación)
router.post(
    '/procesar-pendiente',
    verificarToken,
    autorizarRol(USER_ROLES.WAITER, USER_ROLES.ADMIN),
    idempotency(),
    validate(procesarPagoSchema),
    controller.procesarPagoPendiente
);

// Nuevo: Cajero confirma pago (mesero también puede confirmar si está en caja)
router.post(
    '/confirmar',
    verificarToken,
    autorizarRol(USER_ROLES.CASHIER, USER_ROLES.ADMIN, USER_ROLES.WAITER),
    validate(confirmarPagoSchema),
    controller.confirmarPago
);

// Original: Mantener para compatibilidad con cajeros directos
router.post(
    '/procesar',
    verificarToken,
    autorizarRol(USER_ROLES.CASHIER, USER_ROLES.ADMIN),
    idempotency(),
    validate(procesarPagoSchema),
    controller.procesarPago
);

export default router;
