'use client';

import ProtectedRoute from '@/components/auth/ProtectedRoute';
import MesasPage from '@/views/MesasPage';

export default function MesasRoutePage() {
  return (
    <ProtectedRoute allowedRoles={['mesero', 'administrador', 'cajero']}>
      <MesasPage />
    </ProtectedRoute>
  );
}
