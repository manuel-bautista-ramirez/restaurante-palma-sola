import { create } from 'zustand';
import type { Producto } from '@/services/api';

export interface CartItem {
  id: string;
  producto: Producto;
  cantidad: number;
  observaciones?: string;
}

interface CartState {
  mesaId: number | null;
  items: CartItem[];
  setMesaId: (id: number | null) => void;
  addItem: (producto: Producto, observaciones?: string) => void;
  removeItem: (idOrProductId: string | number) => void;
  updateCantidad: (idOrProductId: string | number, cantidad: number) => void;
  updateObservaciones: (idOrProductId: string | number, observaciones: string) => void;
  clearCart: () => void;
  getTotal: () => number;
  getItemCount: () => number;
}

export const useCartStore = create<CartState>((set, get) => ({
  mesaId: null,
  items: [],

  setMesaId: (id) => set({ mesaId: id }),

  addItem: (producto, observaciones) => {
    const { items } = get();
    const obsNormalizada = (observaciones || '').trim();

    // Si ya existe exactamente el mismo producto con las mismas modificaciones, agrupamos
    const existingIndex = items.findIndex(
      (i) => i.producto.id === producto.id && (i.observaciones || '').trim() === obsNormalizada
    );

    if (existingIndex > -1) {
      const updated = [...items];
      updated[existingIndex].cantidad += 1;
      set({ items: updated });
    } else {
      const newItem: CartItem = {
        id: `${producto.id}-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        producto,
        cantidad: 1,
        observaciones: obsNormalizada || undefined,
      };
      set({ items: [...items, newItem] });
    }
  },

  removeItem: (idOrProductId) => {
    set({
      items: get().items.filter(
        (i) => i.id !== idOrProductId && i.producto.id !== idOrProductId
      ),
    });
  },

  updateCantidad: (idOrProductId, cantidad) => {
    if (cantidad <= 0) {
      get().removeItem(idOrProductId);
      return;
    }
    set({
      items: get().items.map((i) =>
        i.id === idOrProductId || i.producto.id === idOrProductId
          ? { ...i, cantidad }
          : i
      ),
    });
  },

  updateObservaciones: (idOrProductId, observaciones) => {
    const obsNormalizada = (observaciones || '').trim();
    set({
      items: get().items.map((i) =>
        i.id === idOrProductId || i.producto.id === idOrProductId
          ? { ...i, observaciones: obsNormalizada || undefined }
          : i
      ),
    });
  },

  clearCart: () => set({ items: [] }),

  getTotal: () => {
    return get().items.reduce(
      (sum, item) => sum + item.producto.precio * item.cantidad,
      0
    );
  },

  getItemCount: () => {
    return get().items.reduce((sum, item) => sum + item.cantidad, 0);
  },
}));

