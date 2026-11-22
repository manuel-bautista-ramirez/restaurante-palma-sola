import { Router } from 'express';
import { verificarToken, autorizarRol } from '../core/middlewares/auth.js';
import { validate } from '@/core/middlewares/validate';
import { idempotency } from '@/core/middlewares/idempotency';
import { crearPedidoSchema, cambiarEstadoItemSchema, cambiarItemSchema } from '@/schemas/pedidos.schema';
import { container } from '@/core/container';
import { USER_ROLES } from '../constants/index.js';

const router = Router();
const controller = container.pedidosController;

router.get('/', verificarToken, controller.getAll);
router.get('/:id', verificarToken, controller.getById);
router.post(
    '/',
    verificarToken,
    autorizarRol(USER_ROLES.WAITER, USER_ROLES.ADMIN),
    idempotency(),
    validate(crearPedidoSchema),
    controller.create
);
router.patch('/:pedidoId/items/:itemId/estado', verificarToken, validate(cambiarEstadoItemSchema), controller.updateItemEstado);
router.patch('/:pedidoId/items/:itemId/entregar', verificarToken, autorizarRol(USER_ROLES.WAITER, USER_ROLES.ADMIN), controller.marcarEntregado);
router.patch('/:pedidoId/items/:itemId/cambiar', verificarToken, autorizarRol(USER_ROLES.WAITER, USER_ROLES.ADMIN), validate(cambiarItemSchema), controller.cambiarItem);
router.delete('/:pedidoId/items/:itemId', verificarToken, autorizarRol(USER_ROLES.WAITER, USER_ROLES.ADMIN), controller.eliminarItem);
router.patch('/:id/cancelar', verificarToken, autorizarRol(USER_ROLES.ADMIN), controller.cancelar);

export default router;
