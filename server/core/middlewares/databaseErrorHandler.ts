import { Request, Response } from 'express';
import type { ErrorHandler } from './errorHandler.js';
import { ERROR_CODES, HTTP_STATUS, ERROR_MESSAGES, RESPONSE_STATUS } from '../../constants/index.js';

// Configuración de errores mapeados para MySQL
interface ErrorMapping {
    code: string;
    statusCode: number;
    message: string;
    details?: unknown;
}

/** Extrae el código de error si el valor lanzado lo expone (drivers SQL). */
function errorCode(err: unknown): string | undefined {
    if (err && typeof err === 'object' && 'code' in err) {
        const code = (err as { code: unknown }).code;
        return typeof code === 'string' ? code : undefined;
    }
    return undefined;
}

// Manejador para errores de base de datos.
// Los códigos ER_* los emiten tanto MySQL como el adaptador SQLite
// (mapSqliteError los traduce), por lo que está registrado siempre en la cadena.
export class DatabaseErrorHandler implements ErrorHandler {
    private readonly errorMappings: ErrorMapping[] = [
        {
            code: ERROR_CODES.ER_DUP_ENTRY,
            statusCode: HTTP_STATUS.CONFLICT,
            message: ERROR_MESSAGES.DUPLICATE_ENTRY
        },
        {
            code: ERROR_CODES.ER_NO_REFERENCED_ROW_2,
            statusCode: HTTP_STATUS.BAD_REQUEST,
            message: ERROR_MESSAGES.FOREIGN_KEY_VIOLATION
        },
        {
            code: ERROR_CODES.ER_ROW_IS_REFERENCED_2,
            statusCode: HTTP_STATUS.CONFLICT,
            message: ERROR_MESSAGES.REFERENCED_RECORD
        },
        {
            code: ERROR_CODES.ECONNREFUSED,
            statusCode: HTTP_STATUS.SERVICE_UNAVAILABLE,
            message: ERROR_MESSAGES.DATABASE_UNAVAILABLE
        },
        {
            code: ERROR_CODES.ER_DATA_TOO_LONG,
            statusCode: HTTP_STATUS.BAD_REQUEST,
            message: ERROR_MESSAGES.DATA_TOO_LONG
        }
    ];

    canHandle(err: unknown): boolean {
        const code = errorCode(err);
        return code !== undefined && this.errorMappings.some(mapping => mapping.code === code);
    }

    handle(err: unknown, req: Request, res: Response): void {
        const code = errorCode(err);
        const mapping = this.errorMappings.find(m => m.code === code);
        if (mapping) {
            res.status(mapping.statusCode).json({
                status: RESPONSE_STATUS.ERROR,
                statusCode: mapping.statusCode,
                message: mapping.message,
                ...(req.id ? { requestId: req.id } : {}),
                ...(mapping.details ? { details: mapping.details } : {})
            });
        }
    }
}
