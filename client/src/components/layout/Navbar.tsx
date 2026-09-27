'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname, useRouter } from 'next/navigation';
import { useAuthStore } from '@/stores/authStore';
import { Icon } from '@iconify/react';

export default function Navbar() {
  const [mounted, setMounted] = useState(false);
  const { user, logout } = useAuthStore();
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    setMounted(true);
  }, []);

  const handleLogout = () => {
    logout();
    router.push('/login');
  };

  const navItems = [
    {
      label: 'Plano de Mesas',
      shortLabel: 'Mesas',
      path: '/mesas',
      icon: 'solar:table-bold',
      roles: ['mesero', 'administrador', 'cajero'],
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
      roles: ['administrador', 'cajero'],
    },
    {
      label: 'Administración',
      shortLabel: 'Admin',
      path: '/admin',
      icon: 'solar:settings-bold',
      roles: ['administrador'],
    },
  ];

  const visibleItems = mounted && user
    ? navItems.filter((item) => item.roles.includes(user.rol))
    : [];

  return (
    <header className="bg-slate-900/95 backdrop-blur-xl border-b border-slate-800 text-white shadow-xl sticky top-0 z-50 transition-all">
      <div className="max-w-[1600px] w-full mx-auto px-2 sm:px-4 lg:px-6">
        <div className="flex justify-between items-center h-14 sm:h-16 gap-2 lg:gap-3">
          {/* Logo y Nombre */}
          <Link href="/mesas" className="flex items-center gap-0.5 sm:gap-1 lg:gap-2 group shrink-0">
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
              <span className="hidden sm:inline xl:hidden font-extrabold text-[8px] sm:text-[9px] lg:text-[10px] tracking-wider bg-linear-to-r from-emerald-300 via-teal-200 to-cyan-300 bg-clip-text text-transparent font-display whitespace-nowrap">
                 RESTAURANT PALMA SOLA
              </span>
              <span className="inline sm:hidden font-extrabold text-[6px] sm:text-[7px] tracking-wider bg-linear-to-r from-emerald-300 via-teal-200 to-cyan-300 bg-clip-text text-transparent font-display whitespace-nowrap">
                 RESTAURANT PALMA SOLA
              </span>
            </div>
          </Link>

          {/* Navegación por rol en Desktop/Tablet adaptativa */}
          <nav className="hidden sm:flex items-center gap-0.5 sm:gap-0.5 lg:gap-1 bg-slate-950/60 p-0.5 sm:p-0.5 lg:p-1 rounded-xl border border-slate-800/80 shrink min-w-0 overflow-x-auto no-scrollbar">
            {visibleItems.map((item) => {
              const isActive = pathname?.startsWith(item.path);
              return (
                <Link
                  key={item.path}
                  href={item.path}
                  className={`flex items-center gap-0.5 sm:gap-0.5 lg:gap-1 px-0.5 py-0.5 sm:px-0.5 sm:py-0.5 md:px-1 md:py-0.5 lg:px-2 lg:py-1 rounded-lg text-[6px] sm:text-[7px] md:text-[8px] lg:text-[10px] xl:text-[11px] font-semibold whitespace-nowrap transition-all duration-200 shrink-0 ${
                    isActive
                      ? 'bg-linear-to-r from-emerald-600 to-teal-600 text-white shadow-md shadow-emerald-600/30'
                      : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
                  }`}
                >
                  <Icon icon={item.icon} className="w-1.5 h-1.5 sm:w-2 sm:h-2 md:w-2.5 md:h-2.5 lg:w-3.5 lg:h-3.5 shrink-0" />
                  <span className="hidden lg:inline xl:inline">{item.label}</span>
                  <span className="inline lg:hidden xl:hidden">{item.shortLabel}</span>
                </Link>
              );
            })}
          </nav>

          {/* Estado en vivo + Usuario + Logout */}
          <div className="flex items-center gap-1 sm:gap-1.5 md:gap-2 lg:gap-3 shrink-0">
            {/* Indicador de WebSocket Online */}
            <div
              className="flex items-center justify-center gap-0.5 sm:gap-1 px-0.5 sm:px-1 md:px-1.5 py-0.5 sm:py-1 rounded-full bg-emerald-950/60 border border-emerald-600/40 text-emerald-400 text-[8px] sm:text-[9px] md:text-[10px] font-semibold shadow-inner shrink-0 self-center"
              title="Sistema Conectado"
            >
              <span className="relative flex h-1 w-1 sm:h-1.5 sm:w-1.5 self-center">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-1 w-1 sm:h-1.5 sm:w-1.5 bg-emerald-500"></span>
              </span>
              <Icon icon="solar:wi-fi-bold" className="block w-2.5 h-2.5 sm:w-3 sm:h-3 text-emerald-400 shrink-0 self-center" />
            </div>

            {/* Perfil */}
            {mounted && user && (
              <div className="flex items-center gap-0.5 sm:gap-1 md:gap-2 pl-0.5 sm:pl-1 md:pl-1.5 lg:pl-2.5 border-l border-slate-800 shrink-0">
                <div className="w-4 h-4 sm:w-5 sm:h-5 md:w-6 md:h-6 lg:w-7 lg:h-7 rounded-lg bg-slate-800 flex items-center justify-center border border-slate-700 shrink-0">
                  <Icon icon="solar:user-bold" className="w-2.5 h-2.5 sm:w-3 sm:h-3 md:w-3.5 md:h-3.5 text-slate-300 shrink-0" />
                </div>
                <div className="flex flex-col justify-center items-start min-w-0">
                  <p className="text-[7px] sm:text-[8px] md:text-[9px] lg:text-[10px] xl:text-[11px] font-bold text-slate-200 leading-tight truncate max-w-16 sm:max-w-20 md:max-w-28 lg:max-w-36 xl:max-w-48">
                    {user.nombre.replace(/\s*\([^)]*\)/g, '')}
                  </p>
                  <p className="text-[6px] sm:text-[7px] md:text-[8px] uppercase font-extrabold text-emerald-400 tracking-wider mt-0.5">
                    {user.rol}
                  </p>
                </div>
                <button
                  onClick={handleLogout}
                  title="Cerrar sesión"
                  className="p-0.5 sm:p-0.5 md:p-1 lg:p-1.5 text-slate-400 hover:text-rose-400 hover:bg-slate-800/80 rounded-lg transition-all cursor-pointer shrink-0 ml-0.5 flex items-center justify-center"
                >
                  <Icon icon="solar:logout-2-bold" className="w-2.5 h-2.5 sm:w-3 sm:h-3 md:w-3.5 md:h-3.5 lg:w-4 lg:h-4 shrink-0" />
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Barra de Navegación Móvil Inferior */}
        <div className="md:hidden flex items-center justify-around py-1.5 sm:py-2 border-t border-slate-800/80 gap-1">
          {visibleItems.map((item) => {
            const isActive = pathname?.startsWith(item.path);
            return (
              <Link
                key={item.path}
                href={item.path}
                className={`flex flex-col items-center gap-0.5 sm:gap-1 py-0.5 sm:py-1 px-1.5 sm:px-2 rounded-lg text-[8px] sm:text-[9px] md:text-[10px] font-bold transition-all shrink min-w-0 ${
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
