import ProtectedRoute from '@/components/auth/ProtectedRoute';
import ReportesPage from '@/views/ReportesPage';

export default function Page() {
  return (
    <ProtectedRoute allowedRoles={['administrador']}>
      <ReportesPage />
    </ProtectedRoute>
  );
}
