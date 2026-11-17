import * as dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { SqliteAdapter } from './sqliteAdapter.js';
import { MysqlAdapter } from './mysqlAdapter.js';
import { initSqliteSchema } from '../database/sqliteSchema.js';
import { runSeeder } from '../database/seeder.js';

// Load .env from root
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
dotenv.config({ path: join(__dirname, '..', '..', '.env') });

const isProduction = process.env.NODE_ENV === 'production';
const useSqlite = process.env.DB_CLIENT === 'sqlite' || (!isProduction && process.env.DB_CLIENT !== 'mysql');

export interface DbConnection {
    query<T = any>(sql: string, params?: any): Promise<T>;
    beginTransaction(): Promise<void>;
    commit(): Promise<void>;
    rollback(): Promise<void>;
    release(): void | Promise<void>;
    [key: string]: any;
}

export interface DbClient {
    query<T = any>(sql: string, params?: any): Promise<any>;
    getConnection(): Promise<DbConnection>;
    [key: string]: any;
}

let dbClient: DbClient;
let isUsingSqlite = false;

if (useSqlite) {
    isUsingSqlite = true;
    const dbPath = process.env.SQLITE_FILE || join(__dirname, '..', 'database', 'dev_palma_sola.sqlite');
    const sqlite = new SqliteAdapter(dbPath);
    // Inicializar esquema SQLite automáticamente
    initSqliteSchema(sqlite.db);
    dbClient = sqlite;
} else {
    dbClient = new MysqlAdapter({
        host: process.env.DB_HOST || 'localhost',
        port: parseInt(process.env.DB_PORT || '3306'),
        user: process.env.DB_USER || 'root',
        password: process.env.DB_PASSWORD || '',
        database: process.env.DB_NAME || 'restaurante_palma_sola',
        waitForConnections: true,
        connectionLimit: 10,
        queueLimit: 0,
        charset: 'utf8mb4',
        // DECIMAL llega como number (no string) y DATETIME como 'YYYY-MM-DD HH:MM:SS'
        // para que las respuestas JSON se vean igual que con SQLite
        decimalNumbers: true,
        dateStrings: true,
        // TINYINT(1) llega como 0/1 (no boolean) igual que en SQLite
        typeCast(field: any, next: any) {
            if (field.type === 'TINY' && field.length === 1) {
                const val = field.string();
                return val === null ? null : Number(val);
            }
            return next();
        }
    });
}

// Verificar conexión al iniciar y sembrar datos si SQLite está vacío
export const checkConnection = async (): Promise<string> => {
    if (isUsingSqlite) {
        const dbPath = process.env.SQLITE_FILE || join(__dirname, '..', 'database', 'dev_palma_sola.sqlite');
        try {
            // SqliteAdapter.query devuelve el array de rows directamente (no estilo MySQL [rows, fields])
            const rows: any = await dbClient.query('SELECT COUNT(*) as count FROM usuarios');
            const count = Array.isArray(rows) ? Number(rows[0]?.count ?? 0) : 0;
            if (count === 0) {
                console.log('  📦 Base de datos SQLite vacía. Inicializando datos de prueba...');
                await runSeeder(dbClient);
            }
            return `SQLite · ${dbPath} · ${count} usuario(s)`;
        } catch (err: any) {
            console.error('❌ Error al verificar base de datos SQLite:', err.message);
            return `SQLite · ${dbPath} · ⚠️  error: ${err.message}`;
        }
    } else {
        const host = process.env.DB_HOST || 'localhost';
        const port = process.env.DB_PORT || '3306';
        const name = process.env.DB_NAME || 'restaurante_palma_sola';
        const user = process.env.DB_USER || 'root';
        try {
            const conn = await dbClient.getConnection();
            conn.release();
            return `MySQL · ${user}@${host}:${port}/${name}`;
        } catch (err: any) {
            console.error('❌ Error al conectar a MySQL:', err.message);
            return `MySQL · ${user}@${host}:${port}/${name} · ⚠️  error: ${err.message}`;
        }
    }
};

export const isSqlite = () => isUsingSqlite;

export default dbClient;
