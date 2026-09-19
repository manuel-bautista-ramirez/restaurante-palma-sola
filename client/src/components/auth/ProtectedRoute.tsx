import type { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuthStore } from '@/stores/authStore';

interface ProtectedRouteProps {
  children: ReactNode;
  allowedRoles?: string[];
}

export default function ProtectedRoute({ children, allowedRoles }: ProtectedRouteProps) {
  const { isAuthenticated, user, isInitialized } = useAuthStore();

  if (!isInitialized) {
    return null;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles && user && !allowedRoles.includes(user.rol)) {
    if (user.rol === 'cocinero') return <Navigate to="/cocina" replace />;
    if (user.rol === 'barman') return <Navigate to="/bar" replace />;
    if (user.rol === 'cajero') return <Navigate to="/caja" replace />;
    return <Navigate to="/mesas" replace />;
  }

  return <>{children}</>;
}
