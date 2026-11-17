import { Router } from 'express';
import { verificarToken, autorizarRol } from '../middleware/auth.js';
import { container } from '@/core/container';

const router = Router();
const controller = container.reportesController;

router.get('/ventas-dia', verificarToken, autorizarRol('administrador', 'cajero'), controller.ventasDelDia);
router.get('/ventas-por-periodo', verificarToken, autorizarRol('administrador', 'cajero'), controller.ventasPorPeriodo);
router.get('/ventas-por-metodo', verificarToken, autorizarRol('administrador', 'cajero'), controller.ventasPorMetodo);
router.get('/top-productos', verificarToken, autorizarRol('administrador'), controller.topProductos);
router.get('/cancelaciones', verificarToken, autorizarRol('administrador'), controller.cancelaciones);

export default router;
