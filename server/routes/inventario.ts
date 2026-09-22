import { Router } from 'express';
import { container } from '../core/container.js';
import { verificarToken, autorizarRol } from '../middleware/auth.js';

const router = Router();
const inventarioController = container.inventarioController;

router.get('/', verificarToken, (req, res) => inventarioController.getAll(req, res));
router.get('/movimientos', verificarToken, autorizarRol('administrador'), (req, res) => inventarioController.getMovimientos(req, res));
router.patch('/:productoId/restock', verificarToken, autorizarRol('administrador'), (req, res) => inventarioController.restock(req, res));
router.patch('/:productoId/ajuste', verificarToken, autorizarRol('administrador'), (req, res) => inventarioController.ajuste(req, res));

export default router;
