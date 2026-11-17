import bcrypt from 'bcryptjs';
import { IAuthRepository, UserEntity, UserListItem, DeleteUserResult } from '../repositories/interfaces/IAuthRepository';
import { signAuthToken, AuthTokenPayload } from '../config/jwt';
import { eventBus } from '../core/events/eventBus';
import { AppError, BadRequestError, UnauthorizedError, ForbiddenError, NotFoundError, ConflictError } from '../core/errors/AppError';
import { Result, ok, err } from '../core/result/Result';
import { HTTP_STATUS, ERROR_MESSAGES, USER_ROLES } from '../constants/index.js';
import { Request } from 'express';

const ROLES_VALIDOS = Object.values(USER_ROLES);

export interface LoginResult {
    token: string;
    user: {
        id: number;
        nombre: string;
        usuario: string;
        rol: string;
        foto_url?: string | null;
    };
}

export interface RegisterInput {
    nombre: string;
    usuario: string;
    password: string;
    rol: string;
}

export interface UpdateUserInput {
    nombre: string;
    rol: string;
    activo: boolean;
    password?: string;
}

export class AuthService {
    constructor(private readonly authRepo: IAuthRepository) {}

    async login(usuario: string, password: string): Promise<Result<LoginResult, AppError>> {
        const user = await this.authRepo.findUserByUsername(usuario);

        if (!user) {
            return err(new UnauthorizedError(ERROR_MESSAGES.INVALID_CREDENTIALS));
        }

        if (!user.activo) {
            return err(new ForbiddenError(ERROR_MESSAGES.USER_DISABLED));
        }

        const passwordValido = await bcrypt.compare(password, user.password_hash);
        if (!passwordValido) {
            return err(new UnauthorizedError(ERROR_MESSAGES.INVALID_CREDENTIALS));
        }

        const token = signAuthToken({
            id: user.id,
            nombre: user.nombre,
            usuario: user.usuario,
            rol: user.rol
        });

        return ok({
            token,
            user: {
                id: user.id,
                nombre: user.nombre,
                usuario: user.usuario,
                rol: user.rol,
                foto_url: user.foto_url
            }
        });
    }

    async register(input: RegisterInput): Promise<Result<{ id: number; nombre: string; usuario: string; rol: string }, AppError>> {
        if (!ROLES_VALIDOS.includes(input.rol as any)) {
            return err(new BadRequestError(`Rol inválido. Roles válidos: ${ROLES_VALIDOS.join(', ')}`));
        }

        const exists = await this.authRepo.checkUserExists(input.usuario);
        if (exists) {
            return err(new ConflictError('El nombre de usuario ya está en uso.'));
        }

        const password_hash = await bcrypt.hash(input.password, 10);
        const insertId = await this.authRepo.createUser(input.nombre, input.usuario, password_hash, input.rol);

        return ok({ id: insertId, nombre: input.nombre, usuario: input.usuario, rol: input.rol });
    }

    async getMe(userId: number): Promise<Result<UserEntity, AppError>> {
        const user = await this.authRepo.getUserById(userId);
        if (!user) {
            return err(new NotFoundError(ERROR_MESSAGES.USER_NOT_FOUND));
        }
        return ok(user);
    }

    async updateMe(userId: number, currentUser: AuthTokenPayload, nombre: string): Promise<Result<{ user: object; token: string }, AppError>> {
        const updated = await this.authRepo.updateUserName(userId, nombre);
        if (!updated) {
            return err(new NotFoundError(ERROR_MESSAGES.USER_NOT_FOUND));
        }

        const token = signAuthToken({
            id: currentUser.id,
            nombre,
            usuario: currentUser.usuario,
            rol: currentUser.rol
        });

        return ok({
            token,
            user: {
                id: currentUser.id,
                nombre,
                usuario: currentUser.usuario,
                rol: currentUser.rol
            }
        });
    }

    async updateMyPhoto(userId: number, fotoUrl: string): Promise<Result<UserEntity, AppError>> {
        const updated = await this.authRepo.updateUserPhoto(userId, fotoUrl);
        if (!updated) {
            return err(new NotFoundError(ERROR_MESSAGES.USER_NOT_FOUND));
        }

        // Emitir evento para notificar que la foto cambió (sin enviar el blob;
        // los clientes la recargan bajo demanda desde /auth/users/:id/foto)
        eventBus.emitEvent('usuario:foto_actualizada', { userId });

        const user = await this.authRepo.getUserById(userId);
        return ok(user as UserEntity);
    }

    async getUserPhotoById(id: number): Promise<Result<string | null, AppError>> {
        return ok(await this.authRepo.getUserPhotoById(id));
    }

    async listUsers(): Promise<Result<UserListItem[], AppError>> {
        return ok(await this.authRepo.listUsers());
    }

    async updateUser(id: number, input: UpdateUserInput, currentUserId?: number): Promise<Result<void, AppError>> {
        if (currentUserId === id && (input.rol !== USER_ROLES.ADMIN || !input.activo)) {
            return err(new BadRequestError('No puedes quitarte el rol de administrador ni desactivar tu propia cuenta.'));
        }

        const passwordHash = input.password ? await bcrypt.hash(input.password, 10) : undefined;
        const updated = await this.authRepo.updateUser(id, input.nombre, input.rol, input.activo, passwordHash);
        if (!updated) {
            return err(new NotFoundError(ERROR_MESSAGES.USER_NOT_FOUND));
        }

        // Si el usuario fue marcado como inactivo, cerrar forzosamente su sesión en tiempo real
        if (!input.activo) {
            console.log(`🔒 Notificando desconexión forzosa para usuario inactivo ID: ${id}`);
            eventBus.emitEvent('usuario:desactivado', {
                userId: id,
                motivo: 'Tu cuenta ha sido desactivada por el administrador.'
            });
        }

        return ok(undefined);
    }

    async deleteUser(id: number, currentUserId?: number): Promise<Result<DeleteUserResult, AppError>> {
        if (currentUserId === id) {
            return err(new BadRequestError('No puedes eliminar tu propia cuenta de administrador.'));
        }

        const result = await this.authRepo.deleteUser(id);
        if (!result.success) {
            return err(new NotFoundError(ERROR_MESSAGES.USER_NOT_FOUND));
        }

        // Emitir evento WebSocket para sacar inmediatamente al usuario al login
        console.log(`🔒 Notificando desconexión forzosa para usuario eliminado ID: ${id}`);
        eventBus.emitEvent('usuario:desactivado', {
            userId: id,
            motivo: 'Tu cuenta ha sido eliminada por el administrador.'
        });

        return ok(result);
    }
}
