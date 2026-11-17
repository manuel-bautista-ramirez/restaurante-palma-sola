import db from '../../config/db.js';
import { BackupError, normalizeValue, type BackupEngine, type BackupRows } from './types.js';

/**
 * Motor de respaldos para SQLite (better-sqlite3).
 * Encapsula todo lo específico de SQLite: PRAGMA, sqlite_master,
 * sqlite_sequence y transacciones síncronas.
 */
export class SqliteBackupEngine implements BackupEngine {
  readonly engineName = 'sqlite' as const;

  private get sqlite(): any {
    return (db as any).db;
  }

  private quoteIdent(name: string): string {
    return `"${name.replace(/"/g, '""')}"`;
  }

  async listTables(): Promise<string[]> {
    const rows = this.sqlite
      .prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name")
      .all() as { name: string }[];
    return rows.map((r) => r.name);
  }

  async listColumns(table: string): Promise<string[]> {
    const rows = this.sqlite.prepare(`PRAGMA table_info(${this.quoteIdent(table)})`).all() as { name: string }[];
    return rows.map((r) => r.name);
  }

  async exportTables(tables: string[]): Promise<BackupRows> {
    const data: BackupRows = {};
    // Lectura consistente: todas las tablas dentro de la misma transacción de lectura
    this.sqlite.transaction(() => {
      for (const t of tables) {
        data[t] = this.sqlite.prepare(`SELECT * FROM ${this.quoteIdent(t)}`).all();
      }
    })();
    return data;
  }

  async restoreTables(
    tableNames: string[],
    source: BackupRows,
    columnsByTable: Record<string, string[]>
  ): Promise<number> {
    const sqlite = this.sqlite;
    let inserted = 0;

    // foreign_keys no se puede cambiar dentro de una transacción
    sqlite.pragma('foreign_keys = OFF');
    try {
      sqlite.transaction(() => {
        for (const t of tableNames) {
          sqlite.prepare(`DELETE FROM ${this.quoteIdent(t)}`).run();
        }
        for (const t of tableNames) {
          const cols = columnsByTable[t];
          const rows = source[t];
          if (!rows?.length) continue;
          const usable = cols.filter((c) => Object.prototype.hasOwnProperty.call(rows[0], c));
          if (!usable.length) continue;
          const stmt = sqlite.prepare(
            `INSERT INTO ${this.quoteIdent(t)} (${usable.map((c) => this.quoteIdent(c)).join(', ')}) VALUES (${usable.map(() => '?').join(', ')})`
          );
          for (const row of rows) {
            stmt.run(usable.map((c) => normalizeValue(row[c])));
            inserted++;
          }
        }
        // Reiniciar autoincrementos para que coincidan con los datos restaurados
        const hasSeq = sqlite.prepare("SELECT name FROM sqlite_master WHERE name='sqlite_sequence'").get();
        if (hasSeq) {
          for (const t of tableNames) {
            sqlite.prepare('DELETE FROM sqlite_sequence WHERE name = ?').run(t);
            if (columnsByTable[t].includes('id')) {
              const max = sqlite.prepare(`SELECT MAX(id) AS m FROM ${this.quoteIdent(t)}`).get() as { m: number | null };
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

    return inserted;
  }
}
