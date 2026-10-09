'use client';

import { useState, useEffect } from 'react';
import Image from 'next/image';
import { Icon } from '@iconify/react';

export default function Footer() {
  const [hasModal, setHasModal] = useState(false);
  const currentYear = new Date().getFullYear();

  useEffect(() => {
    const checkModal = () => {
      // Detectar si hay modal abierto o diálogo activo en el DOM
      const modal = document.querySelector(
        '.modal-form-producto, .modal-comanda-producto, [role="dialog"], [data-modal="true"]'
      );
      const isModalActive = !!modal;
      setHasModal(isModalActive);
    };

    checkModal();

    const observer = new MutationObserver(() => {
      checkModal();
    });

    if (typeof document !== 'undefined' && document.body) {
      observer.observe(document.body, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['class', 'style', 'hidden', 'role', 'data-modal']
      });
    }

    return () => {
      observer.disconnect();
    };
  }, []);

  if (hasModal) {
    return null;
  }

  return (
    <footer className="fixed bottom-0 left-0 right-0 bg-slate-900/90 backdrop-blur-xl border-t border-slate-800/80 text-slate-400 py-1 sm:py-1.5 transition-all z-20">
      <div className="w-full max-w-7xl mx-auto px-3 sm:px-4 lg:px-6">
        <div className="flex flex-row items-center justify-between gap-2 text-xs">
          {/* Derechos de autor y Versión */}
          <div className="flex items-center gap-2 text-[11px] sm:text-xs text-slate-400 font-medium">
            <span className="font-bold text-slate-300">Restaurante La Palma Sola</span>
            <span className="text-slate-600 hidden sm:inline">•</span>
            <span className="text-slate-500 hidden sm:inline">© {currentYear} RPS</span>
          </div>

          {/* Estado Operativo y Soporte */}
          <div className="flex items-center gap-2 sm:gap-3 text-[11px] sm:text-xs text-slate-400">
            <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-slate-800/80 border border-slate-700/60 text-slate-300">
              <span className="relative flex h-1.5 w-1.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-emerald-500"></span>
              </span>
              <span className="font-semibold text-[10px] sm:text-[11px]">Sistema POS</span>
            </div>

            <div className="hidden sm:flex items-center gap-1 text-slate-400">
              <Icon icon="solar:shield-check-bold" className="w-3.5 h-3.5 text-emerald-400" />
              <span className="text-[10px]">Seguro</span>
            </div>

            <div className="hidden sm:flex items-center gap-1 text-slate-400">
              <Icon icon="solar:bolt-bold" className="w-3.5 h-3.5 text-teal-400" />
              <span className="text-[10px]">Realtime</span>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
