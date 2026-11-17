import { Router } from 'express';
import { verificarToken, autorizarRol } from '../middleware/auth.js';
import { validate } from '@/core/middlewares/validate';
import { idempotency } from '@/core/middlewares/idempotency';
import { crearPedidoSchema, cambiarEstadoItemSchema, cambiarItemSchema } from '@/schemas/pedidos.schema';
import { container } from '@/core/container';

const router = Router();
const controller = container.pedidosController;

router.get('/', verificarToken, controller.getAll);
router.get('/:id', verificarToken, controller.getById);
router.post(
    '/',
    verificarToken,
    autorizarRol('mesero', 'administrador'),
    idempotency(),
    validate(crearPedidoSchema),
    controller.create
);
router.patch('/:pedidoId/items/:itemId/estado', verificarToken, validate(cambiarEstadoItemSchema), controller.updateItemEstado);
router.patch('/:pedidoId/items/:itemId/entregar', verificarToken, autorizarRol('mesero', 'administrador'), controller.marcarEntregado);
router.patch('/:pedidoId/items/:itemId/cambiar', verificarToken, autorizarRol('mesero', 'administrador'), validate(cambiarItemSchema), controller.cambiarItem);
router.delete('/:pedidoId/items/:itemId', verificarToken, autorizarRol('mesero', 'administrador'), controller.eliminarItem);
router.patch('/:id/cancelar', verificarToken, autorizarRol('administrador'), controller.cancelar);

export default router;
