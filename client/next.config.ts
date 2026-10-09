import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  reactStrictMode: false,
  experimental: {
    // El proxy de /api limita el cuerpo a 10MB por defecto; los respaldos pueden ser más grandes
    proxyClientMaxBodySize: '200mb',
  },
  allowedDevOrigins: ['localhost', '127.0.0.1', '0.0.0.0', ...(process.env.DEV_IP ? [process.env.DEV_IP] : [])], // Permitir acceso desde cualquier IP en desarrollo
  async rewrites() {
    const devIP = process.env.DEV_IP || 'localhost';
    return [
      {
        source: '/api/:path*',
        destination: `http://${devIP}:3001/api/:path*`,
      },
    ];
  },
};

export default nextConfig;
