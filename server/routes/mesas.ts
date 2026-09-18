import { Router } from 'express';
import { getAll, getById, create, updateEstado, remove } from '../controllers/mesas.js';
import { verificarToken, autorizarRol } from '../middleware/auth.js';

const router = Router();

router.get('/', verificarToken, getAll);
router.get('/:id', verificarToken, getById);
router.post('/', verificarToken, autorizarRol('administrador'), create);
router.patch('/:id/estado', verificarToken, updateEstado);
router.delete('/:id', verificarToken, autorizarRol('administrador'), remove);

export default router;
