import { ERROR_MESSAGES } from '../../constants/index.js';

export class AppError extends Error {
    public readonly statusCode: number;
    public readonly isOperational: boolean;
    public readonly details?: unknown;

    constructor(message: string, statusCode = 500, details?: unknown) {
        super(message);
        this.statusCode = statusCode;
        this.isOperational = true;
        this.details = details;
        Object.setPrototypeOf(this, new.target.prototype);
        Error.captureStackTrace(this, this.constructor);
    }
}

export class BadRequestError extends AppError {
    constructor(message: string = ERROR_MESSAGES.BAD_REQUEST, details?: unknown) {
        super(message, 400, details);
    }
}

export class UnauthorizedError extends AppError {
    constructor(message: string = ERROR_MESSAGES.UNAUTHORIZED) {
        super(message, 401);
    }
}

export class ForbiddenError extends AppError {
    constructor(message: string = ERROR_MESSAGES.FORBIDDEN) {
        super(message, 403);
    }
}

export class NotFoundError extends AppError {
    constructor(message: string = ERROR_MESSAGES.NOT_FOUND) {
        super(message, 404);
    }
}

export class ConflictError extends AppError {
    constructor(message: string = ERROR_MESSAGES.CONFLICT) {
        super(message, 409);
    }
}

export class ValidationError extends AppError {
    constructor(message: string = ERROR_MESSAGES.VALIDATION_ERROR, details?: unknown) {
        super(message, 422, details);
    }
}
