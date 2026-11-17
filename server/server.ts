import { createServer } from 'http';
import app from './app.js';
import { setupSockets } from './sockets/index.js';
import { checkConnection } from './config/db.js';
import { getPreferredIP } from './config/network.js';
import { getEnv } from './config/env.js';
import { PORTS } from './constants/index.js';

const localIP = getPreferredIP()?.address || 'localhost';

// Pasar la IP detectada a los módulos que la necesitan (CORS, sockets)
process.env.LOCAL_IP = localIP;

const PORT = Number(getEnv('PORT')) || PORTS.API;

const server = createServer(app);
const io = setupSockets(server);

app.set('io', io);

// Verificar conexión a base de datos antes de levantar el servidor
checkConnection().then((dbInfo) => {
    server.listen(PORT, '0.0.0.0', () => {
        console.log('');
        console.log('=======================================================');
        console.log('  RESTAURANTE LA PALMA SOLA — API Server');
        console.log('=======================================================');
        console.log(`  Base de datos:    ${dbInfo}`);
        console.log('-------------------------------------------------------');
        console.log(`  Servidor HTTP:    http://localhost:${PORT}/`);
        console.log(`  API REST:         http://localhost:${PORT}/api`);
        console.log(`  WebSockets:       ws://localhost:${PORT}/ws`);
        console.log(`  Health Check:     http://localhost:${PORT}/api/health`);
        console.log(`  IP de Red:        http://${localIP}:${PORT}/`);
        console.log('=======================================================');
        console.log('');
    });
});
