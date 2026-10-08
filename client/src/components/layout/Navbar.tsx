'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname, useRouter } from 'next/navigation';
import { useAuthStore } from '@/stores/authStore';
import { Icon } from '@iconify/react';
import { api } from '@/services/api';

type ConnectionStatus = 'connected' | 'unstable' | 'disconnected';

export default function Navbar() {
  const [mounted, setMounted] = useState(false);
  const { user, logout } = useAuthStore();
  const pathname = usePathname();
  const router = useRouter();
  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>('connected');
  const [consecutiveFailures, setConsecutiveFailures] = useState(0);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    const checkConnection = async () => {
      try {
        const isOnline = await api.checkServerHealth();
        if (isOnline) {
          setConnectionStatus('connected');
          setConsecutiveFailures(0);
        } else {
          setConsecutiveFailures(prev => {
            if (prev >= 2) {
              setConnectionStatus('unstable');
            }
            if (prev >= 5) {
              setConnectionStatus('disconnected');
            }
            return prev + 1;
          });
        }
      } catch (error) {
        setConsecutiveFailures(prev => {
          if (prev >= 2) {
            setConnectionStatus('unstable');
          }
          if (prev >= 5) {
            setConnectionStatus('disconnected');
          }
          return prev + 1;
        });
      }
    };

    // Verificar conexión al montar
    checkConnection();

    // Verificar conexión cada 5 segundos
    const interval = setInterval(checkConnection, 5000);

    return () => clearInterval(interval);
  }, []);

  const handleLogout = () => {
    logout();
    router.push('/login');
  };

  const getConnectionColor = () => {
    switch (connectionStatus) {
      case 'connected':
        return 'border-emerald-600/40 bg-emerald-950/60 text-emerald-400';
      case 'unstable':
        return 'border-amber-600/40 bg-amber-950/60 text-amber-400';
      case 'disconnected':
        return 'border-rose-600/40 bg-rose-950/60 text-rose-400';
    }
  };

  const getConnectionIcon = () => {
    switch (connectionStatus) {
      case 'connected':
        return 'solar:wi-fi-bold';
      case 'unstable':
        return 'solar:danger-circle-bold';
      case 'disconnected':
        return 'solar:close-circle-bold';
    }
  };

  const getConnectionTitle = () => {
    switch (connectionStatus) {
      case 'connected':
        return 'Sistema Conectado';
      case 'unstable':
        return 'Conexión Inestable';
      case 'disconnected':
        return 'Sin Conexión';
    }
  };

  const navItems = [
    {
      label: 'Plano de Mesas',
      shortLabel: 'Mesas',
      path: '/mesas',
      icon: 'solar:server-square-bold',
      roles: ['mesero', 'administrador'],
    },
    {
      label: 'Cocina KDS',
      shortLabel: 'Cocina',
      path: '/cocina',
      icon: 'solar:chef-hat-bold',
      roles: ['cocinero', 'administrador'],
    },
    {
      label: 'Bar BDS',
      shortLabel: 'Bar',
      path: '/bar',
      icon: 'solar:cup-hot-bold',
      roles: ['barman', 'administrador'],
    },
    {
      label: 'Caja y Cobro',
      shortLabel: 'Caja',
      path: '/caja',
      icon: 'solar:cash-out-bold',
      roles: ['cajero', 'administrador', 'mesero'],
    },
    {
      label: 'Ventas y Tickets',
      shortLabel: 'Ventas',
      path: '/ventas',
      icon: 'solar:bill-check-bold',
      roles: ['cajero', 'administrador', 'mesero'],
    },
    {
      label: 'Inventario',
      shortLabel: 'Inventario',
      path: '/inventario',
      icon: 'solar:box-bold',
      roles: ['administrador'],
    },
    {
      label: 'Reportes',
      shortLabel: 'Reportes',
      path: '/reportes',
      icon: 'solar:chart-bold',
      roles: ['administrador'],
    },
    {
      label: 'Administración',
      shortLabel: 'Administrador',
      path: '/admin',
      icon: 'solar:settings-bold',
      roles: ['administrador'],
    },
  ];

  const visibleItems = mounted && user
    ? navItems.filter((item) => item.roles.includes(user.rol))
    : [];

  return (
    <header className="bg-slate-900/95 backdrop-blur-xl border-b border-slate-800 text-white shadow-xl sticky top-0 z-50 transition-all overflow-x-hidden">
      <div className="max-w-[1600px] w-full mx-auto px-3 sm:px-4 lg:px-6 overflow-x-hidden">
        <div className="relative flex justify-between items-center h-14 sm:h-16 gap-2 lg:gap-3 overflow-x-hidden">
          {/* Logo y Nombre */}
          <Link href="/mesas" className="flex items-center gap-0.5 sm:gap-1 lg:gap-2 group shrink-0 overflow-x-hidden">
            <div className="w-5 h-5 sm:w-6 sm:h-6 lg:w-7 lg:h-7 xl:w-8 xl:h-8 rounded-xl overflow-hidden bg-slate-800 flex items-center justify-center shadow-lg shadow-emerald-500/20 group-hover:scale-105 transition-transform shrink-0">
              <Image
                src="/wallpapers/logo.jpg"
                alt="Logo Restaurant Palma Sola"
                width={32}
                height={32}
                className="w-full h-full object-contain"
                style={{ width: 'auto', height: 'auto' }}
              />
            </div>
            <div className="block">
              <span className="hidden xl:inline font-extrabold text-[9px] sm:text-[10px] lg:text-[11px] xl:text-xs tracking-wider bg-linear-to-r from-emerald-300 via-teal-200 to-cyan-300 bg-clip-text text-transparent font-display whitespace-nowrap">
                RESTAURANT PALMA SOLA
              </span>
              <span className="hidden sm:inline xl:hidden font-extrabold text-[8px] sm:text-[9px] lg:text-[10px] tracking-wider bg-linear-to-r from-emerald-300 via-teal-200 to-cyan-300 bg-clip-text text-transparent font-display whitespace-nowrap overflow-hidden">
                 RESTAURANT PALMA SOLA
              </span>
              <span className="inline sm:hidden font-extrabold text-[6px] sm:text-[7px] tracking-wider bg-linear-to-r from-emerald-300 via-teal-200 to-cyan-300 bg-clip-text text-transparent font-display whitespace-nowrap overflow-hidden">
                 RPS
              </span>
            </div>
          </Link>

          {/* Estado en vivo + Usuario + Logout */}
          <div className={`absolute left-1/2 top-1/2 hidden -translate-x-1/2 -translate-y-1/2 items-center justify-center gap-0.5 rounded-full border px-1 py-1 text-[9px] font-semibold shadow-inner shrink-0 md:flex md:px-1.5 md:text-[10px] ${getConnectionColor()}`} title={getConnectionTitle()}>
            {connectionStatus === 'connected' && (
              <span className="relative flex h-1 w-1 sm:h-1.5 sm:w-1.5 self-center">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-1 w-1 sm:h-1.5 sm:w-1.5 bg-emerald-500"></span>
              </span>
            )}
            {connectionStatus === 'unstable' && (
              <span className="relative flex h-1 w-1 sm:h-1.5 sm:w-1.5 self-center">
                <Icon icon="solar:danger-circle-bold" className="text-amber-400" />
              </span>
            )}
            <Icon icon={getConnectionIcon()} className={`block w-2.5 h-2.5 sm:w-3 sm:h-3 shrink-0 self-center ${connectionStatus === 'connected' ? 'text-emerald-400' : connectionStatus === 'unstable' ? 'text-amber-400' : 'text-rose-400'}`} />
          </div>

          <div className="flex items-center gap-1 sm:gap-1.5 md:gap-2 lg:gap-3 shrink-0">
            {/* Perfil */}
            {mounted && user && (
              <div className="relative flex items-center gap-0.5 sm:gap-1 pl-0.5 sm:pl-1 md:pl-1.5 lg:pl-2.5 border-slate-800 shrink-0">
                <div className="flex items-center gap-0.5 sm:gap-1 md:gap-2">
                  <div className="w-4 h-4 sm:w-5 sm:h-5 md:w-6 md:h-6 lg:w-7 lg:h-7 rounded-lg bg-slate-800 flex items-center justify-center border border-slate-700 shrink-0">
                    <Icon icon="solar:user-bold" className="w-2.5 h-2.5 sm:w-3 sm:h-3 md:w-3.5 md:h-3.5 text-slate-300 shrink-0" />
                  </div>
                  <div className="flex shrink-0 flex-col justify-center items-start">
                    <p className="whitespace-nowrap text-[7px] leading-tight font-bold text-slate-200 sm:text-[8px] md:text-[9px] lg:text-[10px] xl:text-[11px]">
                      {user.nombre.replace(/\s*\([^)]*\)/g, '')}
                    </p>
                    <p className="text-[6px] sm:text-[7px] md:text-[8px] uppercase font-extrabold text-emerald-400 tracking-wider mt-0.5">
                      {user.rol}
                    </p>
                  </div>
                </div>
              </div>
            )}
            {mounted && user && (
              <button
                onClick={handleLogout}
                title="Cerrar sesión"
                aria-label="Cerrar sesión"
                className="flex shrink-0 items-center justify-center gap-0.5 rounded-md border border-rose-500/30 bg-rose-950/40 px-1 py-1 text-[8px] font-bold text-rose-300 transition-colors hover:border-rose-400/60 hover:bg-rose-900/60 hover:text-rose-100 sm:gap-1 sm:px-1.5 sm:text-[10px]"
              >
                <Icon icon="solar:logout-2-bold" className="h-3 w-3 shrink-0 sm:h-3.5 sm:w-3.5" />
                <span>Salir</span>
              </button>
            )}
          </div>
        </div>

        <div className="flex justify-center border-t border-slate-800/60 py-1 md:hidden">
          <div className={`flex items-center gap-1 rounded-full border px-2 py-0.5 text-[9px] font-semibold ${getConnectionColor()}`} title={getConnectionTitle()} aria-label={getConnectionTitle()}>
            {connectionStatus === 'connected' && (
              <span className="relative flex h-1.5 w-1.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-500"></span>
              </span>
            )}
            {connectionStatus === 'unstable' && (
              <Icon icon="solar:danger-circle-bold" className="text-amber-400" />
            )}
            <Icon icon={getConnectionIcon()} className={`h-3 w-3 ${connectionStatus === 'connected' ? 'text-emerald-400' : connectionStatus === 'unstable' ? 'text-amber-400' : 'text-rose-400'}`} />
            <span className="hidden sm:inline">{connectionStatus === 'connected' ? 'Conectado' : connectionStatus === 'unstable' ? 'Inestable' : 'Sin conexión'}</span>
          </div>
        </div>

        {/* Navegación de escritorio: ocupa el ancho disponible y se ajusta sin scroll */}
        <nav className="hidden md:flex w-full flex-wrap items-center justify-center gap-1 lg:gap-2 pb-2">
          {visibleItems.map((item) => {
            const isActive = pathname?.startsWith(item.path);
            return (
              <Link
                key={item.path}
                href={item.path}
                className={`flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] xl:text-[11px] font-semibold whitespace-nowrap transition-all duration-200 ${
                  isActive
                    ? 'bg-linear-to-r from-emerald-600 to-teal-600 text-white shadow-md shadow-emerald-600/30'
                    : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
                }`}
              >
                <Icon icon={item.icon} className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden lg:inline">{item.label}</span>
                <span className="inline lg:hidden">{item.shortLabel}</span>
              </Link>
            );
          })}
        </nav>

        {/* Barra de Navegación Móvil Inferior */}
        <div className="md:hidden flex items-center justify-start py-1.5 sm:py-2 border-t border-slate-800/80 gap-1 overflow-x-auto overflow-y-hidden w-full no-scrollbar">
          {visibleItems.map((item) => {
            const isActive = pathname?.startsWith(item.path);
            return (
              <Link
                key={item.path}
                href={item.path}
                className={`flex flex-col items-center gap-0.5 sm:gap-1 py-0.5 sm:py-1 px-2 sm:px-2.5 rounded-lg text-[8px] sm:text-[9px] md:text-[10px] font-bold transition-all shrink-0 min-w-fit ${
                  isActive
                    ? 'text-emerald-400 font-extrabold'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Icon icon={item.icon} className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                <span className="truncate">{item.shortLabel}</span>
              </Link>
            );
          })}
        </div>
      </div>
    </header>
  );
}
