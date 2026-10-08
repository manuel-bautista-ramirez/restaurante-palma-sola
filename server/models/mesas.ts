import db from '../config/db.js';
import { RowDataPacket, ResultSetHeader } from 'mysql2';

export const mesasModel = {
    async getAll() {
        const rows = await db.query<RowDataPacket[]>('SELECT * FROM mesas ORDER BY numero ASC');
        return rows;
    },

    async getById(id: number) {
        const rows = await db.query<RowDataPacket[]>('SELECT * FROM mesas WHERE id = ?', [id]);
        return rows.length > 0 ? rows[0] : null;
    },

    async create(numero: number, capacidad: number, zona?: string) {
        const result = await db.query<ResultSetHeader>(
            'INSERT INTO mesas (numero, capacidad, zona) VALUES (?, ?, ?)',
            [numero, capacidad, zona || null]
        );
        return result.insertId;
    },

    async update(id: number, numero?: number, capacidad?: number, zona?: string) {
        const updates: string[] = [];
        const values: any[] = [];

        if (numero !== undefined) {
            updates.push('numero = ?');
            values.push(numero);
        }
        if (capacidad !== undefined) {
            updates.push('capacidad = ?');
            values.push(capacidad);
        }
        if (zona !== undefined) {
            updates.push('zona = ?');
            values.push(zona || null);
        }

        if (updates.length === 0) return false;

        values.push(id);
        const result = await db.query<ResultSetHeader>(
            `UPDATE mesas SET ${updates.join(', ')} WHERE id = ?`,
            values
        );
        return result.affectedRows > 0;
    },

    async updateEstado(id: number, estado: string, clienteReserva?: string) {
        const updates: string[] = ['estado = ?'];
        const values: any[] = [estado];
        
        if (clienteReserva !== undefined) {
            updates.push('cliente_reserva = ?');
            values.push(clienteReserva || null);
        }
        
        values.push(id);
        const result = await db.query<ResultSetHeader>(
            `UPDATE mesas SET ${updates.join(', ')} WHERE id = ?`,
            values
        );
        return result.affectedRows > 0;
    },

    async remove(id: number) {
        await db.query('DELETE FROM mesas WHERE id = ?', [id]);
    }
};
