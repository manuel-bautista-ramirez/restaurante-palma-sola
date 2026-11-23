import jwt from 'jsonwebtoken';
import type { SignOptions } from 'jsonwebtoken';
import { CONFIG_MESSAGES, type UserRole } from '../constants/index.js';
import { getEnv } from './env.js';

const JWT_SECRET = getEnv('JWT_SECRET');
if (!JWT_SECRET) {
    throw new Error(CONFIG_MESSAGES.JWT_SECRET_MISSING);
}
export const JWT_EXPIRES_IN = getEnv('JWT_EXPIRES_IN', '8h');

export type { UserRole };

export interface AuthTokenPayload {
    id: number;
    nombre: string;
    usuario: string;
    rol: UserRole;
}

export function signAuthToken(payload: AuthTokenPayload): string {
    return jwt.sign(payload, JWT_SECRET, { expiresIn: JWT_EXPIRES_IN as SignOptions['expiresIn'] });
}

export function verifyAuthToken(token: string): AuthTokenPayload {
    return jwt.verify(token, JWT_SECRET) as AuthTokenPayload;
}
