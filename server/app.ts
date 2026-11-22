import express from 'express';
import cors from 'cors';
import morgan from 'morgan';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import cookieParser from 'cookie-parser';

import authRoutes from './routes/auth';
import mesasRoutes from './routes/mesas';
import productosRoutes from './routes/productos';
import pedidosRoutes from './routes/pedidos';
import cuentasRoutes from './routes/cuentas';
import pagosRoutes from './routes/pagos';
import inventarioRoutes from './routes/inventario';
import reportesRoutes from './routes/reportes';
import ventasRoutes from './routes/ventas';
import printRoutes from './routes/print';
import configuracionRoutes from './routes/configuracion';
import backupRoutes from './routes/backup';
import { verificarToken, autorizarRol } from './core/middlewares/auth';

import { requestIdMiddleware } from './core/middlewares/requestId';
import { createErrorHandler } from './core/middlewares/errorHandler';
import { HTTP_STATUS, RESPONSE_STATUS, USER_ROLES } from './constants/index.js';
import { isProduction, getEnv } from './config/env.js';
import { buildAllowedOrigins, isOriginAllowed, corsRejectionError } from './config/cors.js';

const app = express();

// ==========================================
// SEGURIDAD — Cabeceras HTTP seguras
// ==========================================
app.use(helmet({
    // Permite cargar recursos desde la misma red local (tablets, etc.)
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    // HSTS solo en producción (requiere HTTPS; en HTTP local rompería el sitio)
    strictTransportSecurity: isProduction
        ? { maxAge: 31536000, includeSubDomains: true }
        : false,
}));

// ==========================================
// MIDDLEWARES
// ==========================================

app.use(requestIdMiddleware);

// ==========================================
// RATE LIMITING GLOBAL — Protección contra DoS
// ==========================================
const globalLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutos
    max: 5000, // Aumentado a 5000 peticiones por IP en 15 minutos (para múltiples dispositivos en red local)
    standardHeaders: true,
    legacyHeaders: false,
    message: { error: 'Demasiadas peticiones desde esta IP. Por favor, intente de nuevo más tarde.' },
    skip: (req) => {
        // No aplicar rate limiting a WebSockets
        return req.path === '/ws' || req.path.startsWith('/socket.io/');
    }
});
app.use(globalLimiter);

// ==========================================
// CORS — Política de orígenes compartida con Socket.IO (config/cors.ts)
// ==========================================
const ALLOWED_ORIGINS = buildAllowedOrigins();

app.use(cors({
    origin: (origin, callback) => {
        if (isOriginAllowed(origin, ALLOWED_ORIGINS)) {
            callback(null, true);
        } else {
            callback(corsRejectionError(origin));
        }
    },
    credentials: true, // Habilitar cookies para httpOnly
}));

// Cookie parser antes de las rutas: verificarToken depende de req.cookies.
// No consume el body, así que puede ir antes de express.json sin problema.
app.use(cookieParser());

// Respaldos: se monta antes del parser JSON global porque tiene su propio
// límite de body (100MB) dentro de su router.
app.use('/api/admin/backups', backupRoutes);

// Límites de payload reducidos para prevenir DoS
// Para endpoints normales: 1MB es suficiente
// Para archivos grandes (backups): rutas específicas tienen sus propios límites
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true, limit: '1mb' }));

app.use(morgan(isProduction ? 'combined' : 'dev'));

// ==========================================
// ENDPOINT RAÍZ DEL SERVIDOR
// GET /
// ==========================================

app.get('/', (_req, res) => {
    res.json({
        status: 'OK',
        service: 'Restaurante La Palma Sola API',
        message: 'Servidor HTTP funcionando correctamente.',
        version: '1.0.0',
        timestamp: new Date().toISOString()
    });
});

// ==========================================
// ENDPOINT BASE DE LA API
// GET /api
// ==========================================

app.get('/api', (_req, res) => {
    res.json({
        status: 'OK',
        message: 'Bienvenido a la API REST del Restaurante La Palma Sola.',
        version: 'v1',
        documentation: '/api/docs',
        endpoints: [
            '/api/auth',
            '/api/mesas',
            '/api/productos',
            '/api/pedidos',
            '/api/cuentas',
            '/api/pagos',
            '/api/inventario',
            '/api/reportes',
            '/api/ventas',
            '/api/health'
        ],
        timestamp: new Date().toISOString()
    });
});

// ==========================================
// HEALTH CHECK
// GET /api/health
// ==========================================

const healthPayload = () => ({
    status: 'healthy',
    uptime: process.uptime(),
    environment: getEnv('NODE_ENV', 'development'),
    database: 'connected',
    websocket: 'running',
    timestamp: new Date().toISOString()
});

app.get('/api/health', (_req, res) => {
    res.status(HTTP_STATUS.OK).json({ ...healthPayload(), websocketPath: '/ws' });
});

app.get('/api/admin/health', verificarToken, autorizarRol(USER_ROLES.ADMIN), (_req, res) => {
    res.status(HTTP_STATUS.OK).json(healthPayload());
});

// ==========================================
// RUTAS DE LA API REST
// ==========================================

app.use('/api/auth', authRoutes);
app.use('/api/mesas', mesasRoutes);
app.use('/api/productos', productosRoutes);
app.use('/api/pedidos', pedidosRoutes);
app.use('/api/cuentas', cuentasRoutes);
app.use('/api/pagos', pagosRoutes);
app.use('/api/inventario', inventarioRoutes);
app.use('/api/reportes', reportesRoutes);
app.use('/api/ventas', ventasRoutes);
app.use('/api/print', printRoutes);
app.use('/api/configuracion', configuracionRoutes);

// ==========================================
// RUTA NO ENCONTRADA
// ==========================================

app.use((req, res) => {
    res.status(HTTP_STATUS.NOT_FOUND).json({
        status: RESPONSE_STATUS.ERROR,
        statusCode: HTTP_STATUS.NOT_FOUND,
        message: `Ruta no encontrada: ${req.method} ${req.originalUrl}`
    });
});

// ==========================================
// MANEJO CENTRALIZADO DE ERRORES
// ==========================================

app.use(createErrorHandler());

export default app;
