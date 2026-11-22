import mysql from 'mysql2/promise';

/**
 * Destino MySQL/MariaDB.
 * Responsabilidad única: conexión, introspección de columnas e inserción masiva.
 */
export class MysqlMigrationTarget {
    constructor(config) {
        this.pool = mysql.createPool({
            host: config.host,
            port: config.port,
            user: config.user,
            password: config.password,
            database: config.database,
            charset: 'utf8mb4',
        });
    }

    static fromEnv() {
        return new MysqlMigrationTarget({
            host: process.env.DB_HOST || 'localhost',
            port: parseInt(process.env.DB_PORT || '3306'),
            user: process.env.DB_USER || 'root',
            password: process.env.DB_PASSWORD || '',
            database: process.env.DB_NAME || 'restaurante_palma_sola',
        });
    }

    async getColumns(table) {
        const [rows] = await this.pool.query(
            'SELECT COLUMN_NAME AS name FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? ORDER BY ORDINAL_POSITION',
            [table]
        );
        return rows.map((r) => r.name);
    }

    async withTransaction(fn) {
        const conn = await this.pool.getConnection();
        try {
            await conn.query('SET FOREIGN_KEY_CHECKS = 0');
            await conn.beginTransaction();
            const result = await fn(conn);
            await conn.commit();
            return result;
        } catch (err) {
            await conn.rollback();
            throw err;
        } finally {
            await conn.query('SET FOREIGN_KEY_CHECKS = 1').catch(() => {});
            conn.release();
        }
    }

    /** Limpia la tabla y reinserta las filas (migración re-ejecutable). */
    async replaceRows(conn, table, columns, rows, normalize) {
        await conn.query(`DELETE FROM ${table}`);
        const placeholders = columns.map(() => '?').join(', ');
        const sql = `INSERT INTO ${table} (${columns.map((c) => `\`${c}\``).join(', ')}) VALUES (${placeholders})`;
        for (const row of rows) {
            await conn.query(sql, columns.map((c) => normalize(row[c])));
        }
    }

    async close() {
        await this.pool.end();
    }
}
