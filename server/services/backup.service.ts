import { getBackupEngine } from './backup/engine.js';
import { validateBackup } from './backup/document.js';
import type { BackupDocument } from './backup/types.js';

// Re-exportar para compatibilidad con rutas que importan desde este módulo
export { BackupError } from './backup/types.js';
export type { BackupDocument, BackupFileInfo } from './backup/types.js';
export {
  BACKUP_FORMAT,
  BACKUP_VERSION,
  createBackupDocument,
  validateBackup,
  summarize,
} from './backup/document.js';
export {
  BACKUP_DIR,
  buildFileName,
  saveBackupToDisk,
  listStoredBackups,
  resolveStoredFile,
  readStoredBackup,
  deleteStoredBackup,
} from './backup/storage.js';
export { dumpToSql, dumpToStandaloneSql, parseSqlDump } from './backup/sqlDump.js';

/**
 * Servicio de respaldos lógicos de la base de datos.
 *
 * - Exporta todas las tablas de usuario a un volcado SQL portable (.sql);
 *   también acepta el formato JSON heredado al importar.
 * - Restaura un respaldo dentro de una transacción (todo o nada).
 * - Guarda copias en disco (server/database/backups) para restaurarlas después.
 * - Antes de cada restauración crea automáticamente un respaldo de seguridad.
 *
 * Responsabilidades delegadas:
 * - Documento (crear/validar/resumir): ./backup/document.ts
 * - Volcado SQL (generar/parsear): ./backup/sqlDump.ts
 * - Almacenamiento en disco: ./backup/storage.ts
 * - Motor por base de datos (SQLite/MySQL): ./backup/engine.ts
 */

// ==========================================
// RESTAURAR
// ==========================================

export async function restoreBackupDocument(doc: BackupDocument) {
  validateBackup(doc);

  const engine = getBackupEngine();
  const currentTables = await engine.listTables();
  const toRestore = currentTables.filter((t) => Object.prototype.hasOwnProperty.call(doc.tables, t));
  const skipped = Object.keys(doc.tables).filter((t) => !currentTables.includes(t));

  const columnsByTable: Record<string, string[]> = {};
  for (const t of toRestore) columnsByTable[t] = await engine.listColumns(t);

  const inserted = await engine.restoreTables(toRestore, doc.tables, columnsByTable);

  return { restoredTables: toRestore.length, skippedTables: skipped, insertedRows: inserted };
}
