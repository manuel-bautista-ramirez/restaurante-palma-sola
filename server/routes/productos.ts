import { Router } from 'express';
import { getAll, getById, create, update, remove, getCategorias, createCategoria } from '../controllers/productos.js';
import { verificarToken, autorizarRol } from '../middleware/auth.js';
import { validate } from '@/core/middlewares/validate';
import { crearProductoSchema, actualizarProductoSchema, crearCategoriaSchema } from '@/schemas/productos.schema';

const router = Router();

router.get('/categorias', verificarToken, getCategorias);
router.post('/categorias', verificarToken, autorizarRol('administrador'), validate(crearCategoriaSchema), createCategoria);
router.get('/', verificarToken, getAll);
router.get('/:id', verificarToken, getById);
router.post('/', verificarToken, autorizarRol('administrador'), validate(crearProductoSchema), create);
router.put('/:id', verificarToken, autorizarRol('administrador'), validate(actualizarProductoSchema), update);
router.delete('/:id', verificarToken, autorizarRol('administrador'), remove);

export default router;
