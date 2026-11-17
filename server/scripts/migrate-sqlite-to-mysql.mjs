// Migra los datos de SQLite (dev_palma_sola.sqlite) a MySQL/MariaDB.
// Uso:  cd server && node scripts/migrate-sqlite-to-mysql.mjs
// Requiere que la BD MySQL ya tenga el esquema (database/init.sql) aplicado.
import Database from 'better-sqlite3';
import mysql from 'mysql2/promise';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import dotenv from 'dotenv';

const __dirname = dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: join(__dirname, '..', '..', '.env') });

const SQLITE_FILE = process.env.SQLITE_FILE || join(__dirname, '..', 'database', 'dev_palma_sola.sqlite');

const sqlite = new Database(SQLITE_FILE, { readonly: true });
sqlite.pragma('journal_mode = WAL');

const pool = mysql.createPool({
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '3306'),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'restaurante_palma_sola',
    charset: 'utf8mb4',
});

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

const mysqlCols = async (table) => {
    const [rows] = await pool.query(
        'SELECT COLUMN_NAME AS name FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? ORDER BY ORDINAL_POSITION',
        [table]
    );
    return rows.map((r) => r.name);
};

// SQLite puede guardar fechas como 'YYYY-MM-DDTHH:MM:SS.sssZ' (ISO con T/Z)
// o 'YYYY-MM-DD HH:MM:SS'. MySQL DATETIME solo acepta el segundo formato.
const normalizeValue = (v) => {
    if (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/.test(v)) {
        return v.replace('T', ' ').replace(/\.\d+Z?$/, '').replace('Z', '');
    }
    return v;
};

let total = 0;
const conn = await pool.getConnection();
try {
    await conn.query('SET FOREIGN_KEY_CHECKS = 0');
    await conn.beginTransaction();

    for (const table of TABLES) {
        const liteCols = sqlite.prepare(`PRAGMA table_info(${table})`).all().map((c) => c.name);
        const myCols = await mysqlCols(table);
        const cols = liteCols.filter((c) => myCols.includes(c));
        const missing = liteCols.filter((c) => !myCols.includes(c));
        if (missing.length) console.log(`  ⚠️  ${table}: columnas sin equivalente en MySQL ignoradas: ${missing.join(', ')}`);

        const rows = sqlite.prepare(`SELECT ${cols.map((c) => `"${c}"`).join(', ')} FROM ${table}`).all();
        if (rows.length === 0) {
            console.log(`  ⏭️  ${table}: vacía, se omite`);
            continue;
        }

        // Limpia la tabla destino para que la migración sea re-ejecutable
        await conn.query(`DELETE FROM ${table}`);

        const placeholders = cols.map(() => '?').join(', ');
        const sql = `INSERT INTO ${table} (${cols.map((c) => `\`${c}\``).join(', ')}) VALUES (${placeholders})`;
        for (const row of rows) {
            await conn.query(sql, cols.map((c) => normalizeValue(row[c])));
        }
        console.log(`  ✅ ${table}: ${rows.length} fila(s)`);
        total += rows.length;
    }

    await conn.commit();
    console.log(`\n🎉 Migración completada: ${total} filas insertadas en ${process.env.DB_NAME || 'restaurante_palma_sola'}`);
} catch (err) {
    await conn.rollback();
    console.error('❌ Error en la migración (rollback aplicado):', err.message);
    process.exitCode = 1;
} finally {
    await conn.query('SET FOREIGN_KEY_CHECKS = 1').catch(() => {});
    conn.release();
    await pool.end();
    sqlite.close();
}
