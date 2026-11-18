import { create } from 'zustand';

interface ConfirmState {
  /** Mensaje de la confirmación pendiente (null = sin diálogo abierto) */
  message: string | null;
  /** Resuelve la promesa del ask() cuando el usuario elige */
  resolve: ((confirmed: boolean) => void) | null;
  /** Pide confirmación al usuario; resuelve true/false */
  ask: (message: string) => Promise<boolean>;
  /** Responde el diálogo abierto */
  answer: (confirmed: boolean) => void;
}

// Diálogo de confirmación global: reemplaza confirm() nativo.
// Uso: if (!(await confirmDialog('¿Eliminar?'))) return;
export const useConfirmStore = create<ConfirmState>((set, get) => ({
  message: null,
  resolve: null,

  ask: (message) =>
    new Promise<boolean>((resolve) => {
      // Si ya hay uno pendiente, resolverlo como cancelado antes de abrir el nuevo
      get().resolve?.(false);
      set({ message, resolve });
    }),

  answer: (confirmed) => {
    const { resolve } = get();
    set({ message: null, resolve: null });
    resolve?.(confirmed);
  },
}));

/** Helper sin hooks para usar dentro de handlers async */
export const confirmDialog = (message: string): Promise<boolean> =>
  useConfirmStore.getState().ask(message);
