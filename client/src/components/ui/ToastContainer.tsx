import { useToastStore, type ToastType } from '@/stores/toastStore';
import Icon from '@/components/ui/Icon';

const TOAST_THEMES: Record<
  ToastType,
  {
    icon: string;
    border: string;
    iconColor: string;
    progressColor: string;
    badgeBg: string;
  }
> = {
  order: {
    icon: 'solar:fire-bold',
    border: 'border-amber-500/60 shadow-amber-500/20',
    iconColor: 'text-amber-400',
    progressColor: 'bg-amber-500',
    badgeBg: 'bg-amber-500/10 border-amber-500/30',
  },
  ready: {
    icon: 'solar:bell-bing-bold',
    border: 'border-purple-500/60 shadow-purple-500/20',
    iconColor: 'text-purple-400',
    progressColor: 'bg-purple-500',
    badgeBg: 'bg-purple-500/10 border-purple-500/30',
  },
  success: {
    icon: 'solar:check-circle-bold',
    border: 'border-emerald-500/60 shadow-emerald-500/20',
    iconColor: 'text-emerald-400',
    progressColor: 'bg-emerald-500',
    badgeBg: 'bg-emerald-500/10 border-emerald-500/30',
  },
  info: {
    icon: 'solar:info-circle-bold',
    border: 'border-cyan-500/60 shadow-cyan-500/20',
    iconColor: 'text-cyan-400',
    progressColor: 'bg-cyan-500',
    badgeBg: 'bg-cyan-500/10 border-cyan-500/30',
  },
  warning: {
    icon: 'solar:danger-triangle-bold',
    border: 'border-rose-500/60 shadow-rose-500/20',
    iconColor: 'text-rose-400',
    progressColor: 'bg-rose-500',
    badgeBg: 'bg-rose-500/10 border-rose-500/30',
  },
};

export default function ToastContainer() {
  const { toasts, removeToast } = useToastStore();

  if (toasts.length === 0) return null;

  return (
    <div className="fixed top-5 right-5 z-[9999] flex flex-col gap-3 max-w-sm w-full pointer-events-none">
      {toasts.map((toast) => {
        const theme = TOAST_THEMES[toast.type] || TOAST_THEMES.info;
        const durationSec = ((toast.duration || 4500) / 1000).toFixed(1);

        return (
          <div
            key={toast.id}
            className={`pointer-events-auto bg-slate-900/95 backdrop-blur-2xl border ${theme.border} rounded-2xl shadow-2xl p-4 overflow-hidden relative animate-toast-slide-in text-white`}
          >
            <div className="flex items-start gap-3">
              <div
                className={`w-10 h-10 rounded-xl ${theme.badgeBg} border flex items-center justify-center shrink-0 ${theme.iconColor}`}
              >
                <Icon icon={theme.icon} className="w-6 h-6 animate-pulse-subtle" />
              </div>

              <div className="flex-1 min-w-0">
                <h4 className="font-black text-sm text-white font-display leading-tight truncate">
                  {toast.title}
                </h4>
                {toast.description && (
                  <p className="text-xs text-slate-300 font-medium leading-relaxed mt-0.5">
                    {toast.description}
                  </p>
                )}
              </div>

              <button
                onClick={() => removeToast(toast.id)}
                className="text-slate-500 hover:text-slate-300 p-1 rounded-lg hover:bg-slate-800 transition"
              >
                <Icon icon="solar:close-circle-bold" className="w-4 h-4" />
              </button>
            </div>

            {/* Barra de progreso de auto-dismiss */}
            <div className="absolute bottom-0 left-0 right-0 h-1 bg-slate-800/80">
              <div
                className={`h-full ${theme.progressColor} animate-toast-progress`}
                style={{ animationDuration: `${durationSec}s` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
