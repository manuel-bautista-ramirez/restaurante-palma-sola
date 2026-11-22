import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { getBackupEngine } from './backup/engine.js';
import { getEnv } from '@/config/env';
import { BackupError, type BackupDocument, type BackupFileInfo } from './backup/types.js';
import { BACKUP_MESSAGES } from '../constants/index.js';

// Re-exportar para compatibilidad con rutas que importan desde este módulo
export { BackupError };
export type { BackupDocument, BackupFileInfo };

/**
 * Servicio de respaldos lógicos (JSON) de la base de datos.
 *
 * - Exporta todas las tablas de usuario a un único documento JSON portable.
 * - Restaura un respaldo dentro de una transacción (todo o nada).
 * - Guarda copias en disco (server/database/backups) para restaurarlas después.
 * - Antes de cada restauración crea automáticamente un respaldo de seguridad.
 *
 * Las operaciones específicas de cada motor de base de datos
 * están delegadas a BackupEngine (ver ./backup/).
 */

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const BACKUP_DIR = getEnv('BACKUP_DIR') || path.join(__dirname, '..', 'database', 'backups');
export const BACKUP_FORMAT = 'palma-sola-backup';
export const BACKUP_VERSION = 1;
const FILE_RE = /^[a-zA-Z0-9_.-]+\.json$/;

function ensureDir() {
  if (!fs.existsSync(BACKUP_DIR)) fs.mkdirSync(BACKUP_DIR, { recursive: true });
}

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

export function buildFileName(prefix = 'respaldo') {
  const d = new Date();
  const pad = (n: number) => n.toString().padStart(2, '0');
  const stamp = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}_${pad(d.getHours())}-${pad(d.getMinutes())}-${pad(d.getSeconds())}`;
  return `${prefix}_palma-sola_${stamp}.json`;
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

// ==========================================
// ALMACENAMIENTO EN DISCO
// ==========================================

export async function saveBackupToDisk(prefix = 'respaldo', label?: string): Promise<BackupFileInfo> {
  ensureDir();

  // 1. Crear el documento de respaldo en memoria
  const doc = await createBackupDocument(label);
  const file = buildFileName(prefix);
  const fullPath = path.join(BACKUP_DIR, file);

  // 2. Escribir el nuevo respaldo a disco
  fs.writeFileSync(fullPath, JSON.stringify(doc));

  // 3. Verificar que el archivo quedó correctamente escrito (existe y no está vacío)
  const stat = fs.statSync(fullPath);
  if (!fs.existsSync(fullPath) || stat.size === 0) {
    // Si algo falló al escribir, lanzar error sin tocar los respaldos anteriores
    try { fs.unlinkSync(fullPath); } catch { /* ignorar */ }
    throw new BackupError(BACKUP_MESSAGES.WRITE_FAILED, 500);
  }

  // 4. Solo después de confirmar que el nuevo respaldo está completo,
  //    eliminar los respaldos anteriores
  clearAllBackups(file);

  // 5. No crear archivo de metadatos - solo el archivo de backup principal
  const info = fileInfo(file, doc);
  return info;
}

function fileInfo(file: string, doc?: BackupDocument): BackupFileInfo {
  const full = path.join(BACKUP_DIR, file);
  const stat = fs.statSync(full);

  let parsed = doc;
  if (!parsed) {
    try {
      parsed = JSON.parse(fs.readFileSync(full, 'utf8'));
    } catch {
      parsed = undefined;
    }
  }
  const tables = parsed?.tables ? Object.values(parsed.tables) : [];
  return {
    file,
    size: stat.size,
    createdAt: parsed?.createdAt || stat.mtime.toISOString(),
    label: parsed?.label,
    tables: tables.length,
    rows: tables.reduce((acc, r) => acc + (Array.isArray(r) ? r.length : 0), 0),
  };
}

export function listStoredBackups(): BackupFileInfo[] {
  ensureDir();
  return fs
    .readdirSync(BACKUP_DIR)
    .filter((f) => FILE_RE.test(f))
    .map((f) => fileInfo(f))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function resolveStoredFile(file: string) {
  if (!FILE_RE.test(file)) throw new BackupError(BACKUP_MESSAGES.INVALID_FILENAME);
  const full = path.join(BACKUP_DIR, path.basename(file));
  if (!fs.existsSync(full)) throw new BackupError(BACKUP_MESSAGES.NOT_FOUND, 404);
  return full;
}

export function readStoredBackup(file: string): BackupDocument {
  const full = resolveStoredFile(file);
  try {
    return JSON.parse(fs.readFileSync(full, 'utf8'));
  } catch {
    throw new BackupError(BACKUP_MESSAGES.DAMAGED_FILE);
  }
}

export function deleteStoredBackup(file: string) {
  fs.unlinkSync(resolveStoredFile(file));
}

/**
 * Elimina todos los respaldos del directorio,
 * exceptuando el archivo recién creado (excludeFile) para no borrarlo accidentalmente.
 * Solo se llama DESPUÉS de verificar que el nuevo respaldo quedó completo en disco.
 * Borra todos los archivos del directorio, no solo los que cumplen el patrón JSON.
 */
function clearAllBackups(excludeFile?: string) {
  ensureDir();
  const allFiles = fs.readdirSync(BACKUP_DIR);
  for (const file of allFiles) {
    // Proteger el archivo recién creado
    if (excludeFile && file === excludeFile) continue;
    // Proteger archivos que no son de backup (README, etc.)
    if (file === 'README.md' || file === '.gitkeep') continue;

    const fullPath = path.join(BACKUP_DIR, file);
    try {
      if (fs.statSync(fullPath).isFile()) {
        fs.unlinkSync(fullPath);
      }
    } catch {
      /* ignorar archivos que ya no existan o no se puedan borrar */
    }
  }
}
