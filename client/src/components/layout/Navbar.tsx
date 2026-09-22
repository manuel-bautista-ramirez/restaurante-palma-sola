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
      path: '/mesas',
      icon: 'solar:table-bold',
      roles: ['mesero', 'administrador', 'cajero'],
    },
    {
      label: 'Cocina KDS',
      path: '/cocina',
      icon: 'solar:chef-hat-bold',
      roles: ['cocinero', 'administrador'],
    },
    {
      label: 'Bar BDS',
      path: '/bar',
      icon: 'solar:cup-hot-bold',
      roles: ['barman', 'administrador'],
    },
    {
      label: 'Caja y Cobro',
      path: '/caja',
      icon: 'solar:cash-out-bold',
      roles: ['cajero', 'administrador', 'mesero'],
    },
    {
      label: 'Inventario',
      path: '/inventario',
      icon: 'solar:box-bold',
      roles: ['administrador'],
    },
  ];

  const visibleItems = mounted && user
    ? navItems.filter((item) => item.roles.includes(user.rol))
    : [];

  return (
    <header className="bg-slate-900/95 backdrop-blur-xl border-b border-slate-800 text-white shadow-xl sticky top-0 z-50 transition-all">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex justify-between items-center h-16">
          {/* Logo y Nombre */}
          <Link href="/mesas" className="flex items-center gap-3 group">
            <div className="w-10 h-10 rounded-2xl overflow-hidden bg-slate-800 flex items-center justify-center shadow-lg shadow-emerald-500/20 group-hover:scale-105 transition-transform">
              <Image
                src="/wallpapers/logo.jpg"
                alt="Logo Restaurant Palma Sola"
                width={40}
                height={40}
                className="w-full h-full object-contain"
                style={{ width: 'auto', height: 'auto' }}
              />
            </div>
            <div>
              <span className="font-extrabold text-sm sm:text-base tracking-wider bg-gradient-to-tr from-emerald-300 via-teal-200 to-cyan-300 bg-clip-text text-transparent font-display">
                RESTAURANT PALMA SOLA
              </span>
              <div className="flex items-center gap-1.5">
                <span className="text-[10px] text-slate-400 uppercase font-bold tracking-widest">
                  POS & KDS System
                </span>
              </div>
            </div>
          </Link>

          {/* Navegación por rol en Desktop/Tablet */}
          <nav className="hidden md:flex items-center gap-1.5 bg-slate-950/60 p-1.5 rounded-2xl border border-slate-800/80">
            {visibleItems.map((item) => {
              const isActive = pathname?.startsWith(item.path);
              return (
                <Link
                  key={item.path}
                  href={item.path}
                  className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs sm:text-sm font-semibold transition-all duration-200 ${
                    isActive
                      ? 'bg-gradient-to-tr from-emerald-600 to-teal-600 text-white shadow-md shadow-emerald-600/30'
                      : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
                  }`}
                >
                  <Icon icon={item.icon} className="w-4 h-4" />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>

          {/* Estado en vivo + Usuario + Logout */}
          <div className="flex items-center gap-3">
            {/* Indicador de WebSocket Online */}
            <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-950/60 border border-emerald-600/40 text-emerald-400 text-xs font-semibold shadow-inner">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
              </span>
              <Icon icon="solar:wi-fi-bold" className="w-3.5 h-3.5 text-emerald-400" />
              <span className="hidden sm:inline font-bold">En Vivo</span>
            </div>

            {/* Perfil */}
            {mounted && user && (
              <div className="flex items-center gap-2 pl-3 border-l border-slate-800">
                <div className="w-8 h-8 rounded-xl bg-slate-800 flex items-center justify-center border border-slate-700">
                  <Icon icon="solar:user-bold" className="w-4 h-4 text-slate-300" />
                </div>
                <div className="text-right hidden sm:block">
                  <p className="text-xs font-bold text-slate-200 leading-tight">
                    {user.nombre}
                  </p>
                  <p className="text-[10px] uppercase font-extrabold text-emerald-400 tracking-wider">
                    {user.rol}
                  </p>
                </div>
                <button
                  onClick={handleLogout}
                  title="Cerrar sesión"
                  className="p-2 text-slate-400 hover:text-rose-400 hover:bg-slate-800/80 rounded-xl transition-all cursor-pointer"
                >
                  <Icon icon="solar:logout-2-bold" className="w-4 h-4" />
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
