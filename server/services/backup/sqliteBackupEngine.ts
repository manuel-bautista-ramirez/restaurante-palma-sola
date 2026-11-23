import Database from 'better-sqlite3';
import db from '../../config/db.js';
import type { SqliteAdapter } from '../../config/sqliteAdapter.js';
import { BackupError, normalizeValue, type BackupEngine, type BackupRows } from './types.js';
import { BACKUP_MESSAGES } from '../../constants/index.js';

/**
 * Motor de respaldos para SQLite (better-sqlite3).
 * Encapsula todo lo específico de SQLite: PRAGMA, sqlite_master,
 * sqlite_sequence y transacciones síncronas.
 * Acepta un SqliteAdapter concreto para poder restaurar sobre un
 * candidato distinto del activo (failover).
 */
export class SqliteBackupEngine implements BackupEngine {
  readonly engineName = 'sqlite' as const;

  constructor(private readonly adapter?: SqliteAdapter) {}

  private get sqlite(): Database.Database {
    if (this.adapter) return this.adapter.db;
    // Fallback: el cliente activo de db.ts puede exponer el adaptador crudo
    const raw = (db as unknown as { activeAdapter?: SqliteAdapter }).activeAdapter;
    if (raw) return raw.db;
    return (db as unknown as { db: Database.Database }).db;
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
        data[t] = this.sqlite.prepare(`SELECT * FROM ${this.quoteIdent(t)}`).all() as Record<string, unknown>[];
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
          inserted += this.insertRows(t, source[t], columnsByTable[t]);
        }
        this.resetSequences(tableNames, columnsByTable);
        this.assertNoBrokenForeignKeys(sqlite);
      })();
    } finally {
      sqlite.pragma('foreign_keys = ON');
    }

    return inserted;
  }

  /** Inserta las filas de una tabla usando solo las columnas presentes en el respaldo. */
  private insertRows(table: string, rows: BackupRows[string] | undefined, cols: string[]): number {
    if (!rows?.length) return 0;
    const usable = cols.filter((c) => Object.prototype.hasOwnProperty.call(rows[0], c));
    if (!usable.length) return 0;

    const stmt = this.sqlite.prepare(
      `INSERT INTO ${this.quoteIdent(table)} (${usable.map((c) => this.quoteIdent(c)).join(', ')}) VALUES (${usable.map(() => '?').join(', ')})`
    );
    for (const row of rows) {
      stmt.run(usable.map((c) => normalizeValue(row[c])));
    }
    return rows.length;
  }

  /** Reinicia los autoincrementos de sqlite_sequence para que coincidan con los datos restaurados. */
  private resetSequences(tableNames: string[], columnsByTable: Record<string, string[]>): void {
    const sqlite = this.sqlite;
    const hasSeq = sqlite.prepare("SELECT name FROM sqlite_master WHERE name='sqlite_sequence'").get();
    if (!hasSeq) return;

    for (const t of tableNames) {
      sqlite.prepare('DELETE FROM sqlite_sequence WHERE name = ?').run(t);
      if (!columnsByTable[t].includes('id')) continue;
      const max = sqlite.prepare(`SELECT MAX(id) AS m FROM ${this.quoteIdent(t)}`).get() as { m: number | null };
      if (max?.m) sqlite.prepare('INSERT INTO sqlite_sequence (name, seq) VALUES (?, ?)').run(t, max.m);
    }
  }

  /** Lanza BackupError si quedan referencias rotas entre tablas tras la restauración. */
  private assertNoBrokenForeignKeys(sqlite: Database.Database): void {
    const fkErrors = sqlite.pragma('foreign_key_check') as unknown[];
    if (fkErrors.length) {
      throw new BackupError(BACKUP_MESSAGES.BROKEN_REFERENCES(fkErrors.length));
    }
  }
}
