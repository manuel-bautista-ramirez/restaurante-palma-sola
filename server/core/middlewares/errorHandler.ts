import { Request, Response } from 'express';
import { AppError } from '../errors/AppError.js';

// Interfaz para manejadores de errores específicos
export interface ErrorHandler {
    canHandle(err: any): boolean;
    handle(err: any, req: Request, res: Response): void;
}

// Manejador base para errores de aplicación
export class AppErrorHandler implements ErrorHandler {
    canHandle(err: any): boolean {
        return err instanceof AppError;
    }

    handle(err: AppError, req: Request, res: Response): void {
        res.status(err.statusCode).json({
            status: 'error',
            statusCode: err.statusCode,
            message: err.message,
            ...(req.id ? { requestId: req.id } : {}),
            ...(err.details ? { details: err.details } : {})
        });
    }
}

// Manejador para errores no controlados
export class UnknownErrorHandler implements ErrorHandler {
    canHandle(_err: any): boolean {
        return true; // Maneja cualquier error que no haya sido manejado por otros
    }

    handle(err: any, req: Request, res: Response): void {
        console.error(`❌ [${req.id || 'NO-ID'}] Error no controlado:`, err.stack || err);

        res.status(500).json({
            status: 'error',
            statusCode: 500,
            message: 'Error interno del servidor.',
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

    handle(err: any, req: Request, res: Response): void {
        for (const handler of this.handlers) {
            if (handler.canHandle(err)) {
                handler.handle(err, req, res);
                return;
            }
        }
    }
}

// Configuración de manejadores por entorno
export const createErrorHandler = () => {
    const handlers: ErrorHandler[] = [];
    
    // Solo agregar manejadores específicos de MySQL en producción
    if (process.env.NODE_ENV === 'production' && process.env.DB_CLIENT === 'mysql') {
        // Importar dinámicamente para evitar acoplamiento en desarrollo
        const { DatabaseErrorHandler } = require('./databaseErrorHandler.js');
        handlers.push(new DatabaseErrorHandler());
    }
    
    const chain = new ErrorHandlerChain(handlers);
    
    return (
        err: any,
        req: Request,
        res: Response,
        _next: any
    ) => {
        chain.handle(err, req, res);
    };
};

// Instancia singleton para compatibilidad
const errorHandlerChain = new ErrorHandlerChain();

// Middleware principal que usa el chain
export const errorHandler = (
    err: any,
    req: Request,
    res: Response,
    _next: any
) => {
    errorHandlerChain.handle(err, req, res);
};
