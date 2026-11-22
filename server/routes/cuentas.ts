import { Router } from 'express';
import { verificarToken, autorizarRol } from '../core/middlewares/auth.js';
import { container } from '@/core/container';
import { USER_ROLES } from '../constants/index.js';

const router = Router();
const controller = container.cuentasController;

router.get('/', verificarToken, controller.getAll);
router.get('/mesa/:mesaId', verificarToken, controller.getByMesa);
router.get('/:id', verificarToken, controller.getById);
router.post('/precuenta', verificarToken, autorizarRol(USER_ROLES.WAITER, USER_ROLES.CASHIER, USER_ROLES.ADMIN), controller.generarPrecuenta);

export default router;
