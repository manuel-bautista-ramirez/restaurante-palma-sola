import { isSqlite } from './db.js';

/**
 * Estrategia de dialecto SQL (patrón Strategy / OCP).
 *
 * Los adapters ya normalizan lo portable: `?`, `IN (?)` con arrays,
 * `CONCAT`, `NOW()`, `CURDATE()`, `GREATEST`, `DATE(col)` y los resultados
 * (`insertId` / `affectedRows` / `changes`).
 *
 * Solo quedan fragmentos que NO son portables entre motores:
 * comparación de "hoy", "hace N días" y el folio de ticket.
 * Cada motor provee su implementación; agregar un motor nuevo =
 * una clase más aquí, sin tocar los repositorios.
 */
export interface SqlDialect {
    /** Expresión SQL que evalúa a la fecha de hoy (sin hora). */
    today(): string;
    /** Expresión SQL que evalúa a la fecha de hace `days` días. */
    daysAgo(days: number): string;
    /** Expresión SQL que genera el folio de ticket a partir de una columna id. */
    ticketNumber(column: string): string;
}

class MysqlDialect implements SqlDialect {
    today(): string {
        return 'CURDATE()';
    }
    daysAgo(days: number): string {
        return `CURDATE() - INTERVAL ${days} DAY`;
    }
    ticketNumber(column: string): string {
        return `CONCAT('TKT-', LPAD(${column}, 5, '0'))`;
    }
}

class SqliteDialect implements SqlDialect {
    today(): string {
        return "DATE('now')";
    }
    daysAgo(days: number): string {
        return `DATE('now', '-${days} days')`;
    }
    ticketNumber(column: string): string {
        return `'TKT-' || PRINTF('%05d', ${column})`;
    }
}

const mysqlDialect = new MysqlDialect();
const sqliteDialect = new SqliteDialect();

const activeDialect = (): SqlDialect => (isSqlite() ? sqliteDialect : mysqlDialect);

/**
 * Devuelve un dialecto proxy que delega en cada llamada al motor
 * activo en ese momento. Con failover el engine puede cambiar en
 * caliente, así que la instancia cacheada en el container sigue
 * siendo correcta sin recrear el contenedor.
 */
export const getSqlDialect = (): SqlDialect => ({
    today: () => activeDialect().today(),
    daysAgo: (days: number) => activeDialect().daysAgo(days),
    ticketNumber: (column: string) => activeDialect().ticketNumber(column),
});
