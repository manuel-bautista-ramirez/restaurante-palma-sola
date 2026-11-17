import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import db, { isSqlite } from '../config/db.js';

/**
 * Servicio de respaldos lógicos (JSON) de la base de datos.
 *
 * - Exporta todas las tablas de usuario a un único documento JSON portable.
 * - Restaura un respaldo dentro de una transacción (todo o nada).
 * - Guarda copias en disco (server/database/backups) para restaurarlas después.
 * - Antes de cada restauración crea automáticamente un respaldo de seguridad.
 */

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const BACKUP_DIR = process.env.BACKUP_DIR || path.join(__dirname, '..', 'database', 'backups');
export const BACKUP_FORMAT = 'palma-sola-backup';
export const BACKUP_VERSION = 1;
const FILE_RE = /^[a-zA-Z0-9_.-]+\.json$/;

export interface BackupDocument {
  format: typeof BACKUP_FORMAT;
  version: number;
  createdAt: string;
  engine: 'sqlite' | 'mysql';
  label?: string;
  tables: Record<string, Record<string, unknown>[]>;
}

export interface BackupFileInfo {
  file: string;
  size: number;
  createdAt: string;
  label?: string;
  tables: number;
  rows: number;
}

export class BackupError extends Error {
  constructor(message: string, public statusCode = 400) {
    super(message);
  }
}

const quoteIdent = (name: string) => (isSqlite() ? `"${name.replace(/"/g, '""')}"` : `\`${name.replace(/`/g, '``')}\``);

function ensureDir() {
  if (!fs.existsSync(BACKUP_DIR)) fs.mkdirSync(BACKUP_DIR, { recursive: true });
}

// ==========================================
// INTROSPECCIÓN
// ==========================================

async function listTables(): Promise<string[]> {
  if (isSqlite()) {
    const rows = (db as any).db
      .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name")
      .all() as { name: string }[];
    return rows.map((r) => r.name);
  }
  const rows = await (db as any).query(
    "SELECT TABLE_NAME AS name FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_TYPE = 'BASE TABLE' ORDER BY TABLE_NAME"
  );
  return (rows as { name: string }[]).map((r) => r.name);
}

async function listColumns(table: string): Promise<string[]> {
  if (isSqlite()) {
    const rows = (db as any).db.prepare(`PRAGMA table_info(${quoteIdent(table)})`).all() as { name: string }[];
    return rows.map((r) => r.name);
  }
  const rows = await (db as any).query(
    'SELECT COLUMN_NAME AS name FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? ORDER BY ORDINAL_POSITION',
    [table]
  );
  return (rows as { name: string }[]).map((r) => r.name);
}

// ==========================================
// EXPORTAR
// ==========================================

