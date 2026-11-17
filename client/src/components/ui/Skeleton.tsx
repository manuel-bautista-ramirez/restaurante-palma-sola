interface SkeletonProps {
  className?: string;
}

export function Skeleton({ className = '' }: SkeletonProps) {
  return (
    <div
      aria-hidden="true"
      className={`skeleton-shimmer rounded-xl bg-slate-800/80 ${className}`}
    />
  );
}

export function MesasSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Cargando plano de salón"
      className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3.5 sm:gap-4 auto-rows-min pb-4 animate-fade-slide-up"
    >
      {Array.from({ length: 10 }).map((_, i) => (
        <div
          key={i}
          className="rounded-2xl border border-slate-800/80 bg-slate-900/70 p-4 space-y-3 shadow-lg"
        >
          <div className="flex items-center justify-between">
            <Skeleton className="h-7 w-16 rounded-lg" />
            <Skeleton className="h-5 w-20 rounded-full" />
          </div>
          <div className="space-y-2 pt-1">
            <Skeleton className="h-3.5 w-3/4 rounded-md" />
            <Skeleton className="h-3 w-1/2 rounded-md" />
          </div>
          <div className="flex items-center justify-between pt-2 border-t border-slate-800/60">
            <Skeleton className="h-4 w-14 rounded-md" />
            <Skeleton className="h-6 w-16 rounded-lg" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function KdsSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Cargando comandas"
      className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 pb-4 animate-fade-slide-up"
    >
      {Array.from({ length: 6 }).map((_, i) => (
        <div
          key={i}
          className="rounded-2xl border border-slate-800/80 bg-slate-900/70 overflow-hidden shadow-lg"
        >
          <div className="p-3.5 border-b border-slate-800/70 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <Skeleton className="h-9 w-9 rounded-xl" />
              <div className="space-y-1.5">
                <Skeleton className="h-4 w-24 rounded-md" />
                <Skeleton className="h-3 w-16 rounded-md" />
              </div>
            </div>
            <Skeleton className="h-6 w-16 rounded-full" />
          </div>
          <div className="p-3.5 space-y-2.5">
            {Array.from({ length: 3 }).map((__, j) => (
              <div key={j} className="flex items-center justify-between gap-2">
                <Skeleton className="h-4 w-2/3 rounded-md" />
                <Skeleton className="h-6 w-16 rounded-lg" />
              </div>
            ))}
          </div>
          <div className="px-3.5 pb-3.5 pt-1">
            <Skeleton className="h-9 w-full rounded-xl" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function CajaSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Cargando cuentas abiertas"
      className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4 md:gap-5 animate-fade-slide-up"
    >
      {Array.from({ length: 6 }).map((_, i) => (
        <div
          key={i}
          className="rounded-2xl border border-slate-800/80 bg-slate-900/70 p-4 space-y-3.5 shadow-lg"
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <Skeleton className="h-10 w-10 rounded-xl" />
              <div className="space-y-1.5">
                <Skeleton className="h-4 w-24 rounded-md" />
                <Skeleton className="h-3 w-20 rounded-md" />
              </div>
            </div>
            <Skeleton className="h-6 w-20 rounded-full" />
          </div>
          <div className="space-y-2 py-2 border-y border-slate-800/60">
            <Skeleton className="h-3.5 w-full rounded-md" />
            <Skeleton className="h-3.5 w-5/6 rounded-md" />
            <Skeleton className="h-3.5 w-2/3 rounded-md" />
          </div>
          <div className="flex items-center justify-between">
            <Skeleton className="h-6 w-24 rounded-lg" />
            <Skeleton className="h-9 w-28 rounded-xl" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function VentasSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Cargando tickets de venta"
      className="flex min-h-0 flex-col overflow-hidden rounded-xl border border-slate-800/90 bg-slate-900/70 shadow-2xl lg:flex-1 animate-fade-slide-up"
    >
      <div className="p-3 sm:p-4 space-y-2.5">
        <div className="grid grid-cols-4 sm:grid-cols-6 gap-3 pb-2 border-b border-slate-800">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-3.5 w-full rounded-md" />
          ))}
        </div>
        {Array.from({ length: 8 }).map((_, i) => (
          <div
            key={i}
            className="grid grid-cols-4 sm:grid-cols-6 gap-3 py-2 border-b border-slate-800/50 items-center"
          >
            <Skeleton className="h-4 w-20 rounded-md" />
            <Skeleton className="h-4 w-14 rounded-md" />
            <Skeleton className="h-4 w-24 rounded-md" />
            <Skeleton className="hidden sm:block h-4 w-20 rounded-md" />
            <Skeleton className="hidden sm:block h-4 w-16 rounded-md" />
            <Skeleton className="h-6 w-16 rounded-lg justify-self-end" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function ReportesSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Cargando reportes"
      className="space-y-3 lg:grid lg:h-full lg:min-h-0 lg:flex-1 lg:grid-cols-2 lg:grid-rows-[auto_minmax(0,1fr)_minmax(0,1fr)] lg:gap-2 lg:space-y-0 animate-fade-slide-up"
    >
      <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4 lg:col-span-2">
        {Array.from({ length: 4 }).map((_, i) => (
          <div
            key={i}
            className="bg-slate-900/80 border border-slate-800 rounded-lg p-2.5 space-y-1.5"
          >
            <Skeleton className="h-3 w-20 rounded-md" />
            <Skeleton className="h-5 w-24 rounded-md" />
          </div>
        ))}
      </div>
      {Array.from({ length: 4 }).map((_, i) => (
        <div
          key={i}
          className="bg-slate-900/80 border border-slate-800 rounded-xl p-4 space-y-3 min-h-[180px]"
        >
          <Skeleton className="h-4 w-40 rounded-md" />
          <div className="space-y-2 pt-2">
            <Skeleton className="h-3 w-full rounded-md" />
            <Skeleton className="h-3 w-5/6 rounded-md" />
            <Skeleton className="h-3 w-4/6 rounded-md" />
            <Skeleton className="h-3 w-3/4 rounded-md" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function InventarioSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Cargando inventario"
      className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 p-3 animate-fade-slide-up"
    >
      {Array.from({ length: 9 }).map((_, i) => (
        <div
          key={i}
          className="rounded-xl border border-slate-800 bg-slate-950/60 p-3 space-y-2.5"
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 flex-1">
              <Skeleton className="h-7 w-7 rounded-lg shrink-0" />
              <Skeleton className="h-4 w-32 rounded-md" />
            </div>
            <Skeleton className="h-5 w-16 rounded-full" />
          </div>
          <div className="flex items-center justify-between pt-1">
            <Skeleton className="h-3.5 w-20 rounded-md" />
            <Skeleton className="h-7 w-20 rounded-lg" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function ComanderoSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Cargando catálogo de productos"
      className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 py-2 animate-fade-slide-up"
    >
      {Array.from({ length: 8 }).map((_, i) => (
        <div
          key={i}
          className="rounded-2xl border border-slate-800/80 bg-slate-900/70 p-3 space-y-2.5"
        >
          <Skeleton className="h-24 w-full rounded-xl" />
          <Skeleton className="h-4 w-3/4 rounded-md" />
          <div className="flex items-center justify-between">
            <Skeleton className="h-4 w-14 rounded-md" />
            <Skeleton className="h-7 w-7 rounded-lg" />
          </div>
        </div>
      ))}
    </div>
  );
}
