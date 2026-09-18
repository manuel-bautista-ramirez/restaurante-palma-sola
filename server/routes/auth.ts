import { Router } from 'express';
import { login, register, getMe } from '../controllers/auth.js';
import { verificarToken, autorizarRol } from '../middleware/auth.js';

const router = Router();

// Públicas
router.post('/login', login);

// Protegidas
router.post('/register', verificarToken, autorizarRol('administrador'), register);
router.get('/me', verificarToken, getMe);

export default router;
