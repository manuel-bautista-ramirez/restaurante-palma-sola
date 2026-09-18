import { Router } from 'express';
import { getAll, procesarPago } from '../controllers/pagos.js';
import { verificarToken, autorizarRol } from '../middleware/auth.js';

const router = Router();

router.get('/', verificarToken, autorizarRol('cajero', 'administrador'), getAll);
router.post('/procesar', verificarToken, autorizarRol('cajero', 'administrador'), procesarPago);

export default router;
