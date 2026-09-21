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
  const configPath = join(__dirname, '..', 'next.config.ts');
  let configContent = readFileSync(configPath, 'utf-8');

  // Extraer las IPs existentes
  const allowedDevOriginsMatch = configContent.match(/allowedDevOrigins:\s*\[([^\]]+)\]/);
  const existingIPs = allowedDevOriginsMatch 
    ? allowedDevOriginsMatch[1].split(',').map(s => s.trim().replace(/'/g, ''))
    : [];

  // Agregar la nueva IP si no existe
  if (!existingIPs.includes(ip)) {
    existingIPs.push(ip);
  }

  // Mantener solo las últimas 5 IPs para no saturar
  const recentIPs = existingIPs.slice(-5);

  // Actualizar allowedDevOrigins
  configContent = configContent.replace(
    /allowedDevOrigins:\s*\[[^\]]+\]/,
    `allowedDevOrigins: [${recentIPs.map(ip => `'${ip}'`).join(', ')}]`
  );

  // Actualizar el destino de la API
  configContent = configContent.replace(
    /destination:\s*'http:\/\/[^:]+:3001\/api\/:path\*'/,
    `destination: 'http://${ip}:3001/api/:path*'`
  );

  writeFileSync(configPath, configContent, 'utf-8');
  console.log(`✅ Configuración actualizada con IP: ${ip}`);
}

const allIPs = getAllIPs();
const preferredIP = getPreferredIP();
const localIP = preferredIP ? preferredIP.address : 'localhost';

console.log('\n========================================');
console.log('🌴 RESTAURANTE LA PALMA SOLA');
console.log('========================================');
console.log('📡 IPs disponibles:');
allIPs.forEach(ip => {
  const indicator = ip === preferredIP ? '⭐ ' : '   ';
  const type = ip.isVPN ? '🔒 VPN' : '📶 Red';
  console.log(`${indicator}${type} (${ip.interface}): ${ip.address}`);
});
console.log('========================================');
console.log(`⭐ IP recomendada: ${localIP}`);
console.log(`🌐 Acceso local: http://localhost:3000`);
console.log(`🌐 Acceso red:  http://${localIP}:3000`);
console.log(`🔗 Backend API: http://${localIP}:3001/api`);
console.log('========================================\n');

// Actualizar la configuración automáticamente
try {
  updateNextConfig(localIP);
  
  // Iniciar Next.js con la IP específica detectada
  // Esto mostrará la IP específica en ambas líneas
  console.log(`🚀 Iniciando Next.js en IP: ${localIP}`);
  
  const nextProcess = spawn('npx', ['next', 'dev', '-p', '3000', '-H', localIP], {
    stdio: 'inherit',
    shell: true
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
