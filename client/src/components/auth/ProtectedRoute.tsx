'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { useAuthStore } from '@/stores/authStore';
import { socketService } from '@/services/socket';

interface ProtectedRouteProps {
  children: ReactNode;
  allowedRoles?: string[];
}

// Evita el parpadeo de pantalla completa al cambiar de pestaña una vez hidratado el cliente
let hasMountedOnce = false;

export default function ProtectedRoute({ children, allowedRoles }: ProtectedRouteProps) {
  const [mounted, setMounted] = useState(hasMountedOnce);
  const { isAuthenticated, user, isInitialized, initAuth, logout } = useAuthStore();
  const router = useRouter();

  useEffect(() => {
    initAuth();
    hasMountedOnce = true;
    setMounted(true);
  }, [initAuth]);

  // Escuchar evento de desconexión en tiempo real por WebSockets
  useEffect(() => {
    const handleLogoutEvent = (data: { userId?: number; motivo?: string }) => {
      if (!data?.userId || (user && Number(user.id) === Number(data.userId))) {
        console.warn('🔒 Sesión cerrada forzosamente por WebSocket:', data);
        logout();
        router.replace('/login');
      }
    };

    socketService.on('sesion_cerrada', handleLogoutEvent);
    socketService.on('usuario_inactivo', handleLogoutEvent);

    return () => {
      socketService.off('sesion_cerrada', handleLogoutEvent);
      socketService.off('usuario_inactivo', handleLogoutEvent);
    };
  }, [user, logout, router]);

  useEffect(() => {
    if (!mounted || !isInitialized) return;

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
