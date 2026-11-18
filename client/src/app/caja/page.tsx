'use client';
import { Suspense } from 'react';
import ProtectedRoute from '@/components/auth/ProtectedRoute';
import CajaPage from '@/views/CajaPage';
import { USER_ROLES } from '@/constants/domain';

export default function CajaRoutePage() {
  return (
    <ProtectedRoute allowedRoles={[USER_ROLES.CASHIER, USER_ROLES.ADMIN, USER_ROLES.WAITER]}>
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
