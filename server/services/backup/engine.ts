import { isSqlite, getActiveSqliteAdapter } from '../../config/db.js';
import { MysqlBackupEngine } from './mysqlBackupEngine.js';
import { SqliteBackupEngine } from './sqliteBackupEngine.js';
import type { BackupEngine } from './types.js';

/**
 * Factory del motor de respaldos.
 * Se construye en cada llamada (sin caché) para reflejar el motor
 * activo en cada momento — con failover el engine puede cambiar
 * en caliente entre sqlite y mysql.
 *
 * Para restaurar sobre un candidato específico (failover),
 * construir el engine directamente con su cliente:
 *   new MysqlBackupEngine(client)  /  new SqliteBackupEngine(adapter)
 */
export function getBackupEngine(): BackupEngine {
  if (isSqlite()) {
    const adapter = getActiveSqliteAdapter();
    return adapter ? new SqliteBackupEngine(adapter) : new SqliteBackupEngine();
  }
  return new MysqlBackupEngine();
}
