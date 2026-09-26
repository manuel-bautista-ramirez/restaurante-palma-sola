import { create } from 'zustand';
import { api, type Mesa } from '@/services/api';

export interface MesaAtendida {
  mesaId: number;
  meseroId: number;
  meseroNombre: string;
  iniciadoEn: string;
}

interface TableState {
  mesas: Mesa[];
  mesasAtendidas: MesaAtendida[];
  loading: boolean;
  selectedMesa: Mesa | null;
  filtroEstado: string;
  loadMesas: () => Promise<void>;
  updateMesaLocal: (mesaId: number, estado: Mesa['estado']) => void;
  setMesasAtendidas: (mesasAtendidas: MesaAtendida[]) => void;
  setSelectedMesa: (mesa: Mesa | null) => void;
  setFiltroEstado: (estado: string) => void;
}

export const useTableStore = create<TableState>((set, get) => ({
  mesas: [],
  mesasAtendidas: [],
  loading: false,
  selectedMesa: null,
  filtroEstado: 'todos',

  loadMesas: async () => {
    set({ loading: true });
    try {
      const mesas = await api.getMesas();
      set({ mesas, loading: false });
    } catch (err) {
      console.error('Error al cargar mesas:', err);
      set({ loading: false });
    }
  },

  updateMesaLocal: (mesaId, estado) => {
    set({
      mesas: get().mesas.map((m) => (m.id === mesaId ? { ...m, estado } : m)),
      selectedMesa: get().selectedMesa?.id === mesaId
        ? { ...get().selectedMesa!, estado }
        : get().selectedMesa,
    });
  },

  setMesasAtendidas: (mesasAtendidas) => set({ mesasAtendidas }),
  setSelectedMesa: (mesa) => set({ selectedMesa: mesa }),
  setFiltroEstado: (estado) => set({ filtroEstado: estado }),
}));
