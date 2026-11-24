'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/stores/authStore';
import { socketService } from '@/services/socket';
import { SOCKET_EVENTS, USER_ROLES } from '@/constants/domain';;

interface ProtectedRouteProps {
  children: ReactNode;
  allowedRoles?: string[];
}

export default function ProtectedRoute({ children, allowedRoles }: ProtectedRouteProps) {
  const [mounted, setMounted] = useState(false);
  const { isAuthenticated, user, isInitialized, initAuth, logout } = useAuthStore();
  const router = useRouter();

  useEffect(() => {
    initAuth();
    setMounted(true);

    // Timeout de seguridad: si después de 3 segundos no se inicializa,
    // intentar reinicializar
    const timeout = setTimeout(() => {
      if (!isInitialized) {
        console.warn('Auth initialization timeout, retrying...');
        initAuth();
      }
    }, 3000);

    return () => clearTimeout(timeout);
  }, [initAuth, isInitialized]);

  // Escuchar evento de desconexión en tiempo real por WebSockets
  useEffect(() => {
    const handleLogoutEvent = (data: { userId?: number; motivo?: string }) => {
      if (!data?.userId || (user && Number(user.id) === Number(data.userId))) {
        console.warn('🔒 Sesión cerrada forzosamente por WebSocket:', data);
        logout();
        router.replace('/login');
      }
    };

    socketService.on(SOCKET_EVENTS.SESION_CERRADA, handleLogoutEvent);
    socketService.on(SOCKET_EVENTS.USUARIO_INACTIVO, handleLogoutEvent);

    return () => {
      socketService.off(SOCKET_EVENTS.SESION_CERRADA, handleLogoutEvent);
      socketService.off(SOCKET_EVENTS.USUARIO_INACTIVO, handleLogoutEvent);
    };
  }, [user, logout, router]);

  useEffect(() => {
    if (!mounted || !isInitialized) return;

    if (!isAuthenticated) {
      router.replace('/login');
      return;
    }

    if (allowedRoles && user && !allowedRoles.includes(user.rol)) {
      if (user.rol === USER_ROLES.COOK) router.replace('/cocina');
      else if (user.rol === USER_ROLES.BARTENDER) router.replace('/bar');
      else if (user.rol === USER_ROLES.CASHIER) router.replace('/caja');
      else router.replace('/mesas');
    }
  }, [mounted, isInitialized, isAuthenticated, user, allowedRoles, router]);

  if (!mounted || !isInitialized || !isAuthenticated) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-emerald-500"></div>
      </div>
    );
  }

  if (allowedRoles && user && !allowedRoles.includes(user.rol)) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center">
        <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-emerald-500"></div>
      </div>
    );
  }

  return <>{children}</>;
}
