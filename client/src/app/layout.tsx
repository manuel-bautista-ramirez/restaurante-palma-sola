import type { Metadata } from 'next';
import './globals.css';
import AppProviders from '@/components/providers/AppProviders';
import { Analytics } from '@vercel/analytics/next';

export const metadata: Metadata = {
  title: 'Restaurante La Palma Sola — POS & KDS',
  description: 'Sistema integral de punto de venta, comandas y visualización de cocina en tiempo real',
  icons: {
    icon: '/favicon.svg',
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="es" suppressHydrationWarning>
      <body className="bg-slate-950 text-slate-100 min-h-screen antialiased selection:bg-emerald-500 selection:text-white" suppressHydrationWarning>
        <AppProviders>{children}</AppProviders>
        <Analytics />
      </body>
    </html>
  );
}
