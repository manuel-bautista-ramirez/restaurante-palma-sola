import db, { type QueryWriteResult } from '../config/db.js';
import type {
    IAuthRepository,
    UserWithPassword,
    UserSession,
    UserEntity,
    UserListItem,
    DeleteUserResult
} from './interfaces/IAuthRepository.js';
import { ERROR_CODES } from '../constants/index.js';

/**
 * Repositorio portable de usuarios/ autenticación.
 * SQL estándar con `?` — compatible con SQLite y MySQL.
 */
export class AuthRepository implements IAuthRepository {
    async findUserByUsername(usuario: string): Promise<UserWithPassword | null> {
        const rows = await db.query<UserWithPassword[]>(
            'SELECT id, nombre, usuario, password_hash, rol, activo, foto_url FROM usuarios WHERE usuario = ?',
            [usuario]
        );
        return rows.length > 0 ? rows[0] : null;
    }

    async checkUserExists(usuario: string): Promise<boolean> {
        const rows = await db.query<{ id: number }[]>(
            'SELECT id FROM usuarios WHERE usuario = ?',
            [usuario]
        );
        return rows.length > 0;
    }

    async createUser(nombre: string, usuario: string, passwordHash: string, rol: string): Promise<number> {
        const result = await db.query<QueryWriteResult>(
            'INSERT INTO usuarios (nombre, usuario, password_hash, rol) VALUES (?, ?, ?, ?)',
            [nombre, usuario, passwordHash, rol]
        );
        return result.insertId;
    }

    // Versión ligera para verificación de token/sesión: no carga foto_url
    // (blob base64) en cada request autenticado.
    async getUserSessionById(id: number): Promise<UserSession | null> {
        const rows = await db.query<UserSession[]>(
            'SELECT id, nombre, usuario, rol, activo FROM usuarios WHERE id = ?',
            [id]
        );
        return rows.length > 0 ? rows[0] : null;
    }

    async getUserById(id: number): Promise<UserEntity | null> {
        const rows = await db.query<UserEntity[]>(
            'SELECT id, nombre, usuario, rol, activo, foto_url, fecha_creacion FROM usuarios WHERE id = ?',
            [id]
        );
        return rows.length > 0 ? rows[0] : null;
    }

    async getUserPhotoById(id: number): Promise<string | null> {
        const rows = await db.query<{ foto_url: string | null }[]>(
            'SELECT foto_url FROM usuarios WHERE id = ?',
            [id]
        );
        return rows.length > 0 ? rows[0]?.foto_url ?? null : null;
    }

    async updateUserName(id: number, nombre: string): Promise<boolean> {
        const result = await db.query<QueryWriteResult>(
            'UPDATE usuarios SET nombre = ? WHERE id = ?',
            [nombre, id]
        );
        return result.affectedRows > 0;
    }

    async updateUserPhoto(id: number, fotoUrl: string): Promise<boolean> {
        const result = await db.query<QueryWriteResult>(
            'UPDATE usuarios SET foto_url = ? WHERE id = ?',
            [fotoUrl, id]
        );
        return result.affectedRows > 0;
    }

    // No incluye foto_url (blob base64) para no cargar todas las fotos en memoria;
    // la foto se sirve bajo demanda desde GET /auth/users/:id/foto
    async listUsers(): Promise<UserListItem[]> {
        return db.query<UserListItem[]>(
            `SELECT id, nombre, usuario, rol, activo,
                    (foto_url IS NOT NULL AND foto_url != '') AS tiene_foto,
                    fecha_creacion
             FROM usuarios ORDER BY nombre ASC`
        );
    }

    async updateUser(id: number, nombre: string, rol: string, activo: boolean, passwordHash?: string): Promise<boolean> {
        const result = passwordHash
            ? await db.query<QueryWriteResult>(
                'UPDATE usuarios SET nombre = ?, rol = ?, activo = ?, password_hash = ? WHERE id = ?',
                [nombre, rol, activo ? 1 : 0, passwordHash, id]
            )
            : await db.query<QueryWriteResult>(
                'UPDATE usuarios SET nombre = ?, rol = ?, activo = ? WHERE id = ?',
                [nombre, rol, activo ? 1 : 0, id]
            );
        if (result.affectedRows > 0) return true;
        const rows = await db.query<{ id: number }[]>(
            'SELECT id FROM usuarios WHERE id = ?',
            [id]
        );
        return rows.length > 0;
    }

    async deleteUser(id: number): Promise<DeleteUserResult> {
        try {
            const result = await db.query<QueryWriteResult>(
                'DELETE FROM usuarios WHERE id = ?',
                [id]
            );
            return { success: (result?.affectedRows ?? 0) > 0, softDeleted: false };
        } catch (err: unknown) {
            // Si tiene registros históricos asociados (pedidos, pagos, etc.), desactivar cuenta
            const dbErr = err as { code?: string; message?: string };
            if (
                dbErr.code === ERROR_CODES.SQLITE_CONSTRAINT ||
                dbErr.code === ERROR_CODES.ER_ROW_IS_REFERENCED_2 ||
                dbErr.message?.includes('FOREIGN KEY') ||
                dbErr.message?.includes('constraint')
            ) {
                const result = await db.query<QueryWriteResult>(
                    'UPDATE usuarios SET activo = 0 WHERE id = ?',
                    [id]
                );
                return { success: (result?.affectedRows ?? 0) > 0, softDeleted: true };
            }
            throw err;
        }
    }
}
