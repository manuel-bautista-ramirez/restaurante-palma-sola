import { networkInterfaces } from 'os';
import { readFileSync, writeFileSync } from 'fs';
import { spawn } from 'child_process';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

function getAllIPs() {
  const interfaces = networkInterfaces();
  const ips = [];

  for (const name of Object.keys(interfaces)) {
    for (const iface of interfaces[name]) {
      if (iface.family === 'IPv4' && !iface.internal) {
        ips.push({
          interface: name,
          address: iface.address,
          isVPN: name.toLowerCase().includes('vpn') || name.toLowerCase().includes('tunnel')
        });
      }
    }
  }

  return ips;
}

function getPreferredIP() {
  const ips = getAllIPs();
  
  // Preferir WiFi sobre VPN
  const wifiIP = ips.find(ip => 
    ip.interface.toLowerCase().includes('wi-fi') || 
    ip.interface.toLowerCase().includes('wireless')
  );
  
  // Si no hay WiFi, usar la primera que no sea VPN
  const nonVPNIP = ips.find(ip => !ip.isVPN);
  
  return wifiIP || nonVPNIP || ips[0];
}

function updateNextConfig(ip) {
  // No modificamos el archivo, usamos variable de entorno
  console.log(`✅ IP detectada: ${ip} (usando variable de entorno)`);
}

const allIPs = getAllIPs();
const preferredIP = getPreferredIP();
const localIP = preferredIP ? preferredIP.address : 'localhost';

console.log('\n');
console.log('╔══════════════════════════════════════════════════════════════╗');
console.log('║     🌴 RESTAURANTE LA PALMA SOLA - SERVIDOR INICIADO          ║');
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

// Actualizar la configuración automáticamente
try {
  updateNextConfig(localIP);
  
  // Iniciar Next.js escuchando en todas las interfaces (localhost + IP de red)
  console.log(`🚀 Iniciando Next.js en localhost y IP: ${localIP}`);

  // Usar variable de entorno dinámica para la IP
  const env = {
    ...process.env,
    DEV_IP: localIP,
  };

  const nextProcess = spawn('npx', ['next', 'dev', '-p', '3000', '-H', '0.0.0.0'], {
    stdio: 'inherit',
    shell: true,
    env
  });

  nextProcess.on('error', (error) => {
    console.error('❌ Error al iniciar Next.js:', error);
    process.exit(1);
  });

  nextProcess.on('exit', (code) => {
    process.exit(code);
  });
  
} catch (error) {
  console.error('⚠️  Error al actualizar configuración:', error.message);
  console.log('ℹ️  Por favor actualiza manualmente next.config.ts con la IP:', localIP);
}
