'use client';

import ProtectedRoute from '@/components/auth/ProtectedRoute';
import KdsPage from '@/views/KdsPage';

export default function CocinaRoutePage() {
  return (
    <ProtectedRoute allowedRoles={['cocinero', 'administrador']}>
      <KdsPage areaOverride="cocina" />
    </ProtectedRoute>
  );
}
