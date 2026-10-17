'use client';

import React from 'react';
import Icon from '@/components/ui/Icon';
import {
  usePaginationContext,
  type PaginationContextValue,
} from '@/components/providers/PaginationProvider';

export interface PaginationControlsProps {
  pagination?: PaginationContextValue<any>;
  className?: string;
  showPageSize?: boolean;
  showItemCount?: boolean;
  compact?: boolean;
  itemLabel?: string; // e.g. "registros", "ventas", "productos"
}

export default function PaginationControls({
  pagination: propPagination,
  className = '',
  showPageSize = true,
  showItemCount = true,
  compact = false,
  itemLabel = 'registros',
}: PaginationControlsProps) {
  // Use prop if passed, otherwise read from context
  let contextPagination: PaginationContextValue<any> | null = null;
  try {
    // eslint-disable-next-line react-hooks/rules-of-hooks
    contextPagination = usePaginationContext();
  } catch {
    // Outside provider, use prop if available
  }

  const pagination = propPagination || contextPagination;

  if (!pagination) {
    console.warn(
      'PaginationControls must be provided a `pagination` prop or wrapped in a <PaginationProvider>.',
    );
    return null;
  }

  const {
    page,
    pageSize,
    totalItems,
    totalPages,
    startItem,
    endItem,
    canPrevPage,
    canNextPage,
    pageSizeOptions,
    setPage,
    setPageSize,
    nextPage,
    prevPage,
    firstPage,
    lastPage,
  } = pagination;

  // If there are no items and only 1 page, don't show controls if data is completely empty
  if (totalItems === 0) {
    return null;
  }

  // Calculate page numbers with ellipsis
  const getPageNumbers = () => {
    if (totalPages <= 7) {
      return Array.from({ length: totalPages }, (_, i) => i + 1);
    }

    if (page <= 4) {
      return [1, 2, 3, 4, 5, 'ellipsis', totalPages];
    }

    if (page >= totalPages - 3) {
      return [
        1,
        'ellipsis',
        totalPages - 4,
        totalPages - 3,
        totalPages - 2,
        totalPages - 1,
        totalPages,
      ];
    }

    return [1, 'ellipsis', page - 1, page, page + 1, 'ellipsis', totalPages];
  };

  const pageNumbers = getPageNumbers();

  return (
    <nav
      aria-label="Paginación"
      className={`flex flex-col sm:flex-row items-center justify-between gap-3 px-3 py-2.5 bg-slate-950/80 border-t border-slate-800 text-xs text-slate-300 ${className}`}
    >
      {/* Item info & page size */}
      <div className="flex flex-wrap items-center gap-3 w-full sm:w-auto justify-between sm:justify-start">
        {showItemCount && (
          <p className="text-[11px] text-slate-400">
            Mostrando{' '}
            <span className="font-bold text-white font-mono">{startItem}</span> a{' '}
            <span className="font-bold text-white font-mono">{endItem}</span> de{' '}
            <span className="font-bold text-emerald-400 font-mono">{totalItems}</span>{' '}
            {itemLabel}
          </p>
        )}

        {showPageSize && pageSizeOptions && pageSizeOptions.length > 1 && (
          <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
            <span>Mostrar</span>
            <select
              value={pageSize}
              onChange={(e) => setPageSize(Number(e.target.value))}
              aria-label="Filas por página"
              className="bg-slate-900 border border-slate-700 text-slate-200 rounded-lg px-2 py-1 text-xs font-semibold focus:outline-none focus:border-emerald-500 cursor-pointer hover:border-slate-600 transition"
            >
              {pageSizeOptions.map((opt) => (
                <option key={opt} value={opt} className="bg-slate-900 text-slate-200">
                  {opt}
                </option>
              ))}
            </select>
            <span className="hidden xs:inline">por pág.</span>
          </div>
        )}
      </div>

      {/* Navigation Buttons */}
      <div className="flex items-center gap-1 w-full sm:w-auto justify-center sm:justify-end">
        {/* First page button */}
        <button
          type="button"
          onClick={firstPage}
          disabled={!canPrevPage}
          title="Primera página"
          aria-label="Primera página"
          className="p-1.5 rounded-lg border border-slate-800 bg-slate-900/90 text-slate-300 hover:text-white hover:bg-slate-800 hover:border-slate-700 disabled:opacity-30 disabled:hover:bg-slate-900 disabled:hover:text-slate-300 disabled:cursor-not-allowed transition cursor-pointer"
        >
          <Icon icon="solar:double-alt-arrow-left-bold" className="w-3.5 h-3.5" />
        </button>

        {/* Prev button */}
        <button
          type="button"
          onClick={prevPage}
          disabled={!canPrevPage}
          title="Página anterior"
          aria-label="Página anterior"
          className="p-1.5 rounded-lg border border-slate-800 bg-slate-900/90 text-slate-300 hover:text-white hover:bg-slate-800 hover:border-slate-700 disabled:opacity-30 disabled:hover:bg-slate-900 disabled:hover:text-slate-300 disabled:cursor-not-allowed transition cursor-pointer"
        >
          <Icon icon="solar:alt-arrow-left-bold" className="w-3.5 h-3.5" />
        </button>

        {/* Page indicator or pills */}
        {compact ? (
          <div className="px-2.5 py-1 text-xs font-semibold text-slate-300 bg-slate-900 border border-slate-800 rounded-lg font-mono">
            {page} / {totalPages}
          </div>
        ) : (
          <div className="flex items-center gap-1">
            {pageNumbers.map((p, idx) => {
              if (p === 'ellipsis') {
                return (
                  <span
                    key={`ellipsis-${idx}`}
                    className="px-1 text-slate-500 font-bold select-none text-[11px]"
                  >
                    ...
                  </span>
                );
              }

              const pageNum = p as number;
              const isActive = pageNum === page;

              return (
                <button
                  key={pageNum}
                  type="button"
                  onClick={() => setPage(pageNum)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`min-w-7 h-7 px-1.5 rounded-lg text-xs font-bold transition flex items-center justify-center cursor-pointer ${
                    isActive
                      ? 'bg-emerald-600 text-white border border-emerald-500 shadow-md shadow-emerald-950/60 font-mono'
                      : 'border border-slate-800 bg-slate-900/70 text-slate-400 hover:text-white hover:bg-slate-800 hover:border-slate-700 font-mono'
                  }`}
                >
                  {pageNum}
                </button>
              );
            })}
          </div>
        )}

        {/* Next button */}
        <button
          type="button"
          onClick={nextPage}
          disabled={!canNextPage}
          title="Página siguiente"
          aria-label="Página siguiente"
          className="p-1.5 rounded-lg border border-slate-800 bg-slate-900/90 text-slate-300 hover:text-white hover:bg-slate-800 hover:border-slate-700 disabled:opacity-30 disabled:hover:bg-slate-900 disabled:hover:text-slate-300 disabled:cursor-not-allowed transition cursor-pointer"
        >
          <Icon icon="solar:alt-arrow-right-bold" className="w-3.5 h-3.5" />
        </button>

        {/* Last page button */}
        <button
          type="button"
          onClick={lastPage}
          disabled={!canNextPage}
          title="Última página"
          aria-label="Última página"
          className="p-1.5 rounded-lg border border-slate-800 bg-slate-900/90 text-slate-300 hover:text-white hover:bg-slate-800 hover:border-slate-700 disabled:opacity-30 disabled:hover:bg-slate-900 disabled:hover:text-slate-300 disabled:cursor-not-allowed transition cursor-pointer"
        >
          <Icon icon="solar:double-alt-arrow-right-bold" className="w-3.5 h-3.5" />
        </button>
      </div>
    </nav>
  );
}
