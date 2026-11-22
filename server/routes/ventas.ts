import { Router } from 'express';
import { verificarToken, autorizarRol } from '../core/middlewares/auth.js';
import { container } from '@/core/container';
import { USER_ROLES } from '../constants/index.js';

const router = Router();
const controller = container.ventasController;

// Obtener listado de ventas y tickets con filtros
router.get(
    '/',
    verificarToken,
    autorizarRol(USER_ROLES.CASHIER, USER_ROLES.ADMIN, USER_ROLES.WAITER),
    controller.getVentas
);

// Obtener detalle de un ticket de venta específico
router.get(
    '/:id',
    verificarToken,
    autorizarRol(USER_ROLES.CASHIER, USER_ROLES.ADMIN, USER_ROLES.WAITER),
    controller.getById
);

export default router;
