'use client';

/**
 * ModalPortal — wrapper que monta cualquier modal directamente en document.body
 * usando createPortal, evitando el error de React:
 *   "NotFoundError: Failed to execute 'insertBefore' on 'Node'"
 *
 * Uso:
 *   {isOpen && (
 *     <ModalPortal>
 *       <div className="fixed inset-0 z-[100] ...">...</div>
 *     </ModalPortal>
 *   )}
 */

import { ReactNode } from 'react';
import { createPortal } from 'react-dom';

interface ModalPortalProps {
  children: ReactNode;
}

export default function ModalPortal({ children }: ModalPortalProps) {
  if (typeof document === 'undefined') return null;
  return createPortal(children, document.body);
}
