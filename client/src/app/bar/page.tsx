'use client';

import ProtectedRoute from '@/components/auth/ProtectedRoute';
import KdsPage from '@/views/KdsPage';
import { USER_ROLES } from '@/constants/domain';

export default function BarRoutePage() {
  return (
    <ProtectedRoute allowedRoles={[USER_ROLES.BARTENDER, USER_ROLES.ADMIN]}>
      <KdsPage areaOverride="bar" />
    </ProtectedRoute>
  );
}
