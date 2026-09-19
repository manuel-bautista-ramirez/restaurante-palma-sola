import { Request, Response, NextFunction } from 'express';
import { ZodSchema, ZodError } from 'zod';
import { ValidationError } from '../errors/AppError.js';

interface RequestValidationSchemas {
    body?: ZodSchema;
    query?: ZodSchema;
    params?: ZodSchema;
}

export const validate = (schemas: RequestValidationSchemas | ZodSchema) => {
    return async (req: Request, _res: Response, next: NextFunction) => {
        try {
            if ('parseAsync' in schemas) {
                req.body = await schemas.parseAsync(req.body);
            } else {
                if (schemas.body) {
                    req.body = await schemas.body.parseAsync(req.body);
                }
                if (schemas.query) {
                    (req as any).query = await schemas.query.parseAsync(req.query);
                }
                if (schemas.params) {
                    (req as any).params = await schemas.params.parseAsync(req.params);
                }
            }
            next();
        } catch (error) {
            if (error instanceof ZodError) {
                const formattedErrors = error.issues.map(err => ({
                    field: err.path.join('.'),
                    message: err.message
                }));
                return next(new ValidationError('Error en la validación de los datos enviados', formattedErrors));
            }
            next(error);
        }
    };
};
