import type { Request } from 'express';
import { UnauthorizedError } from '../errors/AppError.js';
import { ERROR_MESSAGES } from '../../constants/index.js';
import type { JwtUserPayload } from './auth.js';

/**
 * Devuelve el usuario autenticado o lanza UnauthorizedError.
 * Para handlers detrás de `verificarToken` donde req.user es garantizado;
 * centraliza el invariante en vez de usar `req.user!` disperso.
 *
 * Vive en su propio módulo (sin dependencias del container) para que los
 * controllers puedan usarlo sin crear ciclos de importación.
 */
export function requireUser(req: Request): JwtUserPayload {
    if (!req.user) throw new UnauthorizedError(ERROR_MESSAGES.TOKEN_MISSING);
    return req.user;
}
