import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import type { TypeCastField } from 'mysql2';
import { SqliteAdapter } from './sqliteAdapter.js';
import { MysqlAdapter } from './mysqlAdapter.js';
import { initSqliteSchema } from '../database/sqliteSchema.js';
import { runSeeder } from '../database/seeder.js';
import { isProduction, getEnv } from './env.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const useSqlite =
    getEnv('DB_CLIENT') === 'sqlite' ||
    (!isProduction && getEnv('DB_CLIENT') !== 'mysql');

/** Resultado normalizado de INSERT/UPDATE/DELETE en ambos adaptadores. */
export interface QueryWriteResult {
    insertId: number;
    affectedRows: number;
    changes: number;
}

export interface DbConnection {
    query<T = unknown>(sql: string, params?: unknown[]): Promise<T>;
    beginTransaction(): Promise<void>;
    commit(): Promise<void>;
    rollback(): Promise<void>;
    release(): void | Promise<void>;
}

export interface DbClient {
    query<T = unknown>(sql: string, params?: unknown[]): Promise<T>;
    getConnection(): Promise<DbConnection>;
}

let dbClient: DbClient;
let isUsingSqlite = false;

if (useSqlite) {
    isUsingSqlite = true;
    const dbPath =
        getEnv('SQLITE_FILE') ||
        join(__dirname, '..', 'database', 'dev_palma_sola.sqlite');
    const sqlite = new SqliteAdapter(dbPath);
    // Inicializar esquema SQLite automáticamente
    initSqliteSchema(sqlite.db);
    dbClient = sqlite;
} else {
    dbClient = new MysqlAdapter({
        host: getEnv('DB_HOST', 'localhost'),
        port: parseInt(getEnv('DB_PORT', '3306'), 10),
        user: getEnv('DB_USER', 'root'),
        password: getEnv('DB_PASSWORD'),
        database: getEnv('DB_NAME', 'restaurante_palma_sola'),
        waitForConnections: true,
        connectionLimit: 10,
        queueLimit: 0,
        charset: 'utf8mb4',
        // DECIMAL llega como number (no string) y DATETIME como 'YYYY-MM-DD HH:MM:SS'
        // para que las respuestas JSON se vean igual que con SQLite
        decimalNumbers: true,
        dateStrings: true,
        // TINYINT(1) llega como 0/1 (no boolean) igual que en SQLite
        typeCast(field: TypeCastField, next: () => unknown): unknown {
            if (field.type === 'TINY' && field.length === 1) {
                const val = field.string();
                return val === null ? null : Number(val);
            }
            return next();
        },
    });
}

// Verificar conexión al iniciar y sembrar datos si SQLite está vacío
const checkSqliteConnection = async (): Promise<string> => {
    const dbPath =
        getEnv('SQLITE_FILE') ||
        join(__dirname, '..', 'database', 'dev_palma_sola.sqlite');
    try {
        // SqliteAdapter.query devuelve el array de rows directamente (no estilo MySQL [rows, fields])
        const rows = await dbClient.query<Array<{ count?: number | string }>>(
            'SELECT COUNT(*) as count FROM usuarios',
        );
        const count = Array.isArray(rows) ? Number(rows[0]?.count ?? 0) : 0;
        if (count === 0) {
            console.log(
                'Base de datos SQLite vacía. Inicializando datos de prueba...',
            );
            await runSeeder(dbClient);
        }
        return `SQLite · ${dbPath} · ${count} usuario(s)`;
    } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        console.error('Error al verificar base de datos SQLite:', message);
        return `SQLite · ${dbPath} · error: ${message}`;
    }
};

const checkMysqlConnection = async (): Promise<string> => {
    const host = getEnv('DB_HOST', 'localhost');
    const port = getEnv('DB_PORT', '3306');
    const name = getEnv('DB_NAME', 'restaurante_palma_sola');
    const user = getEnv('DB_USER', 'root');
    const label = `MySQL · ${user}@${host}:${port}/${name}`;
    try {
        const conn = await dbClient.getConnection();
        conn.release();
        return label;
    } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        console.error('Error al conectar a MySQL:', message);
        return `${label} · error: ${message}`;
    }
};

export const checkConnection = async (): Promise<string> => {
    return isUsingSqlite ? checkSqliteConnection() : checkMysqlConnection();
};

export const isSqlite = () => isUsingSqlite;

export default dbClient;
