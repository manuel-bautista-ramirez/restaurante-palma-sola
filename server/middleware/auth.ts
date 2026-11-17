import { Request, Response, NextFunction } from 'express';
import { container } from '../core/container.js';
import { verifyAuthToken, AuthTokenPayload } from '../config/jwt.js';
import { HTTP_STATUS, ERROR_MESSAGES, USER_ROLES, COOKIE_NAMES } from '../constants/index.js';

const authRepository = container.authRepository;
const ROLES_VALIDOS = Object.values(USER_ROLES);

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
 * Verifica un JWT y revalida al usuario contra la base de datos.
 * Devuelve el payload autoritativo (rol y datos actuales desde BD) o null.
 * Usado por el middleware HTTP y por la autenticación de WebSockets.
 */
export async function verificarTokenPayload(token: string): Promise<JwtUserPayload | null> {
    try {
        const decoded = verifyAuthToken(token);
        if (typeof decoded?.id !== 'number' || !decoded.id || !ROLES_VALIDOS.includes(decoded.rol as any)) {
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
    // Primero intentar obtener token de cookie (httpOnly)
    const token = req.cookies?.[COOKIE_NAMES.AUTH_TOKEN];

    // Fallback a Authorization header para compatibilidad
    const authHeader = req.headers['authorization'];
    const headerToken = authHeader?.startsWith('Bearer ')
        ? authHeader.slice(7)
        : authHeader;

    const tokenToVerify = token || headerToken;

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
                error: `Acceso denegado. Se requiere uno de los roles: ${rolesPermitidos.join(', ')}`
            });
        }
        next();
    };
}
