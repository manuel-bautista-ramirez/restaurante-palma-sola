'use client';

import React from 'react';
import Icon from '@/components/ui/Icon';

export interface ObservacionesParsed {
  sinItems: string[];
  extraItems: string[];
  dobleItems: string[];
  cambioItems: string[];
  notasExtra: string;
  hasCustomizations: boolean;
  raw: string;
}

export function parsearObservaciones(obs?: string | null): ObservacionesParsed | null {
  if (!obs || !obs.trim()) return null;
  const texto = obs.trim();

  const sinItems: string[] = [];
  const extraItems: string[] = [];
  const dobleItems: string[] = [];
  const cambioItems: string[] = [];

  // Usar global regex para capturar TODOS los tags del mismo tipo
  const sinMatches = [...texto.matchAll(/\[SIN:\s*([^\]]+)\]/gi)];
  const extraMatches = [...texto.matchAll(/\[EXTRA:\s*([^\]]+)\]/gi)];
  const dobleMatches = [...texto.matchAll(/\[DOBLE:\s*([^\]]+)\]/gi)];
  const cambioMatches = [...texto.matchAll(/\[CAMBIO:\s*([^\]]+)\]/gi)];

  sinMatches.forEach((m) => { if (m[1]) sinItems.push(m[1].trim()); });
  extraMatches.forEach((m) => { if (m[1]) extraItems.push(m[1].trim()); });
  dobleMatches.forEach((m) => { if (m[1]) dobleItems.push(m[1].trim()); });
  cambioMatches.forEach((m) => { if (m[1]) cambioItems.push(m[1].trim()); });

  const hasStructured = sinItems.length > 0 || extraItems.length > 0 || dobleItems.length > 0 || cambioItems.length > 0;

  const notasExtra = texto
    .replace(/\[SIN:\s*[^\]]+\]/gi, '')
    .replace(/\[EXTRA:\s*[^\]]+\]/gi, '')
    .replace(/\[DOBLE:\s*[^\]]+\]/gi, '')
    .replace(/\[CAMBIO:\s*[^\]]+\]/gi, '')
    .replace(/\s+/g, ' ')
    .trim();

  return {
    sinItems,
    extraItems,
    dobleItems,
    cambioItems,
    notasExtra,
    hasCustomizations: hasStructured || Boolean(notasExtra),
    raw: texto,
  };
}

interface Props {
  observaciones?: string | null;
  className?: string;
  size?: 'xs' | 'sm';
}

export function ObservacionesTags({ observaciones, className = '', size = 'xs' }: Props) {
  const parsed = parsearObservaciones(observaciones);
  if (!parsed || !parsed.hasCustomizations) return null;

  const isSmall = size === 'xs';

  return (
    <div className={`flex flex-wrap gap-1 items-center ${className}`}>
      {/* Guarnicion Doble / Porcion Doble */}
      {parsed.dobleItems.map((item, idx) => (
        <span
          key={`doble-${idx}`}
          className={`inline-flex items-center gap-1 font-extrabold rounded-lg bg-amber-950/70 text-amber-200 border border-amber-500/70 shadow-xs ${
            isSmall ? 'text-[9px] px-1.5 py-0.5' : 'text-[11px] px-2 py-0.5'
          }`}
        >
          <Icon icon="solar:star-fall-bold" className="shrink-0 text-amber-400" />
          <span>Doble {item}</span>
        </span>
      ))}

      {/* Cambios de guarnicion o ingrediente */}
      {parsed.cambioItems.map((item, idx) => (
        <span
          key={`cambio-${idx}`}
          className={`inline-flex items-center gap-1 font-extrabold rounded-lg bg-cyan-950/70 text-cyan-200 border border-cyan-500/70 shadow-xs ${
            isSmall ? 'text-[9px] px-1.5 py-0.5' : 'text-[11px] px-2 py-0.5'
          }`}
        >
          <Icon icon="solar:refresh-square-bold" className="shrink-0 text-cyan-400" />
          <span>Cambio: {item}</span>
        </span>
      ))}

      {/* Ingredientes a quitar (Sin...) */}
      {parsed.sinItems.map((item, idx) => (
        <span
          key={`sin-${idx}`}
          className={`inline-flex items-center gap-1 font-extrabold rounded-lg bg-rose-950/60 text-rose-300 border border-rose-700/60 shadow-xs ${
            isSmall ? 'text-[9px] px-1.5 py-0.5' : 'text-[11px] px-2 py-0.5'
          }`}
        >
          <Icon icon="solar:forbidden-circle-bold" className="shrink-0 text-rose-400" />
          <span>Sin {item}</span>
        </span>
      ))}

      {/* Ingredientes extras (Extra...) */}
      {parsed.extraItems.map((item, idx) => (
        <span
          key={`extra-${idx}`}
          className={`inline-flex items-center gap-1 font-extrabold rounded-lg bg-emerald-950/60 text-emerald-300 border border-emerald-700/60 shadow-xs ${
            isSmall ? 'text-[9px] px-1.5 py-0.5' : 'text-[11px] px-2 py-0.5'
          }`}
        >
          <Icon icon="solar:add-circle-bold" className="shrink-0 text-emerald-400" />
          <span>Extra {item.replace(/^extra\s+/i, '')}</span>
        </span>
      ))}

      {/* Notas generales adicionales */}
      {parsed.notasExtra && (
        <span
          className={`inline-flex items-center gap-1 font-medium rounded-lg bg-slate-800/80 text-slate-200 border border-slate-700 shadow-xs ${
            isSmall ? 'text-[9px] px-1.5 py-0.5' : 'text-[11px] px-2 py-0.5'
          }`}
        >
          <Icon icon="solar:notes-bold" className="shrink-0 text-amber-400" />
          <span>{parsed.notasExtra}</span>
        </span>
      )}
    </div>
  );
}

export default ObservacionesTags;
