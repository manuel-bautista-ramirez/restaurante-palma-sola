import type { NextConfig } from 'next';
import path from 'path';

const nextConfig: NextConfig = {
  reactStrictMode: false,
  allowedDevOrigins: ['192.168.1.9', '192.168.1.4', '192.168.1.15', '26.197.133.80', '192.168.1.13'],
  turbopack: {
    root: path.resolve(__dirname, '..'),
  },
  async rewrites() {
    return [
      {
        source: '/api/:path*',
        destination: 'http://192.168.1.13:3001/api/:path*',
      },
    ];
  },
};

export default nextConfig;
