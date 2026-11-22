import { networkInterfaces } from 'os';

/**
 * Descubrimiento de interfaces de red IPv4 (sin loopback).
 * Compartido por los scripts de arranque/diagnóstico del monorepo.
 */

export function getAllIPs() {
  const interfaces = networkInterfaces();
  const ips = [];

  for (const name of Object.keys(interfaces)) {
    const iface = interfaces[name];
    if (!iface) continue;
    for (const addr of iface) {
      if (addr.family === 'IPv4' && !addr.internal) {
        ips.push({
          interface: name,
          address: addr.address,
          isVPN: name.toLowerCase().includes('vpn') || name.toLowerCase().includes('tunnel')
        });
      }
    }
  }

  return ips;
}

export function getPreferredIP() {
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

/** IP preferida lista para usar en URLs; 'localhost' si no hay interfaces externas. */
export function getLocalIP() {
  const preferred = getPreferredIP();
  return preferred ? preferred.address : 'localhost';
}
