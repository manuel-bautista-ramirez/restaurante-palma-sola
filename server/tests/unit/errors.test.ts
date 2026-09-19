import {
    AppError,
    NotFoundError,
    BadRequestError,
    ForbiddenError,
    UnauthorizedError,
    ConflictError,
    ValidationError
} from '@/core/errors/AppError.js';

describe('Jerarquía de Clases de Error (AppError)', () => {
    it('debe instanciar AppError con valores por defecto', () => {
        const err = new AppError('Error genérico', 500);
        expect(err).toBeInstanceOf(Error);
        expect(err).toBeInstanceOf(AppError);
        expect(err.statusCode).toBe(500);
        expect(err.message).toBe('Error genérico');
        expect(err.isOperational).toBe(true);
    });

    it('NotFoundError debe tener código 404', () => {
        const err = new NotFoundError('Mesa 10 no encontrada');
        expect(err.statusCode).toBe(404);
        expect(err.message).toBe('Mesa 10 no encontrada');
    });

    it('BadRequestError debe tener código 400', () => {
        const err = new BadRequestError('Monto menor al total');
        expect(err.statusCode).toBe(400);
        expect(err.message).toBe('Monto menor al total');
    });

    it('UnauthorizedError debe tener código 401', () => {
        const err = new UnauthorizedError('Token no proporcionado');
        expect(err.statusCode).toBe(401);
    });

    it('ForbiddenError debe tener código 403', () => {
        const err = new ForbiddenError('Rol no autorizado');
        expect(err.statusCode).toBe(403);
    });

    it('ConflictError debe tener código 409', () => {
        const err = new ConflictError('La mesa ya existe');
        expect(err.statusCode).toBe(409);
    });

    it('ValidationError debe tener código 422 y detalles de campo', () => {
        const details = [{ field: 'monto', message: 'Debe ser positivo' }];
        const err = new ValidationError('Fallo de validación', details);
        expect(err.statusCode).toBe(422);
        expect(err.details).toEqual(details);
    });
});
