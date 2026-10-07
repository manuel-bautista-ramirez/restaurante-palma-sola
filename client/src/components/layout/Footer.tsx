'use client';

import { useState, useEffect } from 'react';
import Image from 'next/image';
import { Icon } from '@iconify/react';

export default function Footer() {
  const [hasModal, setHasModal] = useState(false);
  const currentYear = new Date().getFullYear();

  useEffect(() => {
    const checkModal = () => {
      // Detectar si hay cualquier modal abierto o backdrop activo en el DOM
      const modal = document.querySelector(
        '.modal-form-producto, .modal-comanda-producto, [role="dialog"], .fixed.inset-0'
      );
      const isModalActive = !!modal;
      setHasModal(isModalActive);
      if (typeof document !== 'undefined' && document.body) {
        if (isModalActive) {
          document.body.style.overflow = 'hidden';
          document.documentElement.style.overflow = 'hidden';
        } else {
          document.body.style.overflow = '';
          document.documentElement.style.overflow = '';
        }
      }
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
        attributeFilter: ['class', 'style', 'hidden']
      });
    }

    return () => {
      observer.disconnect();
      if (typeof document !== 'undefined' && document.body) {
        document.body.style.overflow = '';
        document.documentElement.style.overflow = '';
      }
    };
  }, []);

  if (hasModal) {
    return null;
  }

  return (
    <footer className="lg:fixed bottom-0 left-0 right-0 bg-slate-900/90 backdrop-blur-xl border-t border-slate-800/80 text-slate-400 py-0.5 sm:py-1 transition-all z-20">
      <div className="w-full max-w-7xl mx-auto px-1.5 sm:px-2 lg:px-6">
        <div className="flex flex-col md:flex-row items-center justify-center gap-0.5 sm:gap-1 md:gap-3">

          {/* Derechos de autor y Versión */}
          <div className="text-center text-[7px] sm:text-[8px] md:text-[10px] text-slate-400 leading-none">
            <p>© {currentYear} Restaurante Palma Sola</p>
          </div>

          {/* Estado Operativo y Soporte */}
          <div className="flex flex-wrap items-center justify-center gap-0.5 sm:gap-1 md:gap-2 text-xs text-slate-400">
            <div className="flex items-center gap-0.5 px-0.5 py-0.5 rounded-full bg-slate-800/60 border border-slate-700/50 text-[7px] sm:text-[8px] md:text-[10px]">
              <span className="relative flex h-1 w-1 sm:h-1.5 sm:w-1.5">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-1 w-1 sm:h-1.5 sm:w-1.5 bg-emerald-500"></span>
              </span>
              <span className="text-slate-300 font-medium hidden sm:inline">Online</span>
            </div>

            <div className="flex items-center gap-0.5 text-[7px] sm:text-[8px] md:text-[10px] text-slate-400">
              <Icon icon="solar:shield-check-bold" className="w-2 h-2 sm:w-2.5 sm:h-2.5 md:w-3.5 md:h-3.5 text-emerald-400" />
              <span className="hidden sm:inline">Segura</span>
            </div>

            <div className="flex items-center gap-0.5 text-[7px] sm:text-[8px] md:text-[10px] text-slate-400">
              <Icon icon="solar:clock-circle-bold" className="w-2 h-2 sm:w-2.5 sm:h-2.5 md:w-3.5 md:h-3.5 text-teal-400" />
              <span className="hidden sm:inline">Sync</span>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
