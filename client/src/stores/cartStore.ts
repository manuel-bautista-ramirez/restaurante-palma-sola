import { create } from 'zustand';
import type { Producto } from '@/services/api';

export interface CartItem {
  producto: Producto;
  cantidad: number;
  observaciones?: string;
}

interface CartState {
  mesaId: number | null;
  items: CartItem[];
  setMesaId: (id: number | null) => void;
  addItem: (producto: Producto, observaciones?: string) => void;
  removeItem: (productoId: number) => void;
  updateCantidad: (productoId: number, cantidad: number) => void;
  updateObservaciones: (productoId: number, observaciones?: string) => void;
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
    const existingIndex = items.findIndex((i) => i.producto.id === producto.id);

    if (existingIndex > -1) {
      const updated = [...items];
      updated[existingIndex].cantidad += 1;
      if (observaciones) {
        updated[existingIndex].observaciones = observaciones;
      }
      set({ items: updated });
    } else {
      set({ items: [...items, { producto, cantidad: 1, observaciones }] });
    }
  },

  removeItem: (productoId) => {
    set({ items: get().items.filter((i) => i.producto.id !== productoId) });
  },

  updateCantidad: (productoId, cantidad) => {
    if (cantidad <= 0) {
      get().removeItem(productoId);
      return;
    }
    set({
      items: get().items.map((i) =>
        i.producto.id === productoId ? { ...i, cantidad } : i
      ),
    });
  },

  updateObservaciones: (productoId, observaciones) => {
    set({
      items: get().items.map((i) =>
        i.producto.id === productoId ? { ...i, observaciones: observaciones || undefined } : i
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
