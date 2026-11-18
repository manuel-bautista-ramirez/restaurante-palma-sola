<|open|>argument key="new_string" type="string"<|sep|>'use client';

import { useConfirmStore } from '@/stores/confirmStore';
import ModalPortal from '@/components/ui/ModalPortal';
import Icon from '@/components/ui/Icon';

// Diálogo de confirmación global (reemplaza confirm() nativo).
// Se monta una sola vez en AppProviders y responde al confirmStore.
export default function ConfirmDialog() {
  const { message, answer } = useConfirmStore();

  if (!message) return null;

  return (
    <ModalPortal>
      <div className="fixed inset-0 z-[300] flex items-center justify-center p-4">
        <div
          className="absolute inset-0 bg-black/60 backdrop-blur-sm"
          onClick={() => answer(false)}
        />
        <div className="relative bg-slate-900 border border-slate-700 rounded-2xl shadow-2xl max-w-sm w-full p-5 text-white">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center shrink-0 text-amber-400">
              <Icon icon="solar:danger-triangle-bold" className="w-6 h-6" />
            </div>
            <p className="flex-1 text-sm font-medium text-slate-200 leading-relaxed pt-2">
              {message}
            </p>
          </div>
          <div className="flex gap-2 mt-5 justify-end">
            <button
              onClick={() => answer(false)}
              className="px-4 py-2 rounded-xl text-xs font-bold bg-slate-800 hover:bg-slate-700 text-slate-300 transition"
            >
              Cancelar
            </button>
            <button
              onClick={() => answer(true)}
              className="px-4 py-2 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-500 text-white transition"
            >
              Confirmar
            </button>
          </div>
        </div>
      </div>
    </ModalPortal>
  );
}
