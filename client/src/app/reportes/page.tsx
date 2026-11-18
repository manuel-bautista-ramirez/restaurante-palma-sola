import ProtectedRoute from '@/components/auth/ProtectedRoute';
import ReportesPage from '@/views/ReportesPage';
import { USER_ROLES } from '@/constants/domain';

export default function Page() {
  return (
    <ProtectedRoute allowedRoles={[USER_ROLES.ADMIN]}>
      <ReportesPage />
    </ProtectedRoute>
  );
}
