import { Request, Response, NextFunction } from 'express';
import { ZodSchema, ZodError } from 'zod';
import { ValidationError } from '../errors/AppError.js';
import { VALIDATION_MESSAGES } from '../../constants/index.js';

interface RequestValidationSchemas {
    body?: ZodSchema;
    query?: ZodSchema;
    params?: ZodSchema;
}

type RequestPart = keyof RequestValidationSchemas;

const PART_GETTERS: Record<RequestPart, (req: Request) => unknown> = {
    body: (req) => req.body,
    query: (req) => req.query,
    params: (req) => req.params,
};

const PART_SETTERS: Record<RequestPart, (req: Request, value: unknown) => void> = {
    // Object.assign evita casts: Express tipa query/params con formas restringidas
    // pero el valor validado por Zod puede tener otra forma (números, objetos).
    body: (req, value) => { req.body = value; },
    query: (req, value) => { Object.assign(req, { query: value }); },
    params: (req, value) => { Object.assign(req, { params: value }); },
};

const REQUEST_PARTS = Object.keys(PART_GETTERS) as RequestPart[];

const isSingleSchema = (schemas: RequestValidationSchemas | ZodSchema): schemas is ZodSchema =>
    typeof (schemas as ZodSchema).parseAsync === 'function';

const validatePart = async (req: Request, part: RequestPart, schema?: ZodSchema): Promise<void> => {
    if (!schema) return;
    PART_SETTERS[part](req, await schema.parseAsync(PART_GETTERS[part](req)));
};

const formatZodError = (error: ZodError) =>
    error.issues.map(err => ({
        field: err.path.join('.'),
        message: err.message
    }));

export const validate = (schemas: RequestValidationSchemas | ZodSchema) => {
    return async (req: Request, _res: Response, next: NextFunction) => {
        try {
            if (isSingleSchema(schemas)) {
                await validatePart(req, 'body', schemas);
            } else {
                for (const part of REQUEST_PARTS) {
                    await validatePart(req, part, schemas[part]);
                }
            }
            next();
        } catch (error) {
            if (error instanceof ZodError) {
                return next(new ValidationError(VALIDATION_MESSAGES.INVALID_DATA, formatZodError(error)));
            }
            next(error);
        }
    };
};
