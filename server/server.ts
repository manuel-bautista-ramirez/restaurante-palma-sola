 import * as dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';
import { createServer } from 'http';
import { networkInterfaces } from 'os';
import app from './app.js';
import { setupSockets } from './sockets/index.js';
import { checkConnection } from './config/db.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
dotenv.config({ path: join(__dirname, '..', '.env') });

// Detectar IP dinámicamente (misma lógica que el cliente)
function getPreferredIP() {
  const interfaces = networkInterfaces();
  const ips: Array<{ interface: string; address: string; isVPN: boolean }> = [];

  for (const name of Object.keys(interfaces)) {
    const interfaceInfo = interfaces[name];
    if (!interfaceInfo) continue;
    
    for (const iface of interfaceInfo) {
      if (iface.family === 'IPv4' && !iface.internal) {
        ips.push({
          interface: name,
          address: iface.address,
          isVPN: name.toLowerCase().includes('vpn') || name.toLowerCase().includes('tunnel')
        });
      }
    }
  }

  const wifiIP = ips.find(ip => 
    ip.interface.toLowerCase().includes('wi-fi') || 
    ip.interface.toLowerCase().includes('wireless')
  );
  
  const nonVPNIP = ips.find(ip => !ip.isVPN);
  
  return wifiIP || nonVPNIP || ips[0];
}

const preferredIP = getPreferredIP();
const localIP = preferredIP?.address || 'localhost';

// Pasar la IP detectada al servidor de sockets
process.env.LOCAL_IP = localIP;

const PORT = Number(process.env.PORT) || 3001;

const server = createServer(app);
const io = setupSockets(server);

app.set('io', io);

// Verificar conexión a base de datos antes de levantar el servidor
checkConnection().then((dbInfo) => {
    server.listen(PORT, '0.0.0.0', () => {
        console.log('');
        console.log('=======================================================');
        console.log('  🌴 RESTAURANTE LA PALMA SOLA — API Server');
        console.log('=======================================================');
        console.log(`  🗄️  Base de datos:    ${dbInfo}`);
        console.log('-------------------------------------------------------');
        console.log(`  🚀 Servidor HTTP:    http://localhost:${PORT}/`);
        console.log(`  📡 API REST:         http://localhost:${PORT}/api`);
        console.log(`  🔌 WebSockets:       ws://localhost:${PORT}/ws`);
        console.log(`  💚 Health Check:     http://localhost:${PORT}/api/health`);
        console.log(`  📡 IP de Red:        http://${localIP}:${PORT}/`);
        console.log('=======================================================');
        console.log('');
    });
});
