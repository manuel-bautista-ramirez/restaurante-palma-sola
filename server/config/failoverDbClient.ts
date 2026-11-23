import type { DbClient, DbConnection } from './db.js';
import type { SqliteAdapter } from './sqliteAdapter.js';
import { createBackupDocument } from '../services/backup/document.js';
import { listStoredBackups, readStoredBackup } from '../services/backup/storage.js';
import { restoreBackupDocument } from '../services/backup.service.js';
import { MysqlBackupEngine } from '../services/backup/mysqlBackupEngine.js';
import { SqliteBackupEngine } from '../services/backup/sqliteBackupEngine.js';
import type { BackupDocument } from '../services/backup/types.js';
import { runSeeder } from '../database/seeder.js';
import { getEnv } from './env.js';

/**
 * FailoverDbClient — DbClient que envuelve varios motores y cambia
 * el activo en caliente cuando el actual deja de responder.
 *
 * Prioridad (menor número = más prioritario):
 *   MySQL -> MariaDB -> SQLite
 *
 * Sincronización de datos:
 *   - Cada BACKUP_INTERVAL_MIN minutos se guarda un snapshot .sql en disco.
 *   - Al promover un candidato se exportan los datos del engine saliente
 *     y se restauran en el nuevo (restore = DELETE + INSERT transaccional).
 *   - Si el engine saliente no responde, se usa el último snapshot en disco
 *     (pérdida máxima = intervalo de backup).
 *   - Al recuperarse un engine de mayor prioridad, se promueve de nuevo
 *     con sync completo: los datos escritos durante la caída viven en el
 *     engine activo y se vuelcan enteros al recuperado.
 */

export interface DbTarget {
    kind: 'mysql' | 'sqlite';
    label: string;
    priority: number;
    client: DbClient;
    adapter?: SqliteAdapter;
    port?: number;
}

const CONNECTION_ERROR_CODES = new Set([
    'ECONNREFUSED',
    'ECONNRESET',
    'ETIMEDOUT',
    'EPIPE',
    'ENOTFOUND',
    'EHOSTUNREACH',
    'PROTOCOL_CONNECTION_LOST',
    'PROTOCOL_SEQUENCE_TIMEOUT',
    'SQLITE_CANTOPEN',
    'SQLITE_IOERR',
]);

function isConnectionError(err: unknown): boolean {
    if (!err || typeof err !== 'object') return false;
    const code = (err as { code?: unknown }).code;
    if (typeof code === 'string' && CONNECTION_ERROR_CODES.has(code)) return true;
    const msg = err instanceof Error ? err.message : String(err);
    return /ECONNREFUSED|PROTOCOL_CONNECTION_LOST|Can'?t connect|Connection lost|SQLITE_CANTOPEN/i.test(msg);
}

function pingTimeout(ms: number): Promise<never> {
    return new Promise((_, reject) => setTimeout(() => reject(new Error('ping timeout')), ms));
}

export class FailoverDbClient implements DbClient {
    private activeIndex: number;
    private readonly targets: DbTarget[];
    private readonly onEngineChange?: (kind: 'mysql' | 'sqlite', label: string) => void;
    private switching = false;
    private failStreak = 0;
    private checkTimer?: NodeJS.Timeout;
    private backupTimer?: NodeJS.Timeout;

    constructor(targets: DbTarget[], active: DbTarget, onEngineChange?: (kind: 'mysql' | 'sqlite', label: string) => void) {
        this.targets = [...targets].sort((a, b) => a.priority - b.priority);
        this.activeIndex = Math.max(0, this.targets.indexOf(active));
        this.onEngineChange = onEngineChange;
    }

    private get active(): DbTarget {
        return this.targets[this.activeIndex];
    }

    get activeKind(): 'mysql' | 'sqlite' {
        return this.active.kind;
    }

    get activeLabel(): string {
        return this.active.label;
    }

    /** Adaptador SQLite crudo del engine activo (para el backup engine). */
    get activeAdapter(): SqliteAdapter | undefined {
        return this.active.adapter;
    }

    async query<T = unknown>(sql: string, params?: unknown[]): Promise<T> {
        try {
            return await this.active.client.query<T>(sql, params);
        } catch (err) {
            if (!isConnectionError(err)) throw err;
            await this.failover('query');
            return this.active.client.query<T>(sql, params);
        }
    }

    async getConnection(): Promise<DbConnection> {
        try {
            return await this.active.client.getConnection();
        } catch (err) {
            if (!isConnectionError(err)) throw err;
            await this.failover('conexion');
            return this.active.client.getConnection();
        }
    }

    // ==========================================
    // HEALTH MONITOR + AUTO-BACKUP
    // ==========================================

