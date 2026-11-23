import mysql from 'mysql2/promise';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import type { TypeCastField } from 'mysql2';
import { SqliteAdapter } from './sqliteAdapter.js';
import { MysqlAdapter } from './mysqlAdapter.js';
import { FailoverDbClient, type DbTarget } from './failoverDbClient.js';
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

let failoverClient!: FailoverDbClient;

const sqlitePath = () =>
    getEnv('SQLITE_FILE') ||
    join(__dirname, '..', 'database', 'dev_palma_sola.sqlite');

function createSqliteTarget(): DbTarget {
    const adapter = new SqliteAdapter(sqlitePath());
    // Inicializar esquema SQLite automáticamente
    initSqliteSchema(adapter.db);
    return {
        kind: 'sqlite',
        label: `SQLite · ${sqlitePath()}`,
        priority: 30,
        client: adapter,
        adapter,
    };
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
    priority: number;
}

/** Candidatos en orden de prioridad: MySQL primero, MariaDB después. */
function dbCandidates(): DbCandidate[] {
    return [
        { label: 'MySQL', port: parseInt(getEnv('DB_PORT', '3306'), 10), priority: 10 },
        { label: 'MariaDB', port: parseInt(getEnv('MARIADB_PORT', '3307'), 10), priority: 20 },
    ];
}

function createMysqlTarget(candidate: DbCandidate): DbTarget {
    return {
        kind: 'mysql',
        label: `${candidate.label} :${candidate.port}`,
        priority: candidate.priority,
        port: candidate.port,
        client: new MysqlAdapter(mysqlPoolConfig(candidate.port)),
    };
}

async function pingTarget(target: DbTarget): Promise<string | null> {
    try {
        const conn = await target.client.getConnection();
        const rows = await conn.query<Array<{ v: string }>>('SELECT VERSION() AS v');
        conn.release();
        return rows[0]?.v ?? '';
    } catch {
        return null;
    }
}

/**
 * Selecciona el motor inicial y arma el FailoverDbClient con todos
 * los candidatos: MySQL -> MariaDB -> SQLite.
 *
 * DB_CLIENT=sqlite fuerza SQLite sin intentar red ni failover.
 */
async function bootstrapDatabase(): Promise<void> {
    const sqliteTarget = createSqliteTarget();

    if (getEnv('DB_CLIENT') === 'sqlite') {
        failoverClient = new FailoverDbClient([sqliteTarget], sqliteTarget);
        failoverClient.start();
        return;
    }

    const targets: DbTarget[] = dbCandidates().map(createMysqlTarget);
    targets.push(sqliteTarget);

    let active = sqliteTarget;
    for (const target of targets) {
        const version = await pingTarget(target);
        if (version === null) continue;
        if (target.kind === 'mysql' && target.port !== undefined) {
            const actual = /maria/i.test(version) ? 'MariaDB' : 'MySQL';
            target.label = `${actual} ${version} · :${target.port}`;
            console.log(`Motor de base de datos detectado: ${target.label}`);
        }
        active = target;
        break;
    }

    if (active === sqliteTarget) {
        console.warn('No se encontró MySQL ni MariaDB disponibles. Usando SQLite local (failover activo).');
    }

    failoverClient = new FailoverDbClient(targets, active);
    failoverClient.start();
}

await bootstrapDatabase();

// Verificar conexión al iniciar y sembrar datos si SQLite está vacío
export const checkConnection = async (): Promise<string> => {
    if (isSqlite()) {
        const path = sqlitePath();
        try {
            // SqliteAdapter.query devuelve el array de rows directamente (no estilo MySQL [rows, fields])
            const rows = await failoverClient.query<Array<{ count?: number | string }>>(
                'SELECT COUNT(*) as count FROM usuarios',
            );
            const count = Array.isArray(rows) ? Number(rows[0]?.count ?? 0) : 0;
            if (count === 0) {
                console.log(
                    'Base de datos SQLite vacía. Inicializando datos de prueba...',
                );
                await runSeeder(failoverClient);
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
    const label = `${failoverClient.activeLabel} · ${user}@${host}`;
    try {
        const conn = await failoverClient.getConnection();
        conn.release();
        return label;
    } catch (err) {
        const message = err instanceof Error ? err.message : String(err);
        console.error('Error al conectar a la base de datos:', message);
        return `${label} · error: ${message}`;
    }
};

export const isSqlite = () => failoverClient.activeKind === 'sqlite';

/** Adaptador SQLite crudo del engine activo (usado por el backup engine). */
export const getActiveSqliteAdapter = () => failoverClient.activeAdapter;

export default failoverClient;
