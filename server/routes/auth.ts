import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { container } from '@/core/container';
import { verificarToken, autorizarRol } from '../middleware/auth.js';
import { USER_ROLES } from '../constants/index.js';

const router = Router();
const controller = container.authController;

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
router.post('/login', loginLimiter, controller.login);

// Protegidas
router.post('/register', verificarToken, autorizarRol(USER_ROLES.ADMIN), controller.register);
router.post('/logout', verificarToken, controller.logout);
router.get('/users', verificarToken, autorizarRol(USER_ROLES.ADMIN), controller.listUsers);
router.get('/users/:id/foto', verificarToken, controller.getUserPhoto);
router.patch('/users/:id', verificarToken, autorizarRol(USER_ROLES.ADMIN), controller.updateUser);
router.delete('/users/:id', verificarToken, autorizarRol(USER_ROLES.ADMIN), controller.deleteUser);
router.get('/me', verificarToken, controller.getMe);
router.patch('/me', verificarToken, controller.updateMe);
router.patch('/me/photo', verificarToken, controller.updateMyPhoto);

export default router;
