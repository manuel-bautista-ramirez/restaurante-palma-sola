import { Router } from 'express';
import { verificarToken, autorizarRol } from '../core/middlewares/auth.js';
import { validate } from '@/core/middlewares/validate';
import { cambiarEstadoMesaSchema } from '@/schemas/mesas.schema';
import { container } from '@/core/container';
import { USER_ROLES } from '../constants/index.js';

const router = Router();
const controller = container.mesasController;

router.get('/', verificarToken, controller.getAll);
router.get('/:id', verificarToken, controller.getById);
router.post('/', verificarToken, autorizarRol(USER_ROLES.ADMIN), controller.create);
router.patch('/:id', verificarToken, autorizarRol(USER_ROLES.ADMIN), controller.update);
router.patch('/:id/estado', verificarToken, validate(cambiarEstadoMesaSchema), controller.updateEstado);
router.delete('/:id', verificarToken, autorizarRol(USER_ROLES.ADMIN), controller.remove);

export default router;
