import { Router } from 'express';
import { verificarToken, autorizarRol } from '../core/middlewares/auth';
import { container } from '@/core/container';
import { USER_ROLES } from '../constants/index.js';

const router = Router();
const controller = container.configuracionController;

// GET es público (cualquiera puede ver la configuración del restaurante)
router.get('/', controller.getConfiguracion);

// PUT requiere autenticación y rol de administrador
router.put('/', verificarToken, autorizarRol(USER_ROLES.ADMIN), controller.updateConfiguracion);

export default router;
