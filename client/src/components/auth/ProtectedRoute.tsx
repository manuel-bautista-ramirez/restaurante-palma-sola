'use client';

import { useEffect, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/stores/authStore';

interface ProtectedRouteProps {
  children: ReactNode;
  allowedRoles?: string[];
}

export default function ProtectedRoute({ children, allowedRoles }: ProtectedRouteProps) {
  const { isAuthenticated, user, isInitialized } = useAuthStore();
  const router = useRouter();

  useEffect(() => {
    if (!isInitialized) return;

    if (!isAuthenticated) {
      router.replace('/login');
      return;
    }

    if (allowedRoles && user && !allowedRoles.includes(user.rol)) {
      if (user.rol === 'cocinero') router.replace('/cocina');
      else if (user.rol === 'barman') router.replace('/bar');
      else if (user.rol === 'cajero') router.replace('/caja');
      else router.replace('/mesas');
    }
  }, [isAuthenticated, user, isInitialized, allowedRoles, router]);

  if (!isInitialized || !isAuthenticated) {
    return null;
  }

  if (allowedRoles && user && !allowedRoles.includes(user.rol)) {
    return null;
  }

  return <>{children}</>;
}
