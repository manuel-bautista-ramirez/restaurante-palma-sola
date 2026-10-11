'use client';

import { useState, useEffect } from 'react';
import Image from 'next/image';
import Icon from '@/components/ui/Icon';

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
    <footer className="fixed bottom-0 left-0 right-0 bg-slate-950/95 backdrop-blur-xl border-t border-slate-800/50 text-slate-400 py-1.5 sm:py-2 transition-all z-20">
      <div className="w-full max-w-7xl mx-auto px-2 sm:px-4 lg:px-6">
        <div className="flex flex-row items-center justify-center gap-2 text-xs">
          {/* Derechos de autor */}
          <div className="flex items-center gap-1.5 sm:gap-2 text-[10px] sm:text-xs text-slate-400">
            <span className="text-slate-500">Todos los derechos reservados</span>
            <span className="text-slate-600 hidden sm:inline">•</span>
            <span className="font-bold text-emerald-400">La Palma Sola</span>
            <span className="text-slate-600 hidden sm:inline">•</span>
            <span className="text-slate-500 hidden sm:inline">{currentYear}</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
