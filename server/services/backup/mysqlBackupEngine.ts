import db from '../../config/db.js';
import { normalizeValue, type BackupEngine, type BackupRows } from './types.js';

/**
 * Motor de respaldos para MySQL/MariaDB (mysql2 pool).
 * Encapsula information_schema, FOREIGN_KEY_CHECKS y transacciones por conexión.
 */
export class MysqlBackupEngine implements BackupEngine {
  readonly engineName = 'mysql' as const;

  private quoteIdent(name: string): string {
    return `\`${name.replace(/`/g, '``')}\``;
  }

  async listTables(): Promise<string[]> {
    const rows = await (db as any).query(
      "SELECT TABLE_NAME AS name FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_TYPE = 'BASE TABLE' ORDER BY TABLE_NAME"
    );
    return (rows as { name: string }[]).map((r) => r.name);
  }

  async listColumns(table: string): Promise<string[]> {
    const rows = await (db as any).query(
      'SELECT COLUMN_NAME AS name FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? ORDER BY ORDINAL_POSITION',
      [table]
    );
    return (rows as { name: string }[]).map((r) => r.name);
  }

  async exportTables(tables: string[]): Promise<BackupRows> {
    const data: BackupRows = {};
    for (const t of tables) {
      data[t] = (await (db as any).query(`SELECT * FROM ${this.quoteIdent(t)}`)) as Record<string, unknown>[];
    }
    return data;
  }

  async restoreTables(
    tableNames: string[],
    source: BackupRows,
    columnsByTable: Record<string, string[]>
  ): Promise<number> {
    const conn = await (db as any).getConnection();
    let inserted = 0;
    try {
      await conn.query('SET FOREIGN_KEY_CHECKS = 0');
      await conn.beginTransaction();
      for (const t of tableNames) await conn.query(`DELETE FROM ${this.quoteIdent(t)}`);
      for (const t of tableNames) {
        const rows = source[t];
        if (!rows?.length) continue;
        const usable = columnsByTable[t].filter((c) => Object.prototype.hasOwnProperty.call(rows[0], c));
        if (!usable.length) continue;
        const sql = `INSERT INTO ${this.quoteIdent(t)} (${usable.map((c) => this.quoteIdent(c)).join(', ')}) VALUES (${usable.map(() => '?').join(', ')})`;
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

    return inserted;
  }
}
