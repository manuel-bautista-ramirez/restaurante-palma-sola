import { getAllIPs, getPreferredIP } from '../../scripts/lib/network.mjs';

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
