import { getLocalIP } from '../../scripts/lib/network.mjs';

const localIP = getLocalIP();

console.log('\n========================================');
console.log('🌴 RESTAURANTE LA PALMA SOLA - SERVER');
console.log('========================================');
console.log(`⭐ IP detectada: ${localIP}`);
console.log(`🌐 API Server: http://${localIP}:3001`);
console.log(`🔌 WebSockets: ws://${localIP}:3001/ws`);
console.log('========================================\n');

// Exportar la IP detectada
export { localIP };
