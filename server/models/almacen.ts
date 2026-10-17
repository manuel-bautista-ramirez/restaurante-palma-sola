import db from '../config/db.js';

export interface InsumoAlmacen {
    id: number;
    nombre: string;
    categoria: 'frio' | 'tiempo';
    unidad_medida: string;
    stock_actual: number;
    stock_minimo: number;
    costo_unitario: number;
    ubicacion?: string;
    notas?: string;
    estado_stock: 'disponible' | 'bajo' | 'agotado';
    fecha_actualizacion: string;
    fecha_creacion: string;
}

export const almacenModel = {
    async getAll(categoria?: string): Promise<InsumoAlmacen[]> {
        let query = `
            SELECT id, nombre, categoria, unidad_medida, stock_actual, stock_minimo,
                   costo_unitario, ubicacion, notas, fecha_actualizacion, fecha_creacion,
                   CASE
                       WHEN stock_actual <= 0 THEN 'agotado'
                       WHEN stock_actual <= stock_minimo THEN 'bajo'
                       ELSE 'disponible'
                   END AS estado_stock
            FROM insumos_almacen
        `;
        const params: any[] = [];
        if (categoria && (categoria === 'frio' || categoria === 'tiempo')) {
            query += ' WHERE categoria = ?';
            params.push(categoria);
        }
        query += ' ORDER BY categoria ASC, nombre ASC';

        const rows: any = await db.query(query, params);
        if (!rows) return [];
        return (Array.isArray(rows) ? rows : [rows]) as InsumoAlmacen[];
    },

    async getById(id: number): Promise<InsumoAlmacen | null> {
        const rows: any = await db.query(
            `SELECT id, nombre, categoria, unidad_medida, stock_actual, stock_minimo,
                    costo_unitario, ubicacion, notas, fecha_actualizacion, fecha_creacion,
                    CASE
                        WHEN stock_actual <= 0 THEN 'agotado'
                        WHEN stock_actual <= stock_minimo THEN 'bajo'
                        ELSE 'disponible'
                    END AS estado_stock
             FROM insumos_almacen WHERE id = ?`,
            [id]
        );
        if (Array.isArray(rows)) {
            return rows.length > 0 ? rows[0] : null;
        }
        return rows || null;
    },

    async create(data: {
        nombre: string;
        categoria: 'frio' | 'tiempo';
        unidad_medida: string;
        stock_actual?: number;
        stock_minimo?: number;
        costo_unitario?: number;
        ubicacion?: string;
        notas?: string;
    }): Promise<number> {
        const result: any = await db.query(
            `INSERT INTO insumos_almacen (nombre, categoria, unidad_medida, stock_actual, stock_minimo, costo_unitario, ubicacion, notas, fecha_actualizacion)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)`,
            [
                data.nombre.trim(),
                data.categoria,
                data.unidad_medida || 'unidades',
                data.stock_actual ?? 0,
                data.stock_minimo ?? 1,
                data.costo_unitario ?? 0,
                data.ubicacion?.trim() || null,
                data.notas?.trim() || null
            ]
        );
        return result?.insertId || 0;
    },

    async update(id: number, data: {
        nombre: string;
        categoria: 'frio' | 'tiempo';
        unidad_medida: string;
        stock_actual?: number;
        stock_minimo?: number;
        costo_unitario?: number;
        ubicacion?: string;
        notas?: string;
    }): Promise<boolean> {
        const result: any = await db.query(
            `UPDATE insumos_almacen
             SET nombre = ?, categoria = ?, unidad_medida = ?, stock_actual = ?,
                 stock_minimo = ?, costo_unitario = ?, ubicacion = ?, notas = ?,
                 fecha_actualizacion = CURRENT_TIMESTAMP
             WHERE id = ?`,
            [
                data.nombre.trim(),
                data.categoria,
                data.unidad_medida || 'unidades',
                data.stock_actual ?? 0,
                data.stock_minimo ?? 1,
                data.costo_unitario ?? 0,
                data.ubicacion?.trim() || null,
                data.notas?.trim() || null,
                id
            ]
        );
        return (result?.affectedRows ?? 0) > 0;
    },

    async delete(id: number): Promise<boolean> {
        const result: any = await db.query('DELETE FROM insumos_almacen WHERE id = ?', [id]);
        return (result?.affectedRows ?? 0) > 0;
    },

    async registrarMovimiento(id: number, tipo: 'entrada' | 'salida' | 'merma' | 'ajuste', cantidad: number, motivo?: string): Promise<boolean> {
        let sql = '';
        if (tipo === 'entrada') {
            sql = 'UPDATE insumos_almacen SET stock_actual = stock_actual + ?, fecha_actualizacion = CURRENT_TIMESTAMP WHERE id = ?';
        } else if (tipo === 'salida' || tipo === 'merma') {
            sql = 'UPDATE insumos_almacen SET stock_actual = MAX(0, stock_actual - ?), fecha_actualizacion = CURRENT_TIMESTAMP WHERE id = ?';
        } else if (tipo === 'ajuste') {
            sql = 'UPDATE insumos_almacen SET stock_actual = ?, fecha_actualizacion = CURRENT_TIMESTAMP WHERE id = ?';
        }

        const result: any = await db.query(sql, [cantidad, id]);
        const changed = (result?.affectedRows ?? 0) > 0 || (result?.changes ?? 0) > 0;
        if (!changed) {
            return false;
        }

        const motivoFinal = motivo || (
            tipo === 'entrada' ? 'Entrada (Compra)' :
            tipo === 'salida' ? 'Salida a cocina' :
            tipo === 'merma' ? 'Merma / Daño' :
            'Fijar conteo físico'
        );

        // Asegurar que la tabla exista e insertar el movimiento
        await db.query(`
            CREATE TABLE IF NOT EXISTS movimientos_almacen (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                insumo_id INTEGER NOT NULL,
                tipo_movimiento TEXT NOT NULL,
                cantidad REAL NOT NULL,
                motivo TEXT,
                fecha DATETIME DEFAULT CURRENT_TIMESTAMP
            )
        `).catch(() => {});

        await db.query(
            `INSERT INTO movimientos_almacen (insumo_id, tipo_movimiento, cantidad, motivo, fecha)
             VALUES (?, ?, ?, ?, CURRENT_TIMESTAMP)`,
            [id, tipo, cantidad, motivoFinal]
        );

        return true;
    }
};
