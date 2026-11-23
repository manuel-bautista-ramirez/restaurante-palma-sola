import { Request, Response, NextFunction } from 'express';
import { container } from '../container.js';
import { verifyAuthToken, AuthTokenPayload } from '../../config/jwt.js';
import { HTTP_STATUS, ERROR_MESSAGES, USER_ROLES, COOKIE_NAMES, AUTH_MESSAGES } from '../../constants/index.js';

export { requireUser } from './requireUser.js';

const authRepository = container.authRepository;
const ROLES_VALIDOS: readonly string[] = Object.values(USER_ROLES);

// Tipado seguro del payload JWT — evita el uso de `any`
export type JwtUserPayload = AuthTokenPayload;

// Extender la interfaz Request de Express para incluir 'user'
declare global {
  namespace Express {
    interface Request {
      user?: JwtUserPayload;
    }
  }
}

/**
 * Extrae el token de la petición: cookie httpOnly primero,
 * header Authorization (Bearer o plano) como fallback.
 */
function extractToken(req: Request): string | undefined {
    // req.cookies es `any` (cookie-parser no tipa la forma): se valida en la frontera
    const cookieToken: unknown = req.cookies?.[COOKIE_NAMES.AUTH_TOKEN];
    if (typeof cookieToken === 'string' && cookieToken.length > 0) return cookieToken;

    const authHeader = req.headers['authorization'];
    if (!authHeader) return undefined;
    return authHeader.startsWith('Bearer ') ? authHeader.slice(7) : authHeader;
}

/**
 * Verifica un JWT y revalida al usuario contra la base de datos.
 * Devuelve el payload autoritativo (rol y datos actuales desde BD) o null.
 * Usado por el middleware HTTP y por la autenticación de WebSockets.
 */
export async function verificarTokenPayload(token: string): Promise<JwtUserPayload | null> {
    try {
        const decoded = verifyAuthToken(token);
        if (typeof decoded?.id !== 'number' || !decoded.id || !ROLES_VALIDOS.includes(decoded.rol)) {
            return null;
        }
        const dbUser = await authRepository.getUserSessionById(decoded.id);
        if (!dbUser || !dbUser.activo) return null;
        // El rol de la BD es la fuente autoritativa: cambios de rol/desactivación
        // tienen efecto inmediato sin esperar a que expire el token.
        return {
            id: dbUser.id,
            nombre: dbUser.nombre,
            usuario: dbUser.usuario,
            rol: dbUser.rol,
        };
    } catch {
        return null;
    }
}

export function verificarToken(req: Request, res: Response, next: NextFunction) {
    const tokenToVerify = extractToken(req);

    if (!tokenToVerify) {
        return res.status(HTTP_STATUS.UNAUTHORIZED).json({ error: ERROR_MESSAGES.TOKEN_MISSING });
    }

    verificarTokenPayload(tokenToVerify)
        .then((payload) => {
            if (!payload) {
                return res.status(HTTP_STATUS.UNAUTHORIZED).json({ error: ERROR_MESSAGES.TOKEN_INVALID });
            }
            req.user = payload;
            next();
        })
        .catch(() => res.status(HTTP_STATUS.UNAUTHORIZED).json({ error: ERROR_MESSAGES.TOKEN_EXPIRED }));
}

export function autorizarRol(...rolesPermitidos: string[]) {
    return (req: Request, res: Response, next: NextFunction) => {
        if (!req.user || !rolesPermitidos.includes(req.user.rol)) {
            return res.status(HTTP_STATUS.FORBIDDEN).json({
                error: AUTH_MESSAGES.ACCESS_DENIED_ROLES(rolesPermitidos.join(', '))
            });
        }
        next();
    };
}
