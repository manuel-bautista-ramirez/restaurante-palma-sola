'use client';

import ProtectedRoute from '@/components/auth/ProtectedRoute';
import MesasPage from '@/views/MesasPage';
import { USER_ROLES } from '@/constants/domain';

export default function MesasRoutePage() {
  return (
    <ProtectedRoute allowedRoles={[USER_ROLES.WAITER, USER_ROLES.ADMIN]}>
      <MesasPage />
    </ProtectedRoute>
  );
}
