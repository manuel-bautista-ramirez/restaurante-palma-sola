import { Router } from 'express';
import { getAll, getById, create, update, getCategorias } from '../controllers/productos.js';
import { verificarToken, autorizarRol } from '../middleware/auth.js';

const router = Router();

router.get('/categorias', verificarToken, getCategorias);
router.get('/', verificarToken, getAll);
router.get('/:id', verificarToken, getById);
router.post('/', verificarToken, autorizarRol('administrador'), create);
router.put('/:id', verificarToken, autorizarRol('administrador'), update);

export default router;
