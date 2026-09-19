import { Request, Response, NextFunction } from 'express';
import { randomUUID } from 'crypto';

declare global {
    namespace Express {
        interface Request {
            id?: string;
        }
    }
}

export const requestIdMiddleware = (req: Request, res: Response, next: NextFunction) => {
    const existingId = req.header('x-request-id');
    const requestId = existingId && existingId.trim().length > 0 ? existingId : randomUUID();

    req.id = requestId;
    res.setHeader('X-Request-Id', requestId);
    next();
};
