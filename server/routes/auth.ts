import { Router } from 'express';
import { login, register, getMe, listUsers, updateUser, deleteUser, updateMe, updateMyPhoto } from '../controllers/auth.js';
import { verificarToken, autorizarRol } from '../middleware/auth.js';

const router = Router();

// Públicas
router.post('/login', login);

// Protegidas
router.post('/register', verificarToken, autorizarRol('administrador'), register);
router.get('/users', verificarToken, autorizarRol('administrador'), listUsers);
router.patch('/users/:id', verificarToken, autorizarRol('administrador'), updateUser);
router.delete('/users/:id', verificarToken, autorizarRol('administrador'), deleteUser);
router.get('/me', verificarToken, getMe);
router.patch('/me', verificarToken, updateMe);
router.patch('/me/photo', verificarToken, updateMyPhoto);

export default router;
