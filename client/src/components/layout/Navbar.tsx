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
          <Link href="/mesas" className="flex items-center gap-1.5 sm:gap-2 group shrink-0">
            <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-xl overflow-hidden bg-slate-800 flex items-center justify-center shadow-lg shadow-emerald-500/20 group-hover:scale-105 transition-transform shrink-0">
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
              <span className="hidden xl:inline font-extrabold text-[11px] lg:text-xs tracking-wider bg-linear-to-r from-emerald-300 via-teal-200 to-cyan-300 bg-clip-text text-transparent font-display whitespace-nowrap">
                RESTAURANT PALMA SOLA
              </span>
              <span className="hidden sm:inline xl:hidden font-extrabold text-[10px] tracking-wider bg-linear-to-r from-emerald-300 via-teal-200 to-cyan-300 bg-clip-text text-transparent font-display whitespace-nowrap">
                 RESTAURANT PALMA SOLA
              </span>
            </div>
          </Link>

          {/* Navegación por rol en Desktop/Tablet adaptativa */}
          <nav className="hidden md:flex items-center gap-0.5 lg:gap-1 bg-slate-950/60 p-0.5 sm:p-1 rounded-xl border border-slate-800/80 shrink min-w-0 overflow-x-auto no-scrollbar">
            {visibleItems.map((item) => {
              const isActive = pathname?.startsWith(item.path);
              return (
                <Link
                  key={item.path}
                  href={item.path}
                  className={`flex items-center gap-1 lg:gap-1.5 px-2 py-1 lg:px-2.5 lg:py-1.5 rounded-lg text-[10px] lg:text-[11px] font-semibold whitespace-nowrap transition-all duration-200 ${
                    isActive
                      ? 'bg-linear-to-r from-emerald-600 to-teal-600 text-white shadow-md shadow-emerald-600/30'
                      : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
                  }`}
                >
                  <Icon icon={item.icon} className="w-3.5 h-3.5 shrink-0" />
                  <span className="hidden 2xl:inline">{item.label}</span>
                  <span className="inline 2xl:hidden">{item.shortLabel}</span>
                </Link>
              );
            })}
          </nav>

          {/* Estado en vivo + Usuario + Logout */}
          <div className="flex items-center gap-1.5 sm:gap-2 lg:gap-3 shrink-0">
            {/* Indicador de WebSocket Online */}
            <div
              className="flex items-center justify-center gap-1 px-1.5 sm:px-2 py-1 rounded-full bg-emerald-950/60 border border-emerald-600/40 text-emerald-400 text-[10px] font-semibold shadow-inner"
              title="Sistema Conectado"
            >
              <span className="relative flex h-1.5 w-1.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-emerald-500"></span>
              </span>
              <Icon icon="solar:wi-fi-bold" className="block w-3 h-3 text-emerald-400" />
            </div>

            {/* Perfil */}
            {mounted && user && (
              <div className="flex items-center gap-1 sm:gap-2 pl-1.5 sm:pl-2.5 border-l border-slate-800">
                <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg bg-slate-800 flex items-center justify-center border border-slate-700 shrink-0">
                  <Icon icon="solar:user-bold" className="w-3.5 h-3.5 text-slate-300" />
                </div>
                <div className="flex flex-col justify-center">
                  <p className="text-[10px] font-bold text-slate-200 leading-tight truncate max-w-16 sm:max-w-24 md:max-w-28 lg:max-w-36 xl:max-w-44">
                    {user.nombre.replace(/\s*\([^)]*\)/g, '')}
                  </p>
                  <p className="text-[8px] uppercase font-extrabold text-emerald-400 tracking-wider mt-0.5">
                    {user.rol}
                  </p>
                </div>
                <button
                  onClick={handleLogout}
                  title="Cerrar sesión"
                  className="p-1 sm:p-1.5 text-slate-400 hover:text-rose-400 hover:bg-slate-800/80 rounded-lg transition-all cursor-pointer shrink-0 ml-0.5"
                >
                  <Icon icon="solar:logout-2-bold" className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Barra de Navegación Móvil Inferior */}
        <div className="md:hidden flex items-center justify-around py-2 border-t border-slate-800/80">
          {visibleItems.map((item) => {
            const isActive = pathname?.startsWith(item.path);
            return (
              <Link
                key={item.path}
                href={item.path}
                className={`flex flex-col items-center gap-1 py-1 px-3 rounded-lg text-[10px] font-bold transition-all ${
                  isActive
                    ? 'text-emerald-400 font-extrabold'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Icon icon={item.icon} className="w-5 h-5" />
                <span>{item.label.split(' ')[0]}</span>
              </Link>
            );
          })}
        </div>
      </div>
    </header>
  );
}
