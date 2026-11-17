import * as dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

// Carga única de .env — debe importarse antes que cualquier otro módulo
// que lea process.env. Todos los módulos de config lo importan primero.
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
dotenv.config({ path: join(__dirname, '..', '..', '.env') });

export const NODE_ENV = process.env.NODE_ENV || 'development';
export const isProduction = NODE_ENV === 'production';
export const isDevelopment = !isProduction;

export const getEnv = (key: string, fallback = ''): string =>
    process.env[key] ?? fallback;
