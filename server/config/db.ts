import mysql from 'mysql2/promise';
import * as dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

// Load .env from root
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
dotenv.config({ path: join(__dirname, '..', '..', '.env') });

const pool = mysql.createPool({
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '3306'),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'restaurante_palma_sola',
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
    charset: 'utf8mb4'
});

// Verificar conexión al iniciar
export const checkConnection = async () => {
    try {
        const conn = await pool.getConnection();
        console.log('✅ Conexión a MySQL establecida correctamente (TS)');
        conn.release();
    } catch (err: any) {
        console.error('❌ Error al conectar a MySQL:', err.message);
    }
};

export default pool;
