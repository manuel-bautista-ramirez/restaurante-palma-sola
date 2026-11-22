import { Router } from 'express';
import { verificarToken, autorizarRol } from '../core/middlewares/auth.js';
import { container } from '@/core/container';
import { USER_ROLES } from '../constants/index.js';

const router = Router();
const controller = container.reportesController;

router.get('/ventas-dia', verificarToken, autorizarRol(USER_ROLES.ADMIN, USER_ROLES.CASHIER), controller.ventasDelDia);
router.get('/ventas-por-periodo', verificarToken, autorizarRol(USER_ROLES.ADMIN, USER_ROLES.CASHIER), controller.ventasPorPeriodo);
router.get('/ventas-por-metodo', verificarToken, autorizarRol(USER_ROLES.ADMIN, USER_ROLES.CASHIER), controller.ventasPorMetodo);
router.get('/top-productos', verificarToken, autorizarRol(USER_ROLES.ADMIN), controller.topProductos);
router.get('/cancelaciones', verificarToken, autorizarRol(USER_ROLES.ADMIN), controller.cancelaciones);

export default router;
