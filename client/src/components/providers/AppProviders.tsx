'use client';

import type { ReactNode } from 'react';
import { useSocketToasts } from '@/services/useSocketToasts';
import ToastContainer from '@/components/ui/ToastContainer';

export default function AppProviders({ children }: { children: ReactNode }) {
  useSocketToasts();

  return (
    <>
      <ToastContainer />
      {children}
    </>
  );
}
