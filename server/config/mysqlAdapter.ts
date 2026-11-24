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
    // Conexiones del pool que ya tienen time_zone=UTC configurado.
    // SET SESSION persiste mientras la conexión viva en el pool.
    private utcConfigured = new WeakSet<PoolConnection>();

    constructor(config: mysql.PoolOptions) {
        this.pool = mysql.createPool(config);
    }

    /**
     * Alinea MySQL con SQLite: ambos deben devolver/escribir fechas en UTC.
     * SqliteAdapter registra NOW()/CURDATE() con getUTC*; aquí forzamos la
     * sesión a UTC para que NOW()/CURRENT_TIMESTAMP/CURDATE() coincidan.
     * Sin esto, MySQL devuelve hora local (UTC-6) y el cliente la interpreta
     * como UTC, produciendo un desfase de 6 horas en el KDS.
     */
    private async ensureUtc(conn: PoolConnection): Promise<void> {
        if (this.utcConfigured.has(conn)) return;
        await conn.query("SET time_zone = '+00:00'");
        this.utcConfigured.add(conn);
    }

    async query<T = unknown>(sql: string, params: unknown[] = []): Promise<T> {
        const conn = await this.pool.getConnection();
        try {
            await this.ensureUtc(conn);
            const [result] = await conn.query(sql, params);
            return normalizeResult(result) as T;
        } finally {
            conn.release();
        }
    }

    async getConnection(): Promise<DbConnection> {
        const conn = await this.pool.getConnection();
        await this.ensureUtc(conn);
        return new MysqlConnection(conn);
    }
}