export async function createBackupDocument(label?: string): Promise<BackupDocument> {
  const tables = await listTables();
  const data: Record<string, Record<string, unknown>[]> = {};

  if (isSqlite()) {
    const sqlite = (db as any).db;
    // Lectura consistente: todas las tablas dentro de la misma transacción de lectura
    sqlite.transaction(() => {
      for (const t of tables) {
        data[t] = sqlite.prepare(`SELECT * FROM ${quoteIdent(t)}`).all();
      }
    })();
  } else {
    for (const t of tables) {
      const rows = await (db as any).query(`SELECT * FROM ${quoteIdent(t)}`);
      data[t] = rows as Record<string, unknown>[];
    }
  }

  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    createdAt: new Date().toISOString(),
    engine: isSqlite() ? 'sqlite' : 'mysql',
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

export function validateBackup(doc: any): asserts doc is BackupDocument {
  if (!doc || typeof doc !== 'object') throw new BackupError('El archivo no es un respaldo válido.');
  if (doc.format !== BACKUP_FORMAT) throw new BackupError('El archivo no corresponde a un respaldo de La Palma Sola.');
  if (typeof doc.version !== 'number' || doc.version > BACKUP_VERSION) {
    throw new BackupError('La versión del respaldo no es compatible con este sistema.');
  }
  if (!doc.tables || typeof doc.tables !== 'object' || Array.isArray(doc.tables)) {
    throw new BackupError('El respaldo no contiene tablas.');
  }
  for (const [name, rows] of Object.entries(doc.tables)) {
    if (!Array.isArray(rows)) throw new BackupError(`La tabla "${name}" del respaldo está dañada.`);
  }
  if (!Array.isArray(doc.tables.usuarios) || doc.tables.usuarios.length === 0) {
    throw new BackupError('El respaldo no contiene usuarios; restaurarlo dejaría el sistema sin acceso.');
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

  const currentTables = await listTables();
  const toRestore = currentTables.filter((t) => Object.prototype.hasOwnProperty.call(doc.tables, t));
  const skipped = Object.keys(doc.tables).filter((t) => !currentTables.includes(t));

  const columnsByTable: Record<string, string[]> = {};
  for (const t of toRestore) columnsByTable[t] = await listColumns(t);

  let inserted = 0;

  if (isSqlite()) {
    const sqlite = (db as any).db;
    // foreign_keys no se puede cambiar dentro de una transacción
    sqlite.pragma('foreign_keys = OFF');
    try {
      sqlite.transaction(() => {
        for (const t of toRestore) {
          sqlite.prepare(`DELETE FROM ${quoteIdent(t)}`).run();
        }
        for (const t of toRestore) {
          const cols = columnsByTable[t];
          const rows = doc.tables[t];
          if (!rows.length) continue;
          const usable = cols.filter((c) => Object.prototype.hasOwnProperty.call(rows[0], c));
          if (!usable.length) continue;
          const stmt = sqlite.prepare(
            `INSERT INTO ${quoteIdent(t)} (${usable.map(quoteIdent).join(', ')}) VALUES (${usable.map(() => '?').join(', ')})`
          );
          for (const row of rows) {
            stmt.run(usable.map((c) => normalizeValue(row[c])));
            inserted++;
          }
        }
        // Reiniciar autoincrementos para que coincidan con los datos restaurados
        const hasSeq = sqlite.prepare("SELECT name FROM sqlite_master WHERE name='sqlite_sequence'").get();
        if (hasSeq) {
          for (const t of toRestore) {
            sqlite.prepare('DELETE FROM sqlite_sequence WHERE name = ?').run(t);
            if (columnsByTable[t].includes('id')) {
              const max = sqlite.prepare(`SELECT MAX(id) AS m FROM ${quoteIdent(t)}`).get() as { m: number | null };
              if (max?.m) sqlite.prepare('INSERT INTO sqlite_sequence (name, seq) VALUES (?, ?)').run(t, max.m);
            }
          }
        }
        const fkErrors = sqlite.pragma('foreign_key_check') as unknown[];
        if (fkErrors.length) {
          throw new BackupError(`El respaldo tiene ${fkErrors.length} referencia(s) rotas entre tablas. No se aplicó ningún cambio.`);
        }
      })();
    } finally {
      sqlite.pragma('foreign_keys = ON');
    }
  } else {
    const conn = await (db as any).getConnection();
    try {
      await conn.query('SET FOREIGN_KEY_CHECKS = 0');
      await conn.beginTransaction();
      for (const t of toRestore) await conn.query(`DELETE FROM ${quoteIdent(t)}`);
      for (const t of toRestore) {
        const rows = doc.tables[t];
        if (!rows.length) continue;
        const usable = columnsByTable[t].filter((c) => Object.prototype.hasOwnProperty.call(rows[0], c));
        if (!usable.length) continue;
        const sql = `INSERT INTO ${quoteIdent(t)} (${usable.map(quoteIdent).join(', ')}) VALUES (${usable.map(() => '?').join(', ')})`;
        for (const row of rows) {
          await conn.query(sql, usable.map((c) => normalizeValue(row[c])));
          inserted++;
        }
      }
      await conn.commit();
    } catch (err) {
      await conn.rollback();
      throw err;
    } finally {
      await conn.query('SET FOREIGN_KEY_CHECKS = 1').catch(() => {});
      conn.release();
    }
  }

  return { restoredTables: toRestore.length, skippedTables: skipped, insertedRows: inserted };
}

function normalizeValue(v: unknown) {
  if (v === undefined) return null;
  if (typeof v === 'boolean') return v ? 1 : 0;
  if (v !== null && typeof v === 'object') return JSON.stringify(v);
  return v;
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
    throw new BackupError('El respaldo no se pudo escribir correctamente en disco.', 500);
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
  if (!FILE_RE.test(file)) throw new BackupError('Nombre de archivo inválido.');
  const full = path.join(BACKUP_DIR, path.basename(file));
  if (!fs.existsSync(full)) throw new BackupError('El respaldo no existe.', 404);
  return full;
}

export function readStoredBackup(file: string): BackupDocument {
  const full = resolveStoredFile(file);
  try {
    return JSON.parse(fs.readFileSync(full, 'utf8'));
  } catch {
    throw new BackupError('El archivo de respaldo está dañado.');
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
