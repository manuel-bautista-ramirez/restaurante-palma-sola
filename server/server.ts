 import * as dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { createServer } from 'http';
import app from './app.js';
import { setupSockets } from './sockets/index.js';
import { checkConnection } from './config/db.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
dotenv.config({ path: join(__dirname, '..', '.env') });

const PORT = Number(process.env.PORT) || 3001;

const server = createServer(app);
const io = setupSockets(server);

app.set('io', io);

// Verificar conexión a base de datos antes de iniciar
checkConnection();
server.listen(PORT, '0.0.0.0', () => {
    console.log('');
    console.log('=======================================================');
    console.log('  🌴 RESTAURANTE LA PALMA SOLA — API Server (TS)');
    console.log('=======================================================');
    console.log(`  🚀 Servidor HTTP:    http://localhost:${PORT}/`);
    console.log(`  📡 API REST:         http://localhost:${PORT}/api`);
    console.log(`  🔌 WebSockets:       ws://localhost:${PORT}/ws`);
    console.log(`  💚 Health Check:     http://localhost:${PORT}/api/health`);
    console.log('=======================================================');
    console.log('');
});
