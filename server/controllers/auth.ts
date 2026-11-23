import { Request, Response, NextFunction } from 'express';
import { AuthService } from '../services/auth.service';
import { getLoginCookieConfig, getLogoutCookieConfig } from '../config/cookies.js';
import { requireUser } from '../core/middlewares/requireUser.js';
import { HTTP_STATUS, COOKIE_NAMES, USER_ROLES, AUTH_MESSAGES, ERROR_MESSAGES } from '../constants/index.js';

const ROLES_VALIDOS = Object.values(USER_ROLES);

export class AuthController {
    constructor(private readonly authService: AuthService) {}

    login = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const { usuario, password } = req.body;

            if (!usuario || !password) {
                return res.status(HTTP_STATUS.BAD_REQUEST).json({ error: AUTH_MESSAGES.LOGIN_REQUIRED });
            }

            const result = await this.authService.login(usuario, password);
            if (result.isErr()) return next(result.error);

            // Enviar token como httpOnly cookie (protegido contra XSS)
            res.cookie(COOKIE_NAMES.AUTH_TOKEN, result.value.token, getLoginCookieConfig());

            res.json({
                message: AUTH_MESSAGES.LOGIN_SUCCESS,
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
                return res.status(HTTP_STATUS.BAD_REQUEST).json({ error: AUTH_MESSAGES.REGISTER_REQUIRED });
            }

            const result = await this.authService.register({ nombre, usuario, password, rol });
            if (result.isErr()) return next(result.error);

            res.status(HTTP_STATUS.CREATED).json({
                message: AUTH_MESSAGES.REGISTER_SUCCESS,
                user: result.value
            });
        } catch (err) {
            next(err);
        }
    };

    getMe = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const user = requireUser(req);
            const result = await this.authService.getMe(user.id);
            if (result.isErr()) return next(result.error);
            res.json({ user: result.value });
        } catch (err) {
            next(err);
        }
    };

    updateMe = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const user = requireUser(req);
            const { nombre } = req.body;

            if (!nombre || typeof nombre !== 'string' || nombre.trim().length < 2 || nombre.trim().length > 100) {
                return res.status(HTTP_STATUS.BAD_REQUEST).json({ error: AUTH_MESSAGES.NAME_INVALID });
            }

            const result = await this.authService.updateMe(user.id, user, nombre.trim());
            if (result.isErr()) return next(result.error);

            // Actualizar cookie con el nuevo token
            res.cookie(COOKIE_NAMES.AUTH_TOKEN, result.value.token, getLoginCookieConfig());

            res.json({
                message: AUTH_MESSAGES.PROFILE_UPDATED,
                user: result.value.user
            });
        } catch (err) {
            next(err);
        }
    };

    updateMyPhoto = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const user = requireUser(req);
            const { foto_url } = req.body;

            if (!foto_url || typeof foto_url !== 'string' || foto_url.trim().length === 0) {
                return res.status(HTTP_STATUS.BAD_REQUEST).json({ error: AUTH_MESSAGES.PHOTO_URL_INVALID });
            }

            // Validar que sea un base64 válido (data:image/...)
            if (!foto_url.startsWith('data:image/')) {
                return res.status(HTTP_STATUS.BAD_REQUEST).json({ error: AUTH_MESSAGES.PHOTO_NOT_BASE64 });
            }

            // Validar tamaño máximo (~5MB en base64 ≈ 3.7MB de imagen; el cliente envía ~50KB)
            if (foto_url.length > 5 * 1024 * 1024) {
                return res.status(HTTP_STATUS.BAD_REQUEST).json({ error: AUTH_MESSAGES.PHOTO_TOO_LARGE });
            }

            const result = await this.authService.updateMyPhoto(user.id, foto_url.trim());
            if (result.isErr()) return next(result.error);

            res.json({
                message: AUTH_MESSAGES.PHOTO_UPDATED,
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
            res.json({ message: AUTH_MESSAGES.LOGOUT_SUCCESS });
        } catch (err) {
            next(err);
        }
    };

    // Sirve la foto de perfil bajo demanda (evita enviar el blob base64
    // en cada respuesta de usuario). Acceso: el propio usuario o un administrador.
    getUserPhoto = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const user = requireUser(req);
            const id = Number(req.params.id);
            if (!Number.isInteger(id)) {
                return res.status(HTTP_STATUS.BAD_REQUEST).json({ error: AUTH_MESSAGES.INVALID_USER_ID });
            }
            if (user.id !== id && user.rol !== USER_ROLES.ADMIN) {
                return res.status(HTTP_STATUS.FORBIDDEN).json({ error: ERROR_MESSAGES.UNAUTHORIZED });
            }

            const result = await this.authService.getUserPhotoById(id);
            if (result.isErr()) return next(result.error);

            const fotoUrl = result.value;
            if (!fotoUrl || typeof fotoUrl !== 'string') {
                return res.status(HTTP_STATUS.NOT_FOUND).json({ error: AUTH_MESSAGES.USER_NO_PHOTO });
            }

            const match = fotoUrl.match(/^data:([^;,]+);base64,(.+)$/s);
            if (!match) {
                return res.status(HTTP_STATUS.NOT_FOUND).json({ error: AUTH_MESSAGES.PHOTO_FORMAT_INVALID });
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
                return res.status(HTTP_STATUS.BAD_REQUEST).json({ error: AUTH_MESSAGES.INVALID_USER_DATA });
            }

            const result = await this.authService.updateUser(
                id,
                { nombre: nombre.trim(), rol, activo, password: password || undefined },
                req.user?.id
            );
            if (result.isErr()) return next(result.error);

            res.json({ message: AUTH_MESSAGES.USER_UPDATED });
        } catch (err) {
            next(err);
        }
    };

    deleteUser = async (req: Request, res: Response, next: NextFunction) => {
        try {
            const id = Number(req.params.id);

            if (!Number.isInteger(id)) {
                return res.status(HTTP_STATUS.BAD_REQUEST).json({ error: AUTH_MESSAGES.INVALID_USER_ID });
            }

            const result = await this.authService.deleteUser(id, req.user?.id);
            if (result.isErr()) return next(result.error);

            if (result.value.softDeleted) {
                return res.json({
                    message: AUTH_MESSAGES.USER_SOFT_DELETED,
                    softDeleted: true
                });
            }

            res.json({ message: AUTH_MESSAGES.USER_DELETED, softDeleted: false });
        } catch (err) {
            next(err);
        }
    };
}
