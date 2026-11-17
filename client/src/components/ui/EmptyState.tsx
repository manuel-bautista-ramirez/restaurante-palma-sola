import Icon from './Icon';

interface EmptyStateProps {
  title: string;
  description: string;
  icon?: string;
  onClose?: () => void;
  actionText?: string;
  onAction?: () => void;
  actionIcon?: string;
  className?: string;
}

export default function EmptyState({
  title,
  description,
  icon = 'solar:x-circle-bold',
  onClose,
  actionText,
  onAction,
  actionIcon,
  className = '',
}: EmptyStateProps) {
  return (
    <div
      className={`absolute left-4 right-4 top-4 bottom-14 flex flex-col items-center justify-center text-center p-8 sm:p-12 bg-slate-900/60 border border-slate-800/80 rounded-3xl backdrop-blur-md min-h-0 shadow-2xl z-20 animate-fade-slide-up ${className}`}
    >
      {/* Botón superior para cerrar la ventana emergente */}
      {onClose && (
        <button
          onClick={onClose}
          type="button"
          className="absolute top-4 right-4 p-2 text-slate-400 hover:text-white bg-slate-800/80 hover:bg-slate-700 border border-slate-700/60 rounded-2xl transition cursor-pointer flex items-center justify-center shadow-md hover:scale-105 active:scale-95 group"
          title="Cerrar"
          aria-label="Cerrar ventana emergente"
        >
          <Icon icon="solar:close-circle-bold" className="w-5 h-5 text-slate-400 group-hover:text-white transition-colors" />
        </button>
      )}

      <div className="w-16 h-16 rounded-3xl bg-slate-800/60 flex items-center justify-center mb-4 text-slate-500 shadow-inner">
        <Icon icon={icon} className="w-8 h-8 text-slate-400/80" />
      </div>

      <h3 className="text-xl font-bold text-white font-display">{title}</h3>
      <p className="text-xs text-slate-400 mt-1 max-w-sm">{description}</p>

      {/* Botón de acción / cerrar principal */}
      {(onAction || onClose) && (
        <button
          type="button"
          onClick={onAction || onClose}
          className="mt-6 px-5 py-2.5 bg-linear-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-extrabold text-xs sm:text-sm rounded-2xl shadow-lg shadow-emerald-950/40 flex items-center gap-2 transition cursor-pointer hover:scale-105 active:scale-95"
        >
          <Icon
            icon={actionIcon || (onClose ? "solar:close-circle-bold" : "solar:arrow-left-bold")}
            className="w-4 h-4"
          />
          <span>{actionText || "Cerrar"}</span>
        </button>
      )}
    </div>
  );
}
