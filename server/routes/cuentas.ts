import { Router } from 'express';
import { getAll, getById, getByMesa, generarPrecuenta } from '../controllers/cuentas.js';
import { verificarToken, autorizarRol } from '../middleware/auth.js';

const router = Router();

router.get('/', verificarToken, getAll);
router.get('/mesa/:mesaId', verificarToken, getByMesa);
router.get('/:id', verificarToken, getById);
router.post('/precuenta', verificarToken, autorizarRol('mesero', 'cajero', 'administrador'), generarPrecuenta);

export default router;
