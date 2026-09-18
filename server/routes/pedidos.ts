import { Router } from 'express';
import { getAll, getById, create, updateItemEstado, cancelar } from '../controllers/pedidos.js';
import { verificarToken, autorizarRol } from '../middleware/auth.js';

const router = Router();

router.get('/', verificarToken, getAll);
router.get('/:id', verificarToken, getById);
router.post('/', verificarToken, autorizarRol('mesero', 'administrador'), create);
router.patch('/:pedidoId/items/:itemId/estado', verificarToken, updateItemEstado);
router.patch('/:id/cancelar', verificarToken, autorizarRol('administrador'), cancelar);

export default router;
