'use client';

import { Suspense } from 'react';
import ProtectedRoute from '@/components/auth/ProtectedRoute';
import VentasPage from '@/views/VentasPage';

export default function VentasRoutePage() {
  return (
    <ProtectedRoute allowedRoles={['cajero', 'administrador', 'mesero']}>
      <Suspense
        fallback={
          <div className="min-h-screen bg-slate-950 flex items-center justify-center">
            <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-emerald-500"></div>
          </div>
        }
      >
        <VentasPage />
      </Suspense>
    </ProtectedRoute>
  );
}
