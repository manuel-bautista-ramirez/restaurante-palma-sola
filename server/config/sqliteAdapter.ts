import Database from 'better-sqlite3';
import type { DbClient, DbConnection } from './db.js';

export interface SqliteQueryResultHeader {
  insertId: number;
  affectedRows: number;
  changes: number;
}

export class SqliteAdapter implements DbClient {
  public db: Database.Database;

  constructor(dbFilePath: string) {
    this.db = new Database(dbFilePath);
    this.db.pragma('foreign_keys = ON');
    // journal_mode DELETE: un solo archivo .sqlite, sin -wal/-shm
    this.db.pragma('journal_mode = DELETE');

    this.registerCompatibilityFunctions();
  }

  private registerCompatibilityFunctions() {
    const formatNow = () => {
      const d = new Date();
      const pad = (n: number) => n.toString().padStart(2, '0');
      return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}:${pad(d.getUTCSeconds())}`;
    };

    const formatCurdate = () => {
      const d = new Date();
      const pad = (n: number) => n.toString().padStart(2, '0');
      return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
    };

    // Funciones de fecha MySQL
    this.db.function('NOW', formatNow);
    this.db.function('now', formatNow);
    this.db.function('CURDATE', formatCurdate);
    this.db.function('curdate', formatCurdate);

    // Funciones matemáticas y lógicas MySQL
    const maxVarargs = (...args: unknown[]) => Math.max(...args.map(Number));
    const minVarargs = (...args: unknown[]) => Math.min(...args.map(Number));
    this.db.function('GREATEST', { varargs: true }, maxVarargs);
    this.db.function('greatest', { varargs: true }, maxVarargs);
    this.db.function('LEAST', { varargs: true }, minVarargs);
    this.db.function('least', { varargs: true }, minVarargs);

    // Concatenación
    const concatVarargs = (...args: unknown[]) => args.join('');
    this.db.function('CONCAT', { varargs: true }, concatVarargs);
    this.db.function('concat', { varargs: true }, concatVarargs);
  }

  private formatQueryAndParams(sql: string, params: unknown[] = []): { preparedSql: string; flatParams: unknown[] } {
    let preparedSql = sql;
    const flatParams: unknown[] = [];
    let paramIndex = 0;

    // Reemplazar ? cuando el parámetro asociado es un arreglo (ej: IN (?))
    preparedSql = preparedSql.replace(/\?/g, () => {
      if (paramIndex >= params.length) return '?';
      const val = params[paramIndex++];
      if (Array.isArray(val)) {
        if (val.length === 0) {
          flatParams.push(null);
          return '?';
        }
        flatParams.push(...val);
        return val.map(() => '?').join(', ');
      } else {
        flatParams.push(val === undefined ? null : val);
        return '?';
      }
    });

    // En caso de que queden más parámetros (por ejemplo si la query no tenía suficientes '?')
    while (paramIndex < params.length) {
      flatParams.push(params[paramIndex++]);
    }

    return { preparedSql, flatParams };
  }

  private mapSqliteError(err: unknown): Error {
    // Los errores de better-sqlite3 exponen `code` (SQLITE_CONSTRAINT_*).
    // Se muta el code para que el DatabaseErrorHandler lo mapee como ER_*.
    if (err && typeof err === 'object' && 'code' in err) {
      const e = err as { code?: string };
      if (e.code === 'SQLITE_CONSTRAINT_UNIQUE' || e.code === 'SQLITE_CONSTRAINT_PRIMARYKEY') {
        e.code = 'ER_DUP_ENTRY';
      } else if (e.code === 'SQLITE_CONSTRAINT_FOREIGNKEY') {
        e.code = 'ER_NO_REFERENCED_ROW_2';
      }
    }
    return err as Error;
  }

  async query<T = unknown>(sql: string, params: unknown[] = []): Promise<T> {
    try {
      const { preparedSql, flatParams } = this.formatQueryAndParams(sql, params);
      const trimmed = preparedSql.trim().toUpperCase();

      if (
        trimmed.startsWith('SELECT') ||
        trimmed.startsWith('PRAGMA') ||
        trimmed.startsWith('EXPLAIN') ||
        trimmed.startsWith('WITH')
      ) {
        const stmt = this.db.prepare(preparedSql);
        const rows = stmt.all(...flatParams);
        return rows as unknown as T;
      } else {
        const stmt = this.db.prepare(preparedSql);
        const info = stmt.run(...flatParams);
        const result: SqliteQueryResultHeader = {
          insertId: Number(info.lastInsertRowid),
          affectedRows: info.changes,
          changes: info.changes
        };
        return result as unknown as T;
      }
    } catch (err) {
      throw this.mapSqliteError(err);
    }
  }

  async getConnection(): Promise<DbConnection> {
    const self = this;
    let inTransaction = false;

    const rollbackIfActive = (contexto: string) => {
      if (!inTransaction) return;
      try {
        self.db.exec('ROLLBACK');
      } catch (rollbackErr) {
        console.error(`CRÍTICO: Falló ROLLBACK (${contexto}):`, rollbackErr);
      } finally {
        inTransaction = false;
      }
    };

    return {
      async query<T = unknown>(sql: string, params: unknown[] = []): Promise<T> {
        return await self.query<T>(sql, params);
      },
      async beginTransaction() {
        if (!inTransaction) {
          self.db.exec('BEGIN IMMEDIATE');
          inTransaction = true;
        }
      },
      async commit() {
        if (inTransaction) {
          self.db.exec('COMMIT');
          inTransaction = false;
        }
      },
      async rollback() {
        rollbackIfActive('explícito');
      },
      release() {
        rollbackIfActive('release');
      }
    };
  }
}
