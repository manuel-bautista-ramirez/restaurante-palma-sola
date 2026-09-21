import express from 'express';
import cors from 'cors';
import morgan from 'morgan';
import authRoutes from './routes/auth';
import mesasRoutes from './routes/mesas';
import productosRoutes from './routes/productos';
import pedidosRoutes from './routes/pedidos';
import cuentasRoutes from './routes/cuentas';
import pagosRoutes from './routes/pagos';
import inventarioRoutes from './routes/inventario';
import reportesRoutes from './routes/reportes';
import { requestIdMiddleware } from './core/middlewares/requestId';
import { errorHandler } from './core/middlewares/errorHandler';

const app = express();

app.use(requestIdMiddleware);
app.use(cors({
    origin: [
        'http://localhost:5173',
        'http://localhost:5174',
        'http://localhost:3000',
        'http://192.168.1.15:3000',  // Red local (LAN)
        'http://26.197.133.80:3000', // Red Hamachi
    ],
    credentials: true
}));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(morgan('dev'));

// Endpoints base y de comprobación de salud
app.get('/', (_req, res) => {
    res.json({
        status: 'OK',
        service: 'Restaurante La Palma Sola API (Clean Arch)',
        timestamp: new Date().toISOString()
    });
});
app.get('/api/health', (_req, res) => {
    res.json({
        status: 'OK',
        service: 'Restaurante La Palma Sola API (Clean Arch)',
        timestamp: new Date().toISOString()
    });
});

// Rutas de la API REST
app.use('/api/auth', authRoutes);
app.use('/api/mesas', mesasRoutes);
app.use('/api/productos', productosRoutes);
app.use('/api/pedidos', pedidosRoutes);
app.use('/api/cuentas', cuentasRoutes);
app.use('/api/pagos', pagosRoutes);
app.use('/api/inventario', inventarioRoutes);
app.use('/api/reportes', reportesRoutes);

// Ruta no encontrada (404)
app.use((req, res) => {
    res.status(404).json({
        status: 'error',
        statusCode: 404,
        message: `Ruta no encontrada: ${req.method} ${req.originalUrl}`
    });
});

// Middleware centralizado de manejo de errores
app.use(errorHandler);

export default app;
