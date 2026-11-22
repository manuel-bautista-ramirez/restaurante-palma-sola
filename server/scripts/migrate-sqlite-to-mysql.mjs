// Migra los datos de SQLite (dev_palma_sola.sqlite) a MySQL/MariaDB.
// Uso:  cd server && node scripts/migrate-sqlite-to-mysql.mjs
// Requiere que la BD MySQL ya tenga el esquema (database/init.sql) aplicado.
//
// Responsabilidades delegadas:
//   - scripts/lib/migration/sqliteSource.mjs → lectura SQLite
//   - scripts/lib/migration/mysqlTarget.mjs  → escritura MySQL
//   - scripts/lib/migration/normalize.mjs    → normalización de valores
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { SqliteMigrationSource, defaultSqlitePath } from './lib/migration/sqliteSource.mjs';
import { MysqlMigrationTarget } from './lib/migration/mysqlTarget.mjs';
import { normalizeValue } from './lib/migration/normalize.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: join(__dirname, '..', '..', '.env') });

// Orden que respeta llaves foráneas (aunque FOREIGN_KEY_CHECKS=0 lo haría innecesario)
const TABLES = [
    'categorias',
    'configuracion_restaurante',
    'usuarios',
    'mesas',
    'insumos_almacen',
    'productos',
    'inventario',
    'movimientos_inventario',
    'movimientos_almacen',
    'pedidos',
    'detalle_pedido',
    'cuentas',
    'pagos',
];

const source = new SqliteMigrationSource(defaultSqlitePath());
const target = MysqlMigrationTarget.fromEnv();

let total = 0;
try {
    total = await target.withTransaction(async (conn) => {
        let count = 0;
        for (const table of TABLES) {
            count += await migrateTable(source, target, conn, table);
        }
        return count;
    });
    console.log(`\n🎉 Migración completada: ${total} filas insertadas en ${process.env.DB_NAME || 'restaurante_palma_sola'}`);
} catch (err) {
    console.error('❌ Error en la migración (rollback aplicado):', err.message);
    process.exitCode = 1;
} finally {
    await target.close();
    source.close();
}

async function migrateTable(source, target, conn, table) {
    const liteCols = source.getColumns(table);
    const myCols = await target.getColumns(table);
    const cols = liteCols.filter((c) => myCols.includes(c));
    const missing = liteCols.filter((c) => !myCols.includes(c));
    if (missing.length) console.log(`  ⚠️  ${table}: columnas sin equivalente en MySQL ignoradas: ${missing.join(', ')}`);

    const rows = source.getRows(table, cols);
    if (rows.length === 0) {
        console.log(`  ⏭️  ${table}: vacía, se omite`);
        return 0;
    }

    await target.replaceRows(conn, table, cols, rows, normalizeValue);
    console.log(`  ✅ ${table}: ${rows.length} fila(s)`);
    return rows.length;
}
