import { isSqlite } from '../../config/db.js';
import { MysqlBackupEngine } from './mysqlBackupEngine.js';
import { SqliteBackupEngine } from './sqliteBackupEngine.js';
import type { BackupEngine } from './types.js';

/**
 * Factory del motor de respaldos.
 * Único punto que conoce qué motor de BD está activo;
 * para agregar un motor nuevo solo se añade una clase
 * que implemente BackupEngine y una línea aquí (Open/Closed).
 */
let engine: BackupEngine | null = null;

export function getBackupEngine(): BackupEngine {
  if (!engine) {
    engine = isSqlite() ? new SqliteBackupEngine() : new MysqlBackupEngine();
  }
  return engine;
}
