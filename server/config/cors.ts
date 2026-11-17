import { LOCAL_CORS_ORIGINS, PORTS } from '../constants/index.js';
import { isProduction, getEnv } from './env.js';

/**
 * Política de orígenes CORS compartida entre Express (app.ts) y
 * Socket.IO (sockets/index.ts). Una sola fuente de verdad:
 * cambiar la política aquí aplica a ambos transportes.
 */

const LOCAL_NETWORK_PATTERN = /^http:\/\/(192\.168\.|10\.|172\.(1[6-9]|2[0-9]|3[01])\.)/;

/**
 * Construye la lista de orígenes permitidos:
 * - Orígenes locales configurados (localhost:3000, Vite)
 * - Red local (Wi-Fi del restaurante) solo fuera de producción
 * - LOCAL_IP si está definida
 * - ALLOWED_ORIGINS (CSV) para orígenes extra explícitos
 */
export function buildAllowedOrigins(): (string | RegExp)[] {
    const origins: (string | RegExp)[] = [...LOCAL_CORS_ORIGINS];

    if (!isProduction) {
        origins.push(LOCAL_NETWORK_PATTERN);
    }

    const localIP = getEnv('LOCAL_IP');
    if (localIP) {
        origins.push(`http://${localIP}:${PORTS.CLIENT}`);
    }

    const extra = getEnv('ALLOWED_ORIGINS');
    if (extra) {
        origins.push(...extra.split(',').map(o => o.trim()).filter(Boolean));
    }

    return origins;
}

/**
 * Decide si un origen puede conectarse.
 * - Sin origen (curl, apps nativas): permitido solo fuera de producción.
 * - Coincidencia exacta con string o test de RegExp.
 */
export function isOriginAllowed(origin: string | undefined | null, allowedOrigins: (string | RegExp)[]): boolean {
    if (!origin) {
        return !isProduction;
    }
    return allowedOrigins.some(o =>
        typeof o === 'string' ? o === origin : o.test(origin)
    );
}

/** Mensaje de error consistente para rechazos CORS */
export function corsRejectionError(origin: string | undefined | null): Error {
    return new Error(origin
        ? `Origen no permitido por CORS: ${origin}`
        : 'Origen no proporcionado. En producción se requiere un origen válido.');
}
