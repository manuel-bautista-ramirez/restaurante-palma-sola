'use client';
client/src/app/caja/page.tsx
import { Suspense } from 'react';
import ProtectedRoute from '@/components/auth/ProtectedRoute';
import CajaPage from '@/views/CajaPage';

export default function CajaRoutePage() {
  return (
    <ProtectedRoute allowedRoles={['cajero', 'administrador', 'mesero']}>
      <Suspense
        fallback={
          <div className="min-h-screen bg-slate-950 flex items-center justify-center">
            <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-emerald-500"></div>
          </div>
        }
      >
        <CajaPage />
      </Suspense>
    </ProtectedRoute>
  );
}
