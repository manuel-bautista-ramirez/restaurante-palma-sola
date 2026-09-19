'use client';

import ProtectedRoute from '@/components/auth/ProtectedRoute';
import KdsPage from '@/views/KdsPage';

export default function BarRoutePage() {
  return (
    <ProtectedRoute allowedRoles={['barman', 'administrador']}>
      <KdsPage areaOverride="bar" />
    </ProtectedRoute>
  );
}
