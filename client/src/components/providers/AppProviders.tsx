'use client';

import type { ReactNode } from 'react';
import { useSocketToasts } from '@/services/useSocketToasts';
import ToastContainer from '@/components/ui/ToastContainer';
import ConfirmDialog from '@/components/ui/ConfirmDialog';

export default function AppProviders({ children }: { children: ReactNode }) {
  useSocketToasts();

  return (
    <>
      <ToastContainer />
      <ConfirmDialog />
      {children}
    </>
  );
}
