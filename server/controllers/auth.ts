import { Request, Response, NextFunction } from 'express';
import { AuthService } from '../services/auth.service';
import { getLoginCookieConfig, getLogoutCookieConfig } from '../config/cookies.js';
import { HTTP_STATUS, ERROR_MESSAGES, COOKIE_NAMES, USER_ROLES } from '../constants/index.js';

const ROLES_VALIDOS = Object.values(USER_ROLES);

export class AuthController {
    constructor(private readonly authService: AuthService) {}

    login = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const { usuario, password } = req.body;

            if (!usuario || !password) {
                return res.status(HTTP_STATUS.BAD_REQUEST).json({ error: 'Usuario y contraseña son requeridos.' });
            }

            const result = await this.authService.login(usuario, password);
            if (result.isErr()) return next(result.error);

            // Enviar token como httpOnly cookie (protegido contra XSS)
            res.cookie(COOKIE_NAMES.AUTH_TOKEN, result.value.token, getLoginCookieConfig());

            res.json({
                message: 'Inicio de sesión exitoso',
                user: result.value.user
            });
        } catch (err) {
            next(err);
        }
    };

    register = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const { nombre, usuario, password, rol } = req.body;

            if (!nombre || !usuario || !password || !rol) {
                return res.status(HTTP_STATUS.BAD_REQUEST).json({ error: 'Todos los campos son requeridos.' });
            }

            const result = await this.authService.register({ nombre, usuario, password, rol });
            if (result.isErr()) return next(result.error);

            res.status(HTTP_STATUS.CREATED).json({
                message: 'Usuario registrado exitosamente',
                user: result.value
            });
        } catch (err) {
            next(err);
        }
    };

    getMe = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const result = await this.authService.getMe(req.user!.id);
            if (result.isErr()) return next(result.error);
            res.json({ user: result.value });
        } catch (err) {
            next(err);
        }
    };

    updateMe = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const { nombre } = req.body;

            if (!nombre || typeof nombre !== 'string' || nombre.trim().length < 2 || nombre.trim().length > 100) {
                return res.status(HTTP_STATUS.BAD_REQUEST).json({ error: 'Nombre inválido. Debe tener entre 2 y 100 caracteres.' });
            }

            const result = await this.authService.updateMe(req.user!.id, req.user!, nombre.trim());
            if (result.isErr()) return next(result.error);

            // Actualizar cookie con el nuevo token
            res.cookie(COOKIE_NAMES.AUTH_TOKEN, result.value.token, getLoginCookieConfig());

            res.json({
                message: 'Perfil actualizado correctamente.',
                user: result.value.user
            });
        } catch (err) {
            next(err);
        }
    };

    updateMyPhoto = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const { foto_url } = req.body;

            if (!foto_url || typeof foto_url !== 'string' || foto_url.trim().length === 0) {
                return res.status(HTTP_STATUS.BAD_REQUEST).json({ error: 'URL de foto inválida.' });
            }

            // Validar que sea un base64 válido (data:image/...)
            if (!foto_url.startsWith('data:image/')) {
                return res.status(HTTP_STATUS.BAD_REQUEST).json({ error: 'La foto debe ser una imagen en formato base64.' });
            }

            // Validar tamaño máximo (~5MB en base64 ≈ 3.7MB de imagen; el cliente envía ~50KB)
            if (foto_url.length > 5 * 1024 * 1024) {
                return res.status(HTTP_STATUS.BAD_REQUEST).json({ error: 'La imagen es muy grande. Máximo 4MB.' });
            }

            const result = await this.authService.updateMyPhoto(req.user!.id, foto_url.trim());
            if (result.isErr()) return next(result.error);

            res.json({
                message: 'Foto de perfil actualizada correctamente.',
                user: result.value
            });
        } catch (err) {
            next(err);
        }
    };

    logout = async (_req: Request, res: Response, next: NextFunction) => {
        try {
            // Limpiar cookie httpOnly
            res.clearCookie(COOKIE_NAMES.AUTH_TOKEN, getLogoutCookieConfig());

            // Para implementación futura: registrar logout en logs de auditoría
            res.json({ message: 'Sesión cerrada exitosamente.' });
        } catch (err) {
            next(err);
        }
    };

    // Sirve la foto de perfil bajo demanda (evita enviar el blob base64
    // en cada respuesta de usuario). Acceso: el propio usuario o un administrador.
    getUserPhoto = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const id = Number(req.params.id);
            if (!Number.isInteger(id)) {
                return res.status(HTTP_STATUS.BAD_REQUEST).json({ error: 'ID de usuario inválido.' });
            }
            if (req.user!.id !== id && req.user!.rol !== USER_ROLES.ADMIN) {
                return res.status(HTTP_STATUS.FORBIDDEN).json({ error: 'No autorizado.' });
            }

            const result = await this.authService.getUserPhotoById(id);
            if (result.isErr()) return next(result.error);

            const fotoUrl = result.value;
            if (!fotoUrl || typeof fotoUrl !== 'string') {
                return res.status(HTTP_STATUS.NOT_FOUND).json({ error: 'El usuario no tiene foto de perfil.' });
            }

            const match = fotoUrl.match(/^data:([^;,]+);base64,(.+)$/s);
            if (!match) {
                return res.status(HTTP_STATUS.NOT_FOUND).json({ error: 'Formato de foto no válido.' });
            }

            const [, mime, base64] = match;
            res.setHeader('Content-Type', mime);
            res.setHeader('Cache-Control', 'private, max-age=60');
            res.send(Buffer.from(base64, 'base64'));
        } catch (err) {
            next(err);
        }
    };

    listUsers = async (_req: Request, res: Response, next: NextFunction) => {
        try {
            const result = await this.authService.listUsers();
            if (result.isErr()) return next(result.error);
            res.json(result.value);
        } catch (err) {
            next(err);
        }
    };

    updateUser = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const id = Number(req.params.id);
            const { nombre, rol, activo, password } = req.body;

            if (
                !Number.isInteger(id) ||
                typeof nombre !== 'string' || nombre.trim().length < 2 || nombre.trim().length > 100 ||
                !ROLES_VALIDOS.includes(rol) ||
                typeof activo !== 'boolean' ||
                (password !== undefined && password !== '' && (typeof password !== 'string' || password.length < 8 || password.length > 128))
            ) {
                return res.status(HTTP_STATUS.BAD_REQUEST).json({ error: 'Datos de usuario inválidos.' });
            }

            const result = await this.authService.updateUser(
                id,
                { nombre: nombre.trim(), rol, activo, password: password || undefined },
                req.user?.id
            );
            if (result.isErr()) return next(result.error);

            res.json({ message: 'Usuario actualizado correctamente.' });
        } catch (err) {
            next(err);
        }
    };

    deleteUser = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const id = Number(req.params.id);

            if (!Number.isInteger(id)) {
                return res.status(HTTP_STATUS.BAD_REQUEST).json({ error: 'ID de usuario inválido.' });
            }

            const result = await this.authService.deleteUser(id, req.user?.id);
            if (result.isErr()) return next(result.error);

            if (result.value.softDeleted) {
                return res.json({
                    message: 'El usuario cuenta con registros históricos asociados (pedidos o ventas). Ha sido desactivado del sistema en lugar de eliminarse por completo para preservar el historial.',
                    softDeleted: true
                });
            }

            res.json({ message: 'Usuario eliminado correctamente.', softDeleted: false });
        } catch (err) {
            next(err);
        }
    };
}
