import { z } from 'zod';

// Sanitización de textos para prevenir inyección
const sanitizeTexto = (val: string | null | undefined) => {
    if (!val) return val;
    // Solo permitir caracteres alfanuméricos, espacios, comas, puntos y signos básicos
    return val.replace(/[^\w\s,\.\-\(\)\/]/g, '').trim();
};

export const crearProductoSchema = z.object({
    categoria_id: z.number({ message: 'El ID de la categoría debe ser numérico' }).int().positive('El ID de la categoría debe ser positivo'),
    codigo: z.string().trim().min(1, 'El código es requerido').max(50, 'El código no puede exceder 50 caracteres')
        .transform(sanitizeTexto),
    nombre: z.string().trim().min(2, 'El nombre debe tener al menos 2 caracteres').max(100, 'El nombre no puede exceder 100 caracteres')
        .transform(sanitizeTexto),
    descripcion: z.string().trim().max(500, 'La descripción no puede exceder 500 caracteres').optional().nullable()
        .transform(sanitizeTexto),
    precio: z.number({ message: 'El precio debe ser numérico' }).positive('El precio debe ser mayor a 0').max(999999.99, 'El precio máximo es 999,999.99'),
    area: z.enum(['cocina', 'bar', 'both'], { message: 'El área debe ser: cocina, bar o both' }),
    disponible: z.boolean().optional(),
    controla_inventario: z.boolean().optional(),
    ingredientes: z.array(z.string().max(50)).max(20, 'Máximo 20 ingredientes').optional(),
    guarniciones: z.array(z.string().max(50)).max(10, 'Máximo 10 guarniciones').optional(),
    modificadores: z.object({
        permite_doble_guarnicion: z.boolean().optional(),
        precio_doble_guarnicion: z.number().nonnegative().max(9999.99).optional(),
        permite_quitar_ingredientes: z.boolean().optional(),
        permite_cambios: z.boolean().optional(),
    }).optional(),
    existencia_inicial: z.number().int().nonnegative().max(100000, 'La existencia máxima es 100,000').optional(),
    existencia_minima: z.number().int().nonnegative().max(100000, 'La existencia mínima máxima es 100,000').optional(),
});

export const actualizarProductoSchema = crearProductoSchema.partial();

export const crearCategoriaSchema = z.object({
    nombre: z.string().trim().min(2, 'El nombre debe tener al menos 2 caracteres').max(50, 'El nombre no puede exceder 50 caracteres')
        .transform(sanitizeTexto),
    descripcion: z.string().trim().max(500, 'La descripción no puede exceder 500 caracteres').optional().nullable()
        .transform(sanitizeTexto),
});

export type CrearProductoDTO = z.infer<typeof crearProductoSchema>;
export type ActualizarProductoDTO = z.infer<typeof actualizarProductoSchema>;
export type CrearCategoriaDTO = z.infer<typeof crearCategoriaSchema>;
