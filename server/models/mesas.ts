import db from '../config/db.js';
import { RowDataPacket, ResultSetHeader } from 'mysql2';

export const mesasModel = {
    async getAll() {
        const [rows] = await db.query<RowDataPacket[]>('SELECT * FROM mesas ORDER BY numero ASC');
        return rows;
    },

    async getById(id: number) {
        const [rows] = await db.query<RowDataPacket[]>('SELECT * FROM mesas WHERE id = ?', [id]);
        return rows.length > 0 ? rows[0] : null;
    },

    async create(numero: number, capacidad: number) {
        const [result] = await db.query<ResultSetHeader>(
            'INSERT INTO mesas (numero, capacidad) VALUES (?, ?)',
            [numero, capacidad]
        );
        return result.insertId;
    },

    async updateEstado(id: number, estado: string) {
        const [result] = await db.query<ResultSetHeader>(
            'UPDATE mesas SET estado = ? WHERE id = ?',
            [estado, id]
        );
        return result.affectedRows > 0;
    },

    async remove(id: number) {
        await db.query('DELETE FROM mesas WHERE id = ?', [id]);
    }
};
