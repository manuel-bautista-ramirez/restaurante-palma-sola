import { networkInterfaces } from 'os';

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

const allIPs = getAllIPs();
const preferredIP = getPreferredIP();
const localIP = preferredIP ? preferredIP.address : 'localhost';

console.log('\n========================================');
console.log('🌴 RESTAURANTE LA PALMA SOLA - SERVER');
console.log('========================================');
console.log('📡 IPs disponibles:');
allIPs.forEach(ip => {
  const indicator = ip === preferredIP ? '⭐ ' : '   ';
  const type = ip.isVPN ? '🔒 VPN' : '📶 Red';
  console.log(`${indicator}${type} (${ip.interface}): ${ip.address}`);
});
console.log('========================================');
console.log(`⭐ IP detectada: ${localIP}`);
console.log(`🌐 API Server: http://${localIP}:3001`);
console.log(`🔌 WebSockets: ws://${localIP}:3001/ws`);
console.log('========================================\n');

// Exportar la IP detectada
export { localIP };