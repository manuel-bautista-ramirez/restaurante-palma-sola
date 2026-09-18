import db from '../config/db.js';
import { RowDataPacket, ResultSetHeader } from 'mysql2';

export const productosModel = {
    async getAll(categoria_id?: number, area?: string) {
        let query = `
            SELECT p.*, c.nombre AS categoria_nombre,
                   COALESCE(i.existencia_actual, 0) AS stock
            FROM productos p
            JOIN categorias c ON p.categoria_id = c.id
            LEFT JOIN inventario i ON i.producto_id = p.id
        `;
        const params: any[] = [];
        const conditions: string[] = [];

        if (categoria_id) {
            conditions.push('p.categoria_id = ?');
            params.push(categoria_id);
        }

        if (area) {
            conditions.push('p.area = ?');
            params.push(area);
        }

        if (conditions.length > 0) {
            query += ' WHERE ' + conditions.join(' AND ');
        }

        query += ' ORDER BY c.id ASC, p.nombre ASC';

        const [rows] = await db.query<RowDataPacket[]>(query, params);
        return rows;
    },

    async getById(id: number) {
        const [rows] = await db.query<RowDataPacket[]>(`
            SELECT p.*, c.nombre AS categoria_nombre,
                   COALESCE(i.existencia_actual, 0) AS stock
            FROM productos p
            JOIN categorias c ON p.categoria_id = c.id
            LEFT JOIN inventario i ON i.producto_id = p.id
            WHERE p.id = ?
        `, [id]);
        return rows.length > 0 ? rows[0] : null;
    },

    async create(data: any) {
        const conn = await db.getConnection();
        try {
            await conn.beginTransaction();

            const [result] = await conn.query<ResultSetHeader>(
                `INSERT INTO productos (categoria_id, codigo, nombre, descripcion, precio, area, disponible)
                 VALUES (?, ?, ?, ?, ?, ?, TRUE)`,
                [data.categoria_id, data.codigo, data.nombre, data.descripcion || null, data.precio, data.area]
            );

            const productoId = result.insertId;

            await conn.query(
                'INSERT INTO inventario (producto_id, existencia_actual, existencia_minima) VALUES (?, ?, ?)',
                [productoId, data.existencia_inicial || 0, data.existencia_minima || 5]
            );

            await conn.commit();
            return productoId;
        } catch (err) {
            await conn.rollback();
            throw err;
        } finally {
            conn.release();
        }
    },

    async update(id: number, data: any) {
        const [result] = await db.query<ResultSetHeader>(
            `UPDATE productos
             SET categoria_id = COALESCE(?, categoria_id),
                 nombre = COALESCE(?, nombre),
                 descripcion = COALESCE(?, descripcion),
                 precio = COALESCE(?, precio),
                 area = COALESCE(?, area),
                 disponible = COALESCE(?, disponible)
             WHERE id = ?`,
            [data.categoria_id, data.nombre, data.descripcion, data.precio, data.area, data.disponible, id]
        );
        return result.affectedRows > 0;
    },

    async getCategorias() {
        const [rows] = await db.query<RowDataPacket[]>('SELECT * FROM categorias ORDER BY id ASC');
        return rows;
    }
};
