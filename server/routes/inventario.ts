import { Router } from 'express';
import { getAll, getMovimientos, restock, ajuste } from '../controllers/inventario.js';
import { verificarToken, autorizarRol } from '../middleware/auth.js';

const router = Router();

router.get('/', verificarToken, getAll);
router.get('/movimientos', verificarToken, autorizarRol('administrador'), getMovimientos);
router.patch('/:productoId/restock', verificarToken, autorizarRol('administrador'), restock);
router.patch('/:productoId/ajuste', verificarToken, autorizarRol('administrador'), ajuste);

export default router;
