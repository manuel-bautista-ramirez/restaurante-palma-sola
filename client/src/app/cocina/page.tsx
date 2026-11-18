'use client';

import ProtectedRoute from '@/components/auth/ProtectedRoute';
import KdsPage from '@/views/KdsPage';
import { USER_ROLES } from '@/constants/domain';

export default function CocinaRoutePage() {
  return (
    <ProtectedRoute allowedRoles={[USER_ROLES.COOK, USER_ROLES.ADMIN]}>
      <KdsPage areaOverride="cocina" />
    </ProtectedRoute>
  );
}
