import { Router } from 'express';
import { verificarToken, autorizarRol } from '../core/middlewares/auth.js';
import { validate } from '@/core/middlewares/validate';
import { crearProductoSchema, actualizarProductoSchema, crearCategoriaSchema } from '@/schemas/productos.schema';
import { container } from '@/core/container';
import { USER_ROLES } from '../constants/index.js';

const router = Router();
const controller = container.productosController;

router.get('/categorias', verificarToken, controller.getCategorias);
router.post('/categorias', verificarToken, autorizarRol(USER_ROLES.ADMIN), validate(crearCategoriaSchema), controller.createCategoria);
router.get('/', verificarToken, controller.getAll);
router.get('/:id', verificarToken, controller.getById);
router.post('/', verificarToken, autorizarRol(USER_ROLES.ADMIN), validate(crearProductoSchema), controller.create);
router.put('/:id', verificarToken, autorizarRol(USER_ROLES.ADMIN), validate(actualizarProductoSchema), controller.update);
router.delete('/:id', verificarToken, autorizarRol(USER_ROLES.ADMIN), controller.remove);

export default router;
