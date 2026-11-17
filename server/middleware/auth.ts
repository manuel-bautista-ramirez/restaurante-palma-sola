import jwt from 'jsonwebtoken';
import { Request, Response, NextFunction } from 'express';
import * as dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { authModel } from '../models/auth.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
dotenv.config({ path: join(__dirname, '..', '..', '.env') });

const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET) {
    throw new Error('[Auth] JWT_SECRET no está definido en las variables de entorno. El servidor no puede arrancar sin él.');
}

// Tipado seguro del payload JWT — evita el uso de `any`
export interface JwtUserPayload {
    id: number;
    nombre: string;
    usuario: string;
    rol: 'administrador' | 'mesero' | 'cajero' | 'cocinero' | 'barman';
}

// Extender la interfaz Request de Express para incluir 'user'
declare global {
  namespace Express {
    interface Request {
      user?: JwtUserPayload;
    }
  }
}

const ROLES_VALIDOS = ['administrador', 'mesero', 'cajero', 'cocinero', 'barman'] as const;

/**
 * Verifica un JWT y revalida al usuario contra la base de datos.
 * Devuelve el payload autoritativo (rol y datos actuales desde BD) o null.
 * Usado por el middleware HTTP y por la autenticación de WebSockets.
 */
export async function verificarTokenPayload(token: string): Promise<JwtUserPayload | null> {
    try {
        const decoded = jwt.verify(token, JWT_SECRET as string) as Partial<JwtUserPayload>;
        if (typeof decoded?.id !== 'number' || !decoded.id || !ROLES_VALIDOS.includes(decoded.rol as any)) {
            return null;
        }
        const dbUser = await authModel.getUserSessionById(decoded.id);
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
    const token = req.cookies?.token;

    // Fallback a Authorization header para compatibilidad
    const authHeader = req.headers['authorization'];
    const headerToken = authHeader?.startsWith('Bearer ')
        ? authHeader.slice(7)
        : authHeader;

    const tokenToVerify = token || headerToken;

    if (!tokenToVerify) {
        return res.status(401).json({ error: 'Acceso denegado. Token no proporcionado.' });
    }

    verificarTokenPayload(tokenToVerify)
        .then((payload) => {
            if (!payload) {
                return res.status(401).json({ error: 'Token inválido, expirado o usuario inactivo.' });
            }
            req.user = payload;
            next();
        })
        .catch(() => res.status(401).json({ error: 'Token inválido o expirado.' }));
}

export function autorizarRol(...rolesPermitidos: string[]) {
    return (req: Request, res: Response, next: NextFunction) => {
        if (!req.user || !rolesPermitidos.includes(req.user.rol)) {
            return res.status(403).json({
                error: `Acceso denegado. Se requiere uno de los roles: ${rolesPermitidos.join(', ')}`
            });
        }
        next();
    };
}
