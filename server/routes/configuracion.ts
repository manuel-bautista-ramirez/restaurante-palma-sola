import { Router } from 'express';
import { getConfiguracion, updateConfiguracion } from '../controllers/configuracion.js';
import { verificarToken, autorizarRol } from '../middleware/auth';

const router = Router();

// GET es público (cualquiera puede ver la configuración del restaurante)
router.get('/', getConfiguracion);

// PUT requiere autenticación y rol de administrador
router.put('/', verificarToken, autorizarRol('administrador'), updateConfiguracion);

export default router;
