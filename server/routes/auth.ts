import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { login, register, getMe, listUsers, updateUser, deleteUser, updateMe, updateMyPhoto, logout, getUserPhoto } from '../controllers/auth.js';
import { verificarToken, autorizarRol } from '../middleware/auth.js';

const router = Router();

// Rate limiting para login — máximo 10 intentos por IP en 15 minutos
const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 10,
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Demasiados intentos de inicio de sesión. Por favor, intente de nuevo en 15 minutos.' },
    skipSuccessfulRequests: true, // No contar intentos exitosos contra el límite
});

// Públicas
router.post('/login', loginLimiter, login);

// Protegidas
router.post('/register', verificarToken, autorizarRol('administrador'), register);
router.post('/logout', verificarToken, logout);
router.get('/users', verificarToken, autorizarRol('administrador'), listUsers);
router.get('/users/:id/foto', verificarToken, getUserPhoto);
router.patch('/users/:id', verificarToken, autorizarRol('administrador'), updateUser);
router.delete('/users/:id', verificarToken, autorizarRol('administrador'), deleteUser);
router.get('/me', verificarToken, getMe);
router.patch('/me', verificarToken, updateMe);
router.patch('/me/photo', verificarToken, updateMyPhoto);

export default router;
