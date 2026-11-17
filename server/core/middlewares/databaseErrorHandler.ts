import { Request, Response } from 'express';
import { ErrorHandler } from './errorHandler.js';

// Configuración de errores mapeados para MySQL
interface ErrorMapping {
    code: string;
    statusCode: number;
    message: string;
    details?: any;
}

// Manejador para errores de base de datos MySQL
// Solo se usa en producción cuando DB_CLIENT=mysql
export class DatabaseErrorHandler implements ErrorHandler {
    private readonly errorMappings: ErrorMapping[] = [
        {
            code: 'ER_DUP_ENTRY',
            statusCode: 409,
            message: 'El registro ya existe o viola una restricción de unicidad.'
        },
        {
            code: 'ER_NO_REFERENCED_ROW_2',
            statusCode: 400,
            message: 'Uno de los recursos relacionados (clave foránea) no existe.'
        },
        {
            code: 'ER_ROW_IS_REFERENCED_2',
            statusCode: 409,
            message: 'No es posible eliminar o modificar el registro porque tiene otros datos asociados.'
        },
        {
            code: 'ECONNREFUSED',
            statusCode: 503,
            message: 'El servicio de base de datos no se encuentra disponible temporalmente.'
        },
        {
            code: 'ER_DATA_TOO_LONG',
            statusCode: 400,
            message: 'Uno de los campos supera la longitud máxima permitida.'
        }
    ];

    canHandle(err: any): boolean {
        return err.code && this.errorMappings.some(mapping => mapping.code === err.code);
    }

    handle(err: any, req: Request, res: Response): void {
        const mapping = this.errorMappings.find(m => m.code === err.code);
        if (mapping) {
            res.status(mapping.statusCode).json({
                status: 'error',
                statusCode: mapping.statusCode,
                message: mapping.message,
                ...(req.id ? { requestId: req.id } : {}),
                ...(mapping.details ? { details: mapping.details } : {})
            });
        }
    }
}
