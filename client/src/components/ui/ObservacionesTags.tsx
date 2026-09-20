'use client';

import React from 'react';
import { Icon } from '@iconify/react';

export interface ObservacionesParsed {
  sinItems: string[];
  extraItems: string[];
  notasExtra: string;
  hasCustomizations: boolean;
  raw: string;
}

export function parsearObservaciones(obs?: string | null): ObservacionesParsed | null {
  if (!obs || !obs.trim()) return null;
  const texto = obs.trim();

  const sinItems: string[] = [];
  const extraItems: string[] = [];

  const sinMatch = texto.match(/\[SIN:\s*([^\]]+)\]/i);
  const extraMatch = texto.match(/\[EXTRA:\s*([^\]]+)\]/i);

  if (sinMatch || extraMatch) {
    if (sinMatch && sinMatch[1]) {
      sinMatch[1].split(',').forEach((s) => {
        const item = s.trim();
        if (item) sinItems.push(item);
      });
    }
    if (extraMatch && extraMatch[1]) {
      extraMatch[1].split(',').forEach((s) => {
        const item = s.trim();
        if (item) extraItems.push(item);
      });
    }
    const notasExtra = texto
      .replace(/\[SIN:\s*[^\]]+\]/gi, '')
      .replace(/\[EXTRA:\s*[^\]]+\]/gi, '')
      .trim();

    return {
      sinItems,
      extraItems,
      notasExtra,
      hasCustomizations: sinItems.length > 0 || extraItems.length > 0 || Boolean(notasExtra),
      raw: texto,
    };
  }

  return {
    sinItems: [],
    extraItems: [],
    notasExtra: texto,
    hasCustomizations: true,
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
          className={`inline-flex items-center gap-1 font-medium rounded-lg bg-amber-950/50 text-amber-300 border border-amber-800/50 shadow-xs ${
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
