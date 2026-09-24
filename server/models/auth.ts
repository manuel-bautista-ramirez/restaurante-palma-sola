import db from '../config/db.js';
import { RowDataPacket, ResultSetHeader } from 'mysql2';

export const authModel = {
    async findUserByUsername(usuario: string) {
        const rows = await db.query<RowDataPacket[]>(
            'SELECT id, nombre, usuario, password_hash, rol, activo FROM usuarios WHERE usuario = ?',
            [usuario]
        );
        return rows.length > 0 ? rows[0] : null;
    },

    async checkUserExists(usuario: string) {
        const rows = await db.query<RowDataPacket[]>(
            'SELECT id FROM usuarios WHERE usuario = ?',
            [usuario]
        );
        return rows.length > 0;
    },

    async createUser(nombre: string, usuario: string, passwordHash: string, rol: string) {
        const result = await db.query<ResultSetHeader>(
            'INSERT INTO usuarios (nombre, usuario, password_hash, rol) VALUES (?, ?, ?, ?)',
            [nombre, usuario, passwordHash, rol]
        );
        return result.insertId;
    },

    async getUserById(id: number) {
        const rows = await db.query<RowDataPacket[]>(
            'SELECT id, nombre, usuario, rol, activo, fecha_creacion FROM usuarios WHERE id = ?',
            [id]
        );
        return rows.length > 0 ? rows[0] : null;
    },

    async listUsers() {
        return db.query<RowDataPacket[]>(
            'SELECT id, nombre, usuario, rol, activo, fecha_creacion FROM usuarios ORDER BY nombre ASC'
        );
    },

    async updateUser(id: number, rol: string, activo: boolean) {
        const result = await db.query<ResultSetHeader>(
            'UPDATE usuarios SET rol = ?, activo = ? WHERE id = ?',
            [rol, activo ? 1 : 0, id]
        );
        return result.affectedRows > 0;
    }
};
