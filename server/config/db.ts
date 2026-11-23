import mysql from 'mysql2/promise';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import type { TypeCastField } from 'mysql2';
import { SqliteAdapter } from './sqliteAdapter.js';
import { MysqlAdapter } from './mysqlAdapter.js';
import { initSqliteSchema } from '../database/sqliteSchema.js';
import { runSeeder } from '../database/seeder.js';
import { getEnv } from './env.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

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
let engineLabel = '';

const sqlitePath = () =>
    getEnv('SQLITE_FILE') ||
    join(__dirname, '..', 'database', 'dev_palma_sola.sqlite');

function createSqliteClient(): DbClient {
    const sqlite = new SqliteAdapter(sqlitePath());
    // Inicializar esquema SQLite automáticamente
    initSqliteSchema(sqlite.db);
    return sqlite;
}

function mysqlPoolConfig(port: number): mysql.PoolOptions {
    return {
        host: getEnv('DB_HOST', 'localhost'),
        port,
        user: getEnv('DB_USER', 'root'),
        password: getEnv('DB_PASSWORD'),
        database: getEnv('DB_NAME', 'restaurante_palma_sola'),
        waitForConnections: true,
        connectionLimit: 10,
        queueLimit: 0,
        charset: 'utf8mb4',
        // Timeout corto: solo se usa para probar candidatos al arrancar
        connectTimeout: 3000,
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
    };
}

interface DbCandidate {
    label: string;
    port: number;
}

/** Candidatos en orden de prioridad: MySQL primero, MariaDB después. */
function dbCandidates(): DbCandidate[] {
    return [
        { label: 'MySQL', port: parseInt(getEnv('DB_PORT', '3306'), 10) },
        { label: 'MariaDB', port: parseInt(getEnv('MARIADB_PORT', '3307'), 10) },
    ];
}

/**
 * Selecciona el motor de base de datos al arrancar:
 *   1. MySQL  (DB_PORT, default 3306)
 *   2. MariaDB (MARIADB_PORT, default 3307)
 *   3. SQLite (archivo local, siempre disponible)
 *
 * DB_CLIENT=sqlite fuerza SQLite sin intentar red.
 * Un candidato solo "gana" si acepta una conexión real.
 */
async function selectDatabase(): Promise<{ client: DbClient; sqlite: boolean; label: string }> {
    if (getEnv('DB_CLIENT') === 'sqlite') {
        return { client: createSqliteClient(), sqlite: true, label: `SQLite · ${sqlitePath()}` };
    }

    for (const candidate of dbCandidates()) {
        const adapter = new MysqlAdapter(mysqlPoolConfig(candidate.port));
        try {
            const conn = await adapter.getConnection();
            // Confirmar versión real del servidor (MariaDB también responde por mysql2)
            const rows = await conn.query<Array<{ v: string }>>('SELECT VERSION() AS v');
            conn.release();
            const version = rows[0]?.v ?? '';
            const actual = /maria/i.test(version) ? 'MariaDB' : 'MySQL';
            console.log(`Motor de base de datos detectado: ${actual} ${version} en puerto ${candidate.port}`);
            return { client: adapter, sqlite: false, label: `${actual} · ${version}` };
        } catch {
            // Candidato no disponible: probar el siguiente
        }
    }

    console.warn('No se encontró MySQL ni MariaDB disponibles. Usando SQLite local.');
    return { client: createSqliteClient(), sqlite: true, label: `SQLite · ${sqlitePath()}` };
}

const selected = await selectDatabase();
dbClient = selected.client;
isUsingSqlite = selected.sqlite;
engineLabel = selected.label;

// Verificar conexión al iniciar y sembrar datos si SQLite está vacío
export const checkConnection = async (): Promise<string> => {
    if (isUsingSqlite) {
        const path = sqlitePath();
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
            return `SQLite · ${path} · ${count} usuario(s)`;
        } catch (err) {
            const message = err instanceof Error ? err.message : String(err);
            console.error('Error al verificar base de datos SQLite:', message);
            return `SQLite · ${path} · error: ${message}`;
        }
    }

    const host = getEnv('DB_HOST', 'localhost');
    const user = getEnv('DB_USER', 'root');
    const label = `${engineLabel} · ${user}@${host}`;
    try {
        const conn = await dbClient.getConnection();
        conn.release();
        return label;
    } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        console.error('Error al conectar a la base de datos:', message);
        return `${label} · error: ${message}`;
    }
};

export const isSqlite = () => isUsingSqlite;

export default dbClient;
