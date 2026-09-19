import { Request, Response, NextFunction } from 'express';
import { AppError } from '../errors/AppError.js';

export const errorHandler = (
    err: any,
    req: Request,
    res: Response,
    _next: NextFunction
) => {
    const requestId = req.id;

    // 1. Errores operacionales propios de la aplicación
    if (err instanceof AppError) {
        return res.status(err.statusCode).json({
            status: 'error',
            statusCode: err.statusCode,
            message: err.message,
            ...(requestId ? { requestId } : {}),
            ...(err.details ? { details: err.details } : {})
        });
    }

    // 2. Mapeo semántico de errores del motor MySQL
    if (err.code) {
        switch (err.code) {
            case 'ER_DUP_ENTRY':
                return res.status(409).json({
                    status: 'error',
                    statusCode: 409,
                    message: 'El registro ya existe o viola una restricción de unicidad.',
                    ...(requestId ? { requestId } : {})
                });

            case 'ER_NO_REFERENCED_ROW_2':
                return res.status(400).json({
                    status: 'error',
                    statusCode: 400,
                    message: 'Uno de los recursos relacionados (clave foránea) no existe.',
                    ...(requestId ? { requestId } : {})
                });

            case 'ER_ROW_IS_REFERENCED_2':
                return res.status(409).json({
                    status: 'error',
                    statusCode: 409,
                    message: 'No es posible eliminar o modificar el registro porque tiene otros datos asociados.',
                    ...(requestId ? { requestId } : {})
                });

            case 'ECONNREFUSED':
                return res.status(503).json({
                    status: 'error',
                    statusCode: 503,
                    message: 'El servicio de base de datos no se encuentra disponible temporalmente.',
                    ...(requestId ? { requestId } : {})
                });

            case 'ER_DATA_TOO_LONG':
                return res.status(400).json({
                    status: 'error',
                    statusCode: 400,
                    message: 'Uno de los campos supera la longitud máxima permitida.',
                    ...(requestId ? { requestId } : {})
                });
        }
    }

    // 3. Error no controlado
    console.error(`❌ [${requestId || 'NO-ID'}] Error no controlado:`, err.stack || err);

    return res.status(500).json({
        status: 'error',
        statusCode: 500,
        message: 'Error interno del servidor.',
        ...(requestId ? { requestId } : {})
    });
};
