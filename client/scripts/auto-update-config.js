import { getLocalIP } from '../../scripts/lib/network.mjs';
import { spawn } from 'child_process';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const localIP = getLocalIP();

console.log('\n');
console.log('╔══════════════════════════════════════════════════════════════╗');
console.log('║     🌴 RESTAURANTE LA PALMA SOLA - SERVIDOR INICIADO         ║');
console.log('╚══════════════════════════════════════════════════════════════╝');
console.log('');
console.log('📡 IP DETECTADA:', localIP);
console.log('');
console.log('🌐 ACCESO DESDE OTROS DISPOSITIVOS:');
console.log(`   http://${localIP}:3000`);
console.log('');
console.log('🌐 ACCESO LOCAL:');
console.log('   http://localhost:3000');
console.log('');
console.log('🔗 BACKEND API:');
console.log(`   http://${localIP}:3001/api`);
console.log('');
console.log('══════════════════════════════════════════════════════════════\n');

// La IP se inyecta vía variable de entorno DEV_IP (next.config.ts la lee)
console.log(`✅ IP detectada: ${localIP} (usando variable de entorno)`);

// Iniciar Next.js escuchando en todas las interfaces (localhost + IP de red)
console.log(`🚀 Iniciando Next.js en localhost y IP: ${localIP}`);

const env = {
  ...process.env,
  DEV_IP: localIP,
};

// Lanzar Next directamente con node (sin npx ni shell): evita la resolución
// de npx en Windows y el warning DEP0190, reduciendo el tiempo de arranque.
const nextBin = join(__dirname, '..', 'node_modules', 'next', 'dist', 'bin', 'next');
const nextProcess = spawn(process.execPath, [nextBin, 'dev', '-p', '3000', '-H', '0.0.0.0'], {
  stdio: 'inherit',
  env
});

nextProcess.on('error', (error) => {
  console.error('❌ Error al iniciar Next.js:', error);
  process.exit(1);
});

nextProcess.on('exit', (code) => {
  process.exit(code);
});
