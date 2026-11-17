import { Router } from 'express';
import { container } from '../core/container.js';
import { verificarToken, autorizarRol } from '../middleware/auth.js';
import { validate } from '../core/middlewares/validate.js';
import { restockSchema, ajusteInventarioSchema } from '../schemas/inventario.schema.js';
import {
  getInsumosAlmacen,
  createInsumoAlmacen,
  updateInsumoAlmacen,
  deleteInsumoAlmacen,
  registrarMovimientoInsumo
} from '../controllers/almacen.js';

const router = Router();
const inventarioController = container.inventarioController;

// Inventario de productos del menú
router.get('/', verificarToken, (req, res) => inventarioController.getAll(req, res));
router.get('/movimientos', verificarToken, autorizarRol('administrador'), (req, res) => inventarioController.getMovimientos(req, res));
router.patch('/:productoId/restock', verificarToken, autorizarRol('administrador'), validate(restockSchema), (req, res) => inventarioController.restock(req, res));
router.patch('/:productoId/ajuste', verificarToken, autorizarRol('administrador'), validate(ajusteInventarioSchema), (req, res) => inventarioController.ajuste(req, res));

// Almacén general (materia prima: fríos y al tiempo por unidades/kilos/cajas)
router.get('/almacen', verificarToken, getInsumosAlmacen);
router.post('/almacen', verificarToken, autorizarRol('administrador'), createInsumoAlmacen);
router.put('/almacen/:id', verificarToken, autorizarRol('administrador'), updateInsumoAlmacen);
router.delete('/almacen/:id', verificarToken, autorizarRol('administrador'), deleteInsumoAlmacen);
router.post('/almacen/:id/movimiento', verificarToken, autorizarRol('administrador'), registrarMovimientoInsumo);

export default router;
