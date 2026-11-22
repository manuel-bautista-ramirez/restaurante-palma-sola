import { Request, Response, NextFunction } from 'express';
import { AppError } from '../errors/AppError.js';
import { DatabaseErrorHandler } from './databaseErrorHandler.js';
import { RESPONSE_STATUS, HTTP_STATUS, ERROR_MESSAGES } from '../../constants/index.js';

// Interfaz para manejadores de errores específicos
export interface ErrorHandler {
    canHandle(err: unknown): boolean;
    handle(err: unknown, req: Request, res: Response): void;
}

// Manejador base para errores de aplicación
export class AppErrorHandler implements ErrorHandler {
    canHandle(err: unknown): boolean {
        return err instanceof AppError;
    }

    handle(err: unknown, req: Request, res: Response): void {
        const appError = err as AppError;
        res.status(appError.statusCode).json({
            status: RESPONSE_STATUS.ERROR,
            statusCode: appError.statusCode,
            message: appError.message,
            ...(req.id ? { requestId: req.id } : {}),
            ...(appError.details ? { details: appError.details } : {})
        });
    }
}

// Manejador para errores no controlados
export class UnknownErrorHandler implements ErrorHandler {
    canHandle(_err: unknown): boolean {
        return true; // Maneja cualquier error que no haya sido manejado por otros
    }

    handle(err: unknown, req: Request, res: Response): void {
        const stack = err instanceof Error ? err.stack : String(err);
        console.error(`❌ [${req.id || 'NO-ID'}] Error no controlado:`, stack);

        res.status(HTTP_STATUS.INTERNAL_SERVER_ERROR).json({
            status: RESPONSE_STATUS.ERROR,
            statusCode: HTTP_STATUS.INTERNAL_SERVER_ERROR,
            message: ERROR_MESSAGES.INTERNAL_SERVER_ERROR,
            ...(req.id ? { requestId: req.id } : {})
        });
    }
}

// Chain of Responsibility para manejar errores
export class ErrorHandlerChain {
    private handlers: ErrorHandler[] = [];

    constructor(handlers: ErrorHandler[] = []) {
        // Orden de prioridad: errores específicos primero, genéricos después
        this.handlers = [
            ...handlers,
            new AppErrorHandler(),
            new UnknownErrorHandler() // Último recurso
        ];
    }

    addHandler(handler: ErrorHandler): void {
        // Insertar antes del UnknownErrorHandler (último)
        const lastIndex = this.handlers.length - 1;
        this.handlers.splice(lastIndex, 0, handler);
    }

    handle(err: unknown, req: Request, res: Response): void {
        for (const handler of this.handlers) {
            if (handler.canHandle(err)) {
                handler.handle(err, req, res);
                return;
            }
        }
    }
}

// DatabaseErrorHandler mapea códigos de error (ER_*, ECONNREFUSED) que tanto
// MySQL como SqliteAdapter (vía mapSqliteError) emiten. No contiene lógica
// específica de MySQL: es seguro registrarlo en cualquier entorno.
const errorHandlerChain = new ErrorHandlerChain([new DatabaseErrorHandler()]);

export const createErrorHandler = () => {
    return (
        err: unknown,
        req: Request,
        res: Response,
        _next: NextFunction
    ) => {
        errorHandlerChain.handle(err, req, res);
    };
};

// Middleware principal que usa el chain
export const errorHandler = createErrorHandler();
