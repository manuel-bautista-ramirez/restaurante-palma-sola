import { getBackupEngine } from './engine.js';
import { BackupError, type BackupDocument } from './types.js';
import { BACKUP_MESSAGES } from '../../constants/index.js';

export const BACKUP_FORMAT = 'palma-sola-backup';
export const BACKUP_VERSION = 1;

// ==========================================
// EXPORTAR
// ==========================================

export async function createBackupDocument(label?: string) {
  const engine = getBackupEngine();
  const tables = await engine.listTables();
  const data = await engine.exportTables(tables);

  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    createdAt: new Date().toISOString(),
    engine: engine.engineName,
    label: label?.slice(0, 80),
    tables: data,
  };
}

// ==========================================
// VALIDAR
// ==========================================

export function validateBackup(doc: unknown): asserts doc is BackupDocument {
  if (!doc || typeof doc !== 'object') throw new BackupError(BACKUP_MESSAGES.INVALID_FILE);

  const candidate = doc as Record<string, unknown>;

  if (candidate.format !== BACKUP_FORMAT) throw new BackupError(BACKUP_MESSAGES.WRONG_FORMAT);
  if (typeof candidate.version !== 'number' || candidate.version > BACKUP_VERSION) {
    throw new BackupError(BACKUP_MESSAGES.INCOMPATIBLE_VERSION);
  }

  const tables = candidate.tables;
  if (!tables || typeof tables !== 'object' || Array.isArray(tables)) {
    throw new BackupError(BACKUP_MESSAGES.NO_TABLES);
  }

  const tablesMap = tables as Record<string, unknown>;
  for (const [name, rows] of Object.entries(tablesMap)) {
    if (!Array.isArray(rows)) throw new BackupError(BACKUP_MESSAGES.DAMAGED_TABLE(name));
  }

  const usuarios = tablesMap.usuarios;
  if (!Array.isArray(usuarios) || usuarios.length === 0) {
    throw new BackupError(BACKUP_MESSAGES.NO_USERS);
  }
}

export function summarize(doc: BackupDocument) {
  const tables = Object.entries(doc.tables).map(([name, rows]) => ({ name, rows: rows.length }));
  return {
    createdAt: doc.createdAt,
    engine: doc.engine,
    label: doc.label,
    tables,
    totalRows: tables.reduce((acc, t) => acc + t.rows, 0),
  };
}
