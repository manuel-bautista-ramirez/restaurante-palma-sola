import { Request, Response, NextFunction } from 'express';
import { HTTP_STATUS, RESPONSE_STATUS } from '../../constants/index.js';

interface IdempotencyRecord {
    status: 'in-flight' | 'completed';
    statusCode?: number;
    body?: any;
    createdAt: number;
}

class IdempotencyStore {
    private store = new Map<string, IdempotencyRecord>();
    private readonly ttlMs: number;

    constructor(ttlMinutes = 2) {
        this.ttlMs = ttlMinutes * 60 * 1000;
        // Limpieza periódica de claves expiradas cada 5 minutos
        setInterval(() => this.cleanExpired(), 5 * 60 * 1000).unref();
    }

    get(key: string): IdempotencyRecord | undefined {
        const record = this.store.get(key);
        if (!record) return undefined;
        if (Date.now() - record.createdAt > this.ttlMs) {
            this.store.delete(key);
            return undefined;
        }
        return record;
    }

    setInFlight(key: string): void {
        this.store.set(key, {
            status: 'in-flight',
            createdAt: Date.now()
        });
    }

    setCompleted(key: string, statusCode: number, body: any): void {
        this.store.set(key, {
            status: 'completed',
            statusCode,
            body,
            createdAt: Date.now()
        });
    }

    delete(key: string): void {
        this.store.delete(key);
    }

    private cleanExpired(): void {
        const now = Date.now();
        for (const [key, record] of this.store.entries()) {
            if (now - record.createdAt > this.ttlMs) {
                this.store.delete(key);
            }
        }
    }
}

export const defaultIdempotencyStore = new IdempotencyStore(2);

export const idempotency = (store: IdempotencyStore = defaultIdempotencyStore) => {
    return (req: Request, res: Response, next: NextFunction) => {
        const keyHeader = req.header('idempotency-key') || req.header('x-idempotency-key');
        if (!keyHeader || keyHeader.trim().length === 0) {
            return next();
        }

        const key = `${req.method}:${req.baseUrl || ''}${req.path}:${keyHeader.trim()}`;
        const existing = store.get(key);

        if (existing) {
            if (existing.status === 'in-flight') {
                return res.status(HTTP_STATUS.CONFLICT).json({
                    status: RESPONSE_STATUS.ERROR,
                    statusCode: HTTP_STATUS.CONFLICT,
                    message: 'Una operación idéntica con esta clave de idempotencia aún está en proceso.'
                });
            }

            if (existing.status === 'completed' && existing.statusCode) {
                res.setHeader('X-Cache-Lookup', 'HIT-IDEMPOTENT');
                return res.status(existing.statusCode).json(existing.body);
            }
        }

        // Marcar clave como en procesamiento
        store.setInFlight(key);

        // Interceptar la respuesta para cachearla cuando termine
        const originalJson = res.json.bind(res);
        res.json = ((body: any) => {
            // Solo cachear respuestas exitosas (2xx) o controladas
            if (res.statusCode >= 200 && res.statusCode < 500) {
                store.setCompleted(key, res.statusCode, body);
            } else {
                store.delete(key);
            }
            return originalJson(body);
        }) as any;

        next();
    };
};
