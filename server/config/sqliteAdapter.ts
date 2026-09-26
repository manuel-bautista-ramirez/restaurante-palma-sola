import Database from 'better-sqlite3';

export interface SqliteQueryResultHeader {
    insertId: number;
    affectedRows: number;
    changes: number;
}

export class SqliteAdapter {
    public db: Database.Database;

    constructor(dbFilePath: string) {
        this.db = new Database(dbFilePath);
        this.db.pragma('foreign_keys = ON');
        this.db.pragma('journal_mode = WAL');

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
        this.db.function('GREATEST', { varargs: true }, (...args: any[]) => Math.max(...args));
        this.db.function('greatest', { varargs: true }, (...args: any[]) => Math.max(...args));
        this.db.function('LEAST', { varargs: true }, (...args: any[]) => Math.min(...args));
        this.db.function('least', { varargs: true }, (...args: any[]) => Math.min(...args));

        // Concatenación
        this.db.function('CONCAT', { varargs: true }, (...args: any[]) => args.join(''));
        this.db.function('concat', { varargs: true }, (...args: any[]) => args.join(''));
    }

    private formatQueryAndParams(sql: string, params: any[] = []): { preparedSql: string; flatParams: any[] } {
        let preparedSql = sql;
        const flatParams: any[] = [];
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

    private mapSqliteError(err: any): Error {
        if (err && err.code) {
            if (err.code === 'SQLITE_CONSTRAINT_UNIQUE' || err.code === 'SQLITE_CONSTRAINT_PRIMARYKEY') {
                err.code = 'ER_DUP_ENTRY';
            } else if (err.code === 'SQLITE_CONSTRAINT_FOREIGNKEY') {
                err.code = 'ER_NO_REFERENCED_ROW_2';
            }
        }
        return err;
    }

    async query<T = any>(sql: string, params: any[] = []): Promise<T> {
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
        } catch (err: any) {
            throw this.mapSqliteError(err);
        }
    }

    async getConnection() {
        const self = this;
        let inTransaction = false;

        return {
            async query<T = any>(sql: string, params: any[] = []): Promise<[T, any]> {
                return self.query<T>(sql, params);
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
                if (inTransaction) {
                    try {
                        self.db.exec('ROLLBACK');
                    } catch (rollbackErr) {
                        console.error('CRÍTICO: Falló ROLLBACK de transacción:', rollbackErr);
                        // Considerar logging a servicio externo o alerta administrativa
                    }
                    inTransaction = false;
                }
            },
            release() {
                if (inTransaction) {
                    try {
                        self.db.exec('ROLLBACK');
                    } catch (rollbackErr) {
                        console.error('CRÍTICO: Falló ROLLBACK en release de transacción:', rollbackErr);
                        // Considerar logging a servicio externo o alerta administrativa
                    }
                    inTransaction = false;
                }
            }
        };
    }
}
