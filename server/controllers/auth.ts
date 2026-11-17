import { Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { authModel } from '../models/auth.js';
import { eventBus } from '../core/events/eventBus.js';
import * as dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
dotenv.config({ path: join(__dirname, '..', '..', '.env') });

const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET) {
    throw new Error('[Auth] JWT_SECRET no está definido en las variables de entorno.');
}
const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '8h';

export const login = async (req: Request, res: Response) => {
  try {
    const { usuario, password } = req.body;

    if (!usuario || !password) {
      return res.status(400).json({ error: 'Usuario y contraseña son requeridos.' });
    }

    const user = await authModel.findUserByUsername(usuario);

    if (!user) {
      return res.status(401).json({ error: 'Credenciales inválidas.' });
    }

    if (!user.activo) {
      return res.status(403).json({ error: 'Usuario desactivado. Contacte al administrador.' });
    }

    const passwordValido = await bcrypt.compare(password, user.password_hash);

    if (!passwordValido) {
      return res.status(401).json({ error: 'Credenciales inválidas.' });
    }

    const token = jwt.sign(
      { id: user.id, nombre: user.nombre, usuario: user.usuario, rol: user.rol },
      JWT_SECRET,
      { expiresIn: JWT_EXPIRES_IN as any }
    );

    // Enviar token como httpOnly cookie (protegido contra XSS)
    res.cookie('token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production', // Solo HTTPS en producción
      sameSite: 'strict',
      maxAge: 8 * 60 * 60 * 1000, // 8 horas en milisegundos
      path: '/'
    });

    res.json({
      message: 'Inicio de sesión exitoso',
      user: {
        id: user.id,
        nombre: user.nombre,
        usuario: user.usuario,
        rol: user.rol,
        foto_url: user.foto_url
      }
    });
  } catch (err) {
    console.error('Error en login:', err);
    res.status(500).json({ error: 'Error interno del servidor.' });
  }
};

export const register = async (req: Request, res: Response) => {
  try {
    const { nombre, usuario, password, rol } = req.body;

    if (!nombre || !usuario || !password || !rol) {
      return res.status(400).json({ error: 'Todos los campos son requeridos.' });
    }

    const rolesValidos = ['administrador', 'mesero', 'cajero', 'cocinero', 'barman'];
    if (!rolesValidos.includes(rol)) {
      return res.status(400).json({ error: `Rol inválido. Roles válidos: ${rolesValidos.join(', ')}` });
    }

    const exists = await authModel.checkUserExists(usuario);
    if (exists) {
      return res.status(409).json({ error: 'El nombre de usuario ya está en uso.' });
    }

    const password_hash = await bcrypt.hash(password, 10);
    const insertId = await authModel.createUser(nombre, usuario, password_hash, rol);

    res.status(201).json({
      message: 'Usuario registrado exitosamente',
      user: { id: insertId, nombre, usuario, rol }
    });
  } catch (err) {
    console.error('Error en register:', err);
    res.status(500).json({ error: 'Error interno del servidor.' });
  }
};

export const getMe = async (req: Request, res: Response) => {
  try {
    const user = await authModel.getUserById(req.user!.id);

    if (!user) {
      return res.status(404).json({ error: 'Usuario no encontrado.' });
    }

    res.json({ user });
  } catch (err) {
    console.error('Error en getMe:', err);
    res.status(500).json({ error: 'Error interno del servidor.' });
  }
};

export const updateMe = async (req: Request, res: Response) => {
  try {
    const { nombre } = req.body;

    if (!nombre || typeof nombre !== 'string' || nombre.trim().length < 2 || nombre.trim().length > 100) {
      return res.status(400).json({ error: 'Nombre inválido. Debe tener entre 2 y 100 caracteres.' });
    }

    const updated = await authModel.updateUserName(req.user!.id, nombre.trim());
    if (!updated) {
      return res.status(404).json({ error: 'Usuario no encontrado.' });
    }

    // Actualizar token con el nuevo nombre
    const token = jwt.sign(
      { id: req.user!.id, nombre: nombre.trim(), usuario: req.user!.usuario, rol: req.user!.rol },
      JWT_SECRET,
      { expiresIn: JWT_EXPIRES_IN as any }
    );

    // Actualizar cookie
    res.cookie('token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 8 * 60 * 60 * 1000,
      path: '/'
    });

    res.json({
      message: 'Perfil actualizado correctamente.',
      user: {
        id: req.user!.id,
        nombre: nombre.trim(),
        usuario: req.user!.usuario,
        rol: req.user!.rol
      }
    });
  } catch (err) {
    console.error('Error al actualizar perfil:', err);
    res.status(500).json({ error: 'Error al actualizar perfil.' });
  }
};

export const updateMyPhoto = async (req: Request, res: Response) => {
  try {
    const { foto_url } = req.body;

    if (!foto_url || typeof foto_url !== 'string' || foto_url.trim().length === 0) {
      return res.status(400).json({ error: 'URL de foto inválida.' });
    }

    // Validar que sea un base64 válido (data:image/...)
    if (!foto_url.startsWith('data:image/')) {
      return res.status(400).json({ error: 'La foto debe ser una imagen en formato base64.' });
    }

    // Validar tamaño máximo (~5MB en base64 ≈ 3.7MB de imagen; el cliente envía ~50KB)
    if (foto_url.length > 5 * 1024 * 1024) {
      return res.status(400).json({ error: 'La imagen es muy grande. Máximo 4MB.' });
    }

    const updated = await authModel.updateUserPhoto(req.user!.id, foto_url.trim());
    if (!updated) {
      return res.status(404).json({ error: 'Usuario no encontrado.' });
    }

    // Emitir evento para notificar que la foto cambió (sin enviar el blob;
    // los clientes la recargan bajo demanda desde /auth/users/:id/foto)
    eventBus.emitEvent('usuario:foto_actualizada', {
      userId: req.user!.id
    });

    // Obtener usuario actualizado
    const user = await authModel.getUserById(req.user!.id);

    res.json({
      message: 'Foto de perfil actualizada correctamente.',
      user
    });
  } catch (err) {
    console.error('Error al actualizar foto de perfil:', err);
    res.status(500).json({ error: 'Error al actualizar foto de perfil.' });
  }
};