    start(): void {
        const checkMs = parseInt(getEnv('FAILOVER_CHECK_MS', '10000'), 10);
        const backupMin = parseInt(getEnv('BACKUP_INTERVAL_MIN', '5'), 10);

        this.checkTimer = setInterval(() => {
            void this.tick().catch((err) =>
                console.error('[DB] Error en health check:', err instanceof Error ? err.message : err),
            );
        }, checkMs);
        this.checkTimer.unref?.();

        this.backupTimer = setInterval(() => {
            void this.autoBackup().catch((err) =>
                console.warn('[DB] Respaldo automático falló:', err instanceof Error ? err.message : err),
            );
        }, backupMin * 60_000);
        this.backupTimer.unref?.();
    }

    stop(): void {
        if (this.checkTimer) clearInterval(this.checkTimer);
        if (this.backupTimer) clearInterval(this.backupTimer);
    }

    private async tick(): Promise<void> {
        if (this.switching) return;

        const alive = await this.ping(this.active);
        if (!alive) {
            this.failStreak++;
            // 2 fallos consecutivos (~20s) antes de cambiar de engine
            if (this.failStreak >= 2) {
                console.warn(`[DB] ${this.active.label} no responde (${this.failStreak} checks). Iniciando failover...`);
                await this.failover('salud');
            }
            return;
        }
        this.failStreak = 0;

        // Failback: promover el candidato sano de mayor prioridad
        for (const t of this.targets) {
            if (t === this.active || t.priority >= this.active.priority) break;
            if (await this.ping(t)) {
                console.log(`[DB] ${t.label} se recuperó. Failback con sincronización...`);
                try {
                    await this.promote(t, 'failback');
                } catch (err) {
                    console.error(`[DB] Failback a ${t.label} falló:`, err instanceof Error ? err.message : err);
                }
                return;
            }
        }
    }

    private async ping(target: DbTarget): Promise<boolean> {
        try {
            await Promise.race([
                target.client.query('SELECT 1'),
                pingTimeout(3000),
            ]);
            return true;
        } catch {
            return false;
        }
    }

    private async autoBackup(): Promise<void> {
        if (this.switching) return;
        try {
            const { saveBackupToDisk } = await import('../services/backup/storage.js');
            const info = await saveBackupToDisk('auto', 'respaldo automático failover');
            console.log(`[DB] Respaldo automático guardado: ${info.file}`);
        } catch (err) {
            console.warn('[DB] Respaldo automático falló:', err instanceof Error ? err.message : err);
        }
    }

    // ==========================================
    // FAILOVER / PROMOTION
    // ==========================================

    private async failover(reason: string): Promise<void> {
        if (this.switching) return;
        this.switching = true;
        try {
            for (const t of this.targets) {
                if (t === this.active) continue;
                if (!(await this.ping(t))) continue;
                try {
                    await this.promote(t, reason);
                    return;
                } catch (err) {
                    console.error(`[DB] No se pudo promover ${t.label}:`, err instanceof Error ? err.message : err);
                }
            }
            console.error('[DB] CRÍTICO: ningún motor de base de datos está disponible.');
        } finally {
            this.switching = false;
        }
    }

    /**
     * Cambia el engine activo hacia `target` sincronizando datos:
     * exporta el engine saliente (o último snapshot en disco) y lo
     * restaura completo en el target antes de activarlo.
     */
    private async promote(target: DbTarget, reason: string): Promise<void> {
        const outgoing = this.active;
        let doc: BackupDocument | null = null;

        try {
            doc = await createBackupDocument(`failover:${reason}`);
        } catch {
            doc = await this.latestDiskBackup();
        }

        if (doc) {
            try {
                await this.restoreInto(target, doc);
            } catch (err) {
                console.error(`[DB] Sync hacia ${target.label} falló:`, err instanceof Error ? err.message : err);
                throw err;
            }
        } else if (target.kind === 'sqlite') {
            // Sin datos que restaurar: asegurar seed mínimo para no dejar el sistema sin acceso
            await this.ensureSqliteSeeded(target);
        }

        this.activeIndex = this.targets.indexOf(target);
        this.onEngineChange?.(target.kind, target.label);
        console.log(`[DB] Motor activo: ${outgoing.label} -> ${target.label} (${reason})`);
    }

    private async latestDiskBackup(): Promise<BackupDocument | null> {
        try {
            const files = listStoredBackups();
            if (!files.length) return null;
            return readStoredBackup(files[0].file);
        } catch {
            return null;
        }
    }

    private restoreInto(target: DbTarget, doc: BackupDocument): Promise<unknown> {
        const engine =
            target.kind === 'sqlite'
                ? new SqliteBackupEngine(target.adapter)
                : new MysqlBackupEngine(target.client);
        return restoreBackupDocument(doc, engine);
    }

    private async ensureSqliteSeeded(target: DbTarget): Promise<void> {
        if (!target.adapter) return;
        try {
            const rows = await target.client.query<Array<{ count?: number | string }>>(
                'SELECT COUNT(*) as count FROM usuarios',
            );
            const count = Array.isArray(rows) ? Number(rows[0]?.count ?? 0) : 0;
            if (count === 0) await runSeeder(target.client);
        } catch {
            // Si ni siquiera se puede consultar, la promoción fallará en el siguiente paso
        }
    }
}
