'use client';

import ProtectedRoute from '@/components/auth/ProtectedRoute';
import ComanderoPage from '@/views/ComanderoPage';

export default function ComanderoRoutePage() {
  return (
    <ProtectedRoute allowedRoles={['mesero', 'administrador']}>
      <ComanderoPage />
    </ProtectedRoute>
  );
}
