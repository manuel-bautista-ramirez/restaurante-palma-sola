import express from 'express';
import cors from 'cors';
import morgan from 'morgan';
import helmet from 'helmet';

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
import { verificarToken, autorizarRol } from './middleware/auth';

import { requestIdMiddleware } from './core/middlewares/requestId';
import { errorHandler } from './core/middlewares/errorHandler';

const app = express();

// ==========================================
// SEGURIDAD — Cabeceras HTTP seguras
// ==========================================
app.use(helmet({
    // Permite cargar recursos desde la misma red local (tablets, etc.)
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    // No forzar HSTS en entorno local sin HTTPS
    strictTransportSecurity: false,
}));

// ==========================================
// MIDDLEWARES
// ==========================================

app.use(requestIdMiddleware);

// ==========================================
// CORS — Solo orígenes locales permitidos
// ==========================================
const LOCAL_IP = process.env.LOCAL_IP || '';
const ALLOWED_ORIGINS: (string | RegExp)[] = [
    'http://localhost:3000',
    'http://localhost:5173',
    'http://localhost:5174',
    // IPs de red local (tablets / teléfonos de la red del restaurante)
    /^http:\/\/(192\.168\.|10\.|172\.(1[6-9]|2[0-9]|3[01])\.)/,
];
if (LOCAL_IP) ALLOWED_ORIGINS.push(`http://${LOCAL_IP}:3000`);

app.use(cors({
    origin: (origin, callback) => {
        // Permitir peticiones sin origen (apps móviles nativas, curl en desarrollo)
        if (!origin) return callback(null, true);
        const allowed = ALLOWED_ORIGINS.some(o =>
            typeof o === 'string' ? o === origin : o.test(origin)
        );
        if (allowed) {
            callback(null, true);
        } else {
            callback(new Error(`Origen no permitido por CORS: ${origin}`));
        }
    },
    credentials: true
}));

// Respaldos: se monta antes del parser global para admitir archivos grandes
app.use('/api/admin/backups', backupRoutes);

app.use(express.json({ limit: '30mb' }));
app.use(express.urlencoded({ extended: true, limit: '30mb' }));

app.use(morgan(process.env.NODE_ENV === 'production' ? 'combined' : 'dev'));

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

app.get('/api/health', (_req, res) => {
    res.status(200).json({
        status: 'healthy',
        uptime: process.uptime(),
        environment: process.env.NODE_ENV || 'development',
        database: 'connected',
        websocket: 'running',
        websocketPath: '/ws',
        timestamp: new Date().toISOString()
    });
});

app.get('/api/admin/health', verificarToken, autorizarRol('administrador'), (_req, res) => {
    res.status(200).json({
        status: 'healthy',
        uptime: process.uptime(),
        environment: process.env.NODE_ENV || 'development',
        database: 'connected',
        websocket: 'running',
        timestamp: new Date().toISOString()
    });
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
    res.status(404).json({
        status: 'error',
        statusCode: 404,
        message: `Ruta no encontrada: ${req.method} ${req.originalUrl}`
    });
});

// ==========================================
// MANEJO CENTRALIZADO DE ERRORES
// ==========================================

app.use(errorHandler);

export default app;
