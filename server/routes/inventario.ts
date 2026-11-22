import { Router } from 'express';
import { container } from '../core/container.js';
import { verificarToken, autorizarRol } from '../core/middlewares/auth.js';
import { validate } from '../core/middlewares/validate.js';
import { restockSchema, ajusteInventarioSchema } from '../schemas/inventario.schema.js';
import { USER_ROLES } from '../constants/index.js';

const router = Router();
const inventarioController = container.inventarioController;
const almacenController = container.almacenController;

// Inventario de productos del menú
router.get('/', verificarToken, inventarioController.getAll);
router.get('/movimientos', verificarToken, autorizarRol(USER_ROLES.ADMIN), inventarioController.getMovimientos);
router.patch('/:productoId/restock', verificarToken, autorizarRol(USER_ROLES.ADMIN), validate(restockSchema), inventarioController.restock);
router.patch('/:productoId/ajuste', verificarToken, autorizarRol(USER_ROLES.ADMIN), validate(ajusteInventarioSchema), inventarioController.ajuste);

// Almacén general (materia prima: fríos y al tiempo por unidades/kilos/cajas)
router.get('/almacen', verificarToken, almacenController.getInsumos);
router.post('/almacen', verificarToken, autorizarRol(USER_ROLES.ADMIN), almacenController.createInsumo);
router.put('/almacen/:id', verificarToken, autorizarRol(USER_ROLES.ADMIN), almacenController.updateInsumo);
router.delete('/almacen/:id', verificarToken, autorizarRol(USER_ROLES.ADMIN), almacenController.deleteInsumo);
router.post('/almacen/:id/movimiento', verificarToken, autorizarRol(USER_ROLES.ADMIN), almacenController.registrarMovimiento);

export default router;
