import { Router } from 'express';
import { verificarToken, autorizarRol } from '../middleware/auth.js';
import { container } from '@/core/container';

const router = Router();
const controller = container.ventasController;

// Obtener listado de ventas y tickets con filtros
router.get(
    '/',
    verificarToken,
    autorizarRol('cajero', 'administrador', 'mesero'),
    controller.getVentas
);

// Obtener detalle de un ticket de venta específico
router.get(
    '/:id',
    verificarToken,
    autorizarRol('cajero', 'administrador', 'mesero'),
    controller.getById
);

export default router;
