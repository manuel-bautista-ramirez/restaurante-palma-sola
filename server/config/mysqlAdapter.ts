import mysql from 'mysql2/promise';
import type { Pool, PoolConnection, ResultSetHeader, RowDataPacket } from 'mysql2/promise';
import type { DbClient, DbConnection } from './db.js';

// Normaliza los resultados de mysql2 al mismo contrato que SqliteAdapter:
//   SELECT  -> array de rows
//   INSERT/UPDATE/DELETE -> { insertId, affectedRows, changes }
// Así todo el código (models, services, controllers) funciona igual en ambos motores.
const normalizeResult = (result: unknown) => {
    if (Array.isArray(result)) {
        return result as RowDataPacket[];
    }
    const header = result as ResultSetHeader;
    return {
        insertId: Number(header.insertId ?? 0),
        affectedRows: Number(header.affectedRows ?? 0),
        changes: Number(header.affectedRows ?? 0)
    };
};

class MysqlConnection implements DbConnection {
    constructor(private conn: PoolConnection) {}

    async query<T = unknown>(sql: string, params?: unknown[]): Promise<T> {
        const [result] = await this.conn.query(sql, params ?? []);
        return normalizeResult(result) as T;
    }

    async beginTransaction(): Promise<void> {
        await this.conn.beginTransaction();
    }

    async commit(): Promise<void> {
        await this.conn.commit();
    }

    async rollback(): Promise<void> {
        await this.conn.rollback();
    }

    release(): void {
        this.conn.release();
    }
}

export class MysqlAdapter implements DbClient {
    private pool: Pool;

    constructor(config: mysql.PoolOptions) {
        this.pool = mysql.createPool(config);
    }

    async query<T = unknown>(sql: string, params: unknown[] = []): Promise<T> {
        const [result] = await this.pool.query(sql, params);
        return normalizeResult(result) as T;
    }

    async getConnection(): Promise<DbConnection> {
        const conn = await this.pool.getConnection();
        return new MysqlConnection(conn);
    }
}
