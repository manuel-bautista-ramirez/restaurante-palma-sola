import { Router } from 'express';
import { ventasDelDia, ventasPorPeriodo, ventasPorMetodo, topProductos, cancelaciones } from '../controllers/reportes.js';
import { verificarToken, autorizarRol } from '../middleware/auth.js';

const router = Router();

router.get('/ventas-dia', verificarToken, autorizarRol('administrador', 'cajero'), ventasDelDia);
router.get('/ventas-por-periodo', verificarToken, autorizarRol('administrador', 'cajero'), ventasPorPeriodo);
router.get('/ventas-por-metodo', verificarToken, autorizarRol('administrador', 'cajero'), ventasPorMetodo);
router.get('/top-productos', verificarToken, autorizarRol('administrador'), topProductos);
router.get('/cancelaciones', verificarToken, autorizarRol('administrador'), cancelaciones);

export default router;
