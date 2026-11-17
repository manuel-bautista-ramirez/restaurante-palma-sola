import { networkInterfaces } from 'os';

/**
 * Detección de la IP preferida del host para acceso desde la red local.
 * Prioridad: Wi-Fi > interfaz no-VPN > primera disponible.
 */
export function getPreferredIP(): { interface: string; address: string; isVPN: boolean } | undefined {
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
