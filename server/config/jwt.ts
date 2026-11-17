import jwt from 'jsonwebtoken';
import { USER_ROLES } from '../constants/index.js';
import { getEnv } from './env.js';

const JWT_SECRET = getEnv('JWT_SECRET');
if (!JWT_SECRET) {
    throw new Error('[Auth] JWT_SECRET no está definido en las variables de entorno. El servidor no puede arrancar sin él.');
}
export const JWT_EXPIRES_IN = getEnv('JWT_EXPIRES_IN', '8h');

export type UserRole = (typeof USER_ROLES)[keyof typeof USER_ROLES];

export interface AuthTokenPayload {
    id: number;
    nombre: string;
    usuario: string;
    rol: UserRole;
}

export function signAuthToken(payload: AuthTokenPayload): string {
    return jwt.sign(payload, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN as any });
}

export function verifyAuthToken(token: string): AuthTokenPayload {
    return jwt.verify(token, JWT_SECRET) as AuthTokenPayload;
}
