'use client';

import Image from 'next/image';
import { Icon } from '@iconify/react';

export default function Footer() {
  const currentYear = new Date().getFullYear();

  return (
    <footer className="mt-auto bg-slate-900/90 backdrop-blur-xl border-t border-slate-800/80 text-slate-400 py-6 px-4 sm:px-6 lg:px-8 transition-all">
      <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
        {/* Identidad y Logo */}
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-xl overflow-hidden bg-slate-800 flex items-center justify-center border border-slate-700/60 shadow-md shrink-0">
            <Image
              src="/wallpapers/logo.jpg"
              alt="Logo Restaurant Palma Sola"
              width={32}
              height={32}
              className="w-full h-full object-contain"
              style={{ width: 'auto', height: 'auto' }}
            />
          </div>
          <div>
            <p className="font-extrabold text-xs tracking-wider bg-linear-to-r from-emerald-300 via-teal-200 to-cyan-300 bg-clip-text text-transparent font-display">
              RESTAURANT PALMA SOLA
            </p>
            <p className="text-[10px] text-slate-400">
              Sistema Integral de Punto de Venta & Cocina KDS
            </p>
          </div>
        </div>

        {/* Estado Operativo y Soporte */}
        <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-6 text-xs text-slate-400">
          <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-800/60 border border-slate-700/50 text-[11px]">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
            </span>
            <span className="text-slate-300 font-medium">Servidor en línea</span>
          </div>

          <div className="flex items-center gap-1 text-[11px] text-slate-400">
            <Icon icon="solar:shield-check-bold" className="w-3.5 h-3.5 text-emerald-400" />
            <span>Conexión Segura</span>
          </div>

          <div className="flex items-center gap-1 text-[11px] text-slate-400">
            <Icon icon="solar:clock-circle-bold" className="w-3.5 h-3.5 text-teal-400" />
            <span>Sincronización en tiempo real</span>
          </div>
        </div>

        {/* Derechos de autor y Versión */}
        <div className="text-center md:text-right text-[11px] text-slate-400">
          <p>© {currentYear} Restaurante Palma Sola.</p>
          <p className="text-[10px] text-slate-400 mt-0.5">Todos los derechos reservados.</p>
        </div>
      </div>
    </footer>
  );
}
