import { z } from 'zod';
import { VALIDATION_MESSAGES as M } from '../constants/index.js';
import { PRODUCT_AREAS } from '../constants/index.js';
import {
    idCategoria, precioProducto, nombreTexto, codigoProducto,
    descripcionTexto
} from './fields.js';

const AREAS_VALIDAS = Object.values(PRODUCT_AREAS) as [string, ...string[]];

export const crearProductoSchema = z.object({
    categoria_id: idCategoria,
    codigo: codigoProducto,
    nombre: nombreTexto(100, M.NOMBRE_MAX_100),
    descripcion: descripcionTexto,
    precio: precioProducto,
    area: z.enum(AREAS_VALIDAS, { message: M.UNO_DE('El área', AREAS_VALIDAS.join(', ')) }),
    disponible: z.boolean().optional(),
    controla_inventario: z.boolean().optional(),
    ingredientes: z.array(z.string().max(50)).max(20, M.INGREDIENTES_MAX_20).optional(),
    guarniciones: z.array(z.string().max(50)).max(10, M.GUARNICIONES_MAX_10).optional(),
    modificadores: z.object({
        permite_doble_guarnicion: z.boolean().optional(),
        precio_doble_guarnicion: z.number().nonnegative().max(9999.99).optional(),
        permite_quitar_ingredientes: z.boolean().optional(),
        permite_cambios: z.boolean().optional(),
    }).optional(),
    existencia_inicial: z.number().int().nonnegative().max(100000, M.EXISTENCIA_MAX_100K).optional(),
    existencia_minima: z.number().int().nonnegative().max(100000, M.EXISTENCIA_MIN_MAX_100K).optional(),
});

export const actualizarProductoSchema = crearProductoSchema.partial();

export const crearCategoriaSchema = z.object({
    nombre: nombreTexto(50, M.NOMBRE_MAX_50),
    descripcion: descripcionTexto,
});

export type CrearProductoDTO = z.infer<typeof crearProductoSchema>;
export type ActualizarProductoDTO = z.infer<typeof actualizarProductoSchema>;
export type CrearCategoriaDTO = z.infer<typeof crearCategoriaSchema>;
