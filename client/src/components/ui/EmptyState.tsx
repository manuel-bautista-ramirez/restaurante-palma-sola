import Icon from './Icon';

interface EmptyStateProps {
  title: string;
  description: string;
  icon?: string;
}

export default function EmptyState({ title, description, icon = 'solar:x-circle-bold' }: EmptyStateProps) {
  return (
    <div className="absolute left-4 right-4 top-4 bottom-14 flex flex-col items-center justify-center text-center p-12 bg-slate-900/40 border border-slate-800/80 rounded-3xl backdrop-blur-sm min-h-0">
      <div className="w-16 h-16 rounded-3xl bg-slate-800/60 flex items-center justify-center mb-4 text-slate-500">
        <Icon icon={icon} className="w-8 h-8 text-slate-400/60" />
      </div>
      <h3 className="text-xl font-bold text-white font-display">{title}</h3>
      <p className="text-xs text-slate-400 mt-1 max-w-sm">{description}</p>
    </div>
  );
}
