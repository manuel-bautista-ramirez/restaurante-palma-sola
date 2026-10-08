import { Router } from 'express';
import { verificarToken, autorizarRol } from '../middleware/auth.js';
import { validate } from '@/core/middlewares/validate';
import { cambiarEstadoMesaSchema } from '@/schemas/mesas.schema';
import { container } from '@/core/container';

const router = Router();
const controller = container.mesasController;

router.get('/', verificarToken, controller.getAll);
router.get('/:id', verificarToken, controller.getById);
router.post('/', verificarToken, autorizarRol('administrador'), controller.create);
router.patch('/:id', verificarToken, autorizarRol('administrador'), controller.update);
router.patch('/:id/estado', verificarToken, validate(cambiarEstadoMesaSchema), controller.updateEstado);
router.delete('/:id', verificarToken, autorizarRol('administrador'), controller.remove);

export default router;
