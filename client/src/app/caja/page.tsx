'use client';

import ProtectedRoute from '@/components/auth/ProtectedRoute';
import CajaPage from '@/views/CajaPage';

export default function CajaRoutePage() {
  return (
    <ProtectedRoute allowedRoles={['cajero', 'administrador']}>
      <CajaPage />
    </ProtectedRoute>
  );
}
