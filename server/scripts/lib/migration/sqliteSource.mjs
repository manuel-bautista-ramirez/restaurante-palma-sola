import Database from 'better-sqlite3';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));

/**
 * Fuente de datos SQLite (solo lectura).
 * Responsabilidad única: leer tablas/columnas/filas del archivo de desarrollo.
 */
export class SqliteMigrationSource {
    constructor(dbFilePath) {
        this.db = new Database(dbFilePath, { readonly: true });
        this.db.pragma('journal_mode = WAL');
    }

    getColumns(table) {
        return this.db.prepare(`PRAGMA table_info(${table})`).all().map((c) => c.name);
    }

    getRows(table, columns) {
        const colList = columns.map((c) => `"${c}"`).join(', ');
        return this.db.prepare(`SELECT ${colList} FROM ${table}`).all();
    }

    close() {
        this.db.close();
    }
}

export const defaultSqlitePath = () =>
    process.env.SQLITE_FILE || join(__dirname, '..', '..', '..', 'database', 'dev_palma_sola.sqlite');