export const logout = async (_req: Request, res: Response) => {
  try {
    // Limpiar cookie httpOnly
    res.clearCookie('token', {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      path: '/'
    });

    // Para implementación futura: registrar logout en logs de auditoría
    res.json({ message: 'Sesión cerrada exitosamente.' });
  } catch (err) {
    console.error('Error al cerrar sesión:', err);
    res.status(500).json({ error: 'Error al cerrar sesión.' });
  }
};

// Sirve la foto de perfil bajo demanda (evita enviar el blob base64
// en cada respuesta de usuario). Acceso: el propio usuario o un administrador.
export const getUserPhoto = async (req: Request, res: Response) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      return res.status(400).json({ error: 'ID de usuario inválido.' });
    }
    if (req.user!.id !== id && req.user!.rol !== 'administrador') {
      return res.status(403).json({ error: 'No autorizado.' });
    }

    const fotoUrl = await authModel.getUserPhotoById(id);
    if (!fotoUrl || typeof fotoUrl !== 'string') {
      return res.status(404).json({ error: 'El usuario no tiene foto de perfil.' });
    }

    const match = fotoUrl.match(/^data:([^;,]+);base64,(.+)$/s);
    if (!match) {
      return res.status(404).json({ error: 'Formato de foto no válido.' });
    }

    const [, mime, base64] = match;
    res.setHeader('Content-Type', mime);
    res.setHeader('Cache-Control', 'private, max-age=60');
    res.send(Buffer.from(base64, 'base64'));
  } catch (err) {
    console.error('Error al obtener foto de perfil:', err);
    res.status(500).json({ error: 'Error al obtener foto de perfil.' });
  }
};

export const listUsers = async (_req: Request, res: Response) => {
  try {
    res.json(await authModel.listUsers());
  } catch (err) {
    console.error('Error al listar usuarios:', err);
    res.status(500).json({ error: 'Error al cargar usuarios.' });
  }
};

export const updateUser = async (req: Request, res: Response) => {
  try {
    const id = Number(req.params.id);
    const { nombre, rol, activo, password } = req.body;
    const rolesValidos = ['administrador', 'mesero', 'cajero', 'cocinero', 'barman'];

    if (
      !Number.isInteger(id) ||
      typeof nombre !== 'string' || nombre.trim().length < 2 || nombre.trim().length > 100 ||
      !rolesValidos.includes(rol) ||
      typeof activo !== 'boolean' ||
      (password !== undefined && password !== '' && (typeof password !== 'string' || password.length < 8 || password.length > 128))
    ) {
      return res.status(400).json({ error: 'Datos de usuario inválidos.' });
    }

    if (req.user?.id === id && (rol !== 'administrador' || !activo)) {
      return res.status(400).json({ error: 'No puedes quitarte el rol de administrador ni desactivar tu propia cuenta.' });
    }

    const passwordHash = password ? await bcrypt.hash(password, 10) : undefined;
    const updated = await authModel.updateUser(id, nombre.trim(), rol, activo, passwordHash);
    if (!updated) return res.status(404).json({ error: 'Usuario no encontrado.' });

    // Si el usuario fue marcado como inactivo, cerrar forzosamente su sesión en tiempo real
    if (!activo) {
      console.log(`🔒 Notificando desconexión forzosa para usuario inactivo ID: ${id}`);
      eventBus.emitEvent('usuario:desactivado', {
        userId: id,
        motivo: 'Tu cuenta ha sido desactivada por el administrador.'
      });
    }

    res.json({ message: 'Usuario actualizado correctamente.' });
  } catch (err) {
    console.error('Error al actualizar usuario:', err);
    res.status(500).json({ error: 'Error al actualizar usuario.' });
  }
};

export const deleteUser = async (req: Request, res: Response) => {
  try {
    const id = Number(req.params.id);

    if (!Number.isInteger(id)) {
      return res.status(400).json({ error: 'ID de usuario inválido.' });
    }

    if (req.user?.id === id) {
      return res.status(400).json({ error: 'No puedes eliminar tu propia cuenta de administrador.' });
    }

    const result = await authModel.deleteUser(id);
    if (!result.success) {
      return res.status(404).json({ error: 'Usuario no encontrado.' });
    }

    // Emitir evento WebSocket para sacar inmediatamente al usuario al login
    console.log(`🔒 Notificando desconexión forzosa para usuario eliminado ID: ${id}`);
    eventBus.emitEvent('usuario:desactivado', {
      userId: id,
      motivo: 'Tu cuenta ha sido eliminada por el administrador.'
    });

    if (result.softDeleted) {
      return res.json({
        message: 'El usuario cuenta con registros históricos asociados (pedidos o ventas). Ha sido desactivado del sistema en lugar de eliminarse por completo para preservar el historial.',
        softDeleted: true
      });
    }

    res.json({ message: 'Usuario eliminado correctamente.', softDeleted: false });
  } catch (err) {
    console.error('Error al eliminar usuario:', err);
    res.status(500).json({ error: 'Error al eliminar usuario.' });
  }
};
