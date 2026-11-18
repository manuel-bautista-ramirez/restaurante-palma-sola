'use client';

import ProtectedRoute from '@/components/auth/ProtectedRoute';
import ComanderoPage from '@/views/ComanderoPage';
import { USER_ROLES } from '@/constants/domain';

export default function ComanderoRoutePage() {
  return (
    <ProtectedRoute allowedRoles={[USER_ROLES.WAITER, USER_ROLES.ADMIN]}>
      <ComanderoPage />
    </ProtectedRoute>
  );
}
