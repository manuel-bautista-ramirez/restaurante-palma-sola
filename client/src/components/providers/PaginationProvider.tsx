'use client';

import React, {
  createContext,
  useContext,
  useState,
  useMemo,
  useCallback,
  useEffect,
  type ReactNode,
} from 'react';

export interface PaginationState<T = any> {
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
  startIndex: number;
  endIndex: number;
  startItem: number;
  endItem: number;
  paginatedData: T[];
  canPrevPage: boolean;
  canNextPage: boolean;
  pageSizeOptions: number[];
}

export interface PaginationActions {
  setPage: (page: number | ((prev: number) => number)) => void;
  setPageSize: (size: number) => void;
  nextPage: () => void;
  prevPage: () => void;
  firstPage: () => void;
  lastPage: () => void;
  reset: () => void;
}

export type PaginationContextValue<T = any> = PaginationState<T> & PaginationActions;

export interface UsePaginationOptions<T = any> {
  data?: T[];
  totalItems?: number;
  initialPage?: number;
  initialPageSize?: number;
  pageSizeOptions?: number[];
  onPageChange?: (page: number) => void;
  onPageSizeChange?: (pageSize: number) => void;
}

const DEFAULT_PAGE_SIZE_OPTIONS = [10, 25, 50, 100];

export function usePagination<T = any>({
  data,
  totalItems: customTotalItems,
  initialPage = 1,
  initialPageSize = 10,
  pageSizeOptions = DEFAULT_PAGE_SIZE_OPTIONS,
  onPageChange,
  onPageSizeChange,
}: UsePaginationOptions<T> = {}): PaginationContextValue<T> {
  const [page, setPageState] = useState<number>(initialPage);
  const [pageSize, setPageSizeState] = useState<number>(initialPageSize);

  const totalItems = customTotalItems !== undefined ? customTotalItems : data ? data.length : 0;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));

  // Auto-clamp page if it exceeds totalPages (e.g., after filtering data)
  useEffect(() => {
    if (page > totalPages) {
      setPageState(totalPages);
    }
  }, [page, totalPages]);

  const safePage = Math.min(Math.max(1, page), totalPages);
  const startIndex = (safePage - 1) * pageSize;
  const endIndex = Math.min(startIndex + pageSize, totalItems);
  const startItem = totalItems === 0 ? 0 : startIndex + 1;
  const endItem = endIndex;

  const paginatedData = useMemo(() => {
    if (!data) return [];
    return data.slice(startIndex, endIndex);
  }, [data, startIndex, endIndex]);

  const setPage = useCallback(
    (updater: number | ((prev: number) => number)) => {
      setPageState((prev) => {
        const next = typeof updater === 'function' ? updater(prev) : updater;
        const clamped = Math.min(Math.max(1, next), totalPages);
        if (clamped !== prev && onPageChange) {
          onPageChange(clamped);
        }
        return clamped;
      });
    },
    [totalPages, onPageChange],
  );

  const setPageSize = useCallback(
    (newSize: number) => {
      if (newSize <= 0 || newSize === pageSize) return;
      setPageSizeState(newSize);
      if (onPageSizeChange) {
        onPageSizeChange(newSize);
      }
      // Re-anchor page so current startItem remains visible
      const newPage = Math.floor(startIndex / newSize) + 1;
      setPageState(newPage);
    },
    [pageSize, startIndex, onPageSizeChange],
  );

  const nextPage = useCallback(() => {
    setPage((p) => Math.min(p + 1, totalPages));
  }, [setPage, totalPages]);

  const prevPage = useCallback(() => {
    setPage((p) => Math.max(p - 1, 1));
  }, [setPage]);

  const firstPage = useCallback(() => {
    setPage(1);
  }, [setPage]);

  const lastPage = useCallback(() => {
    setPage(totalPages);
  }, [setPage, totalPages]);

  const reset = useCallback(() => {
    setPageState(1);
  }, []);

  return {
    page: safePage,
    pageSize,
    totalItems,
    totalPages,
    startIndex,
    endIndex,
    startItem,
    endItem,
    paginatedData,
    canPrevPage: safePage > 1,
    canNextPage: safePage < totalPages,
    pageSizeOptions,
    setPage,
    setPageSize,
    nextPage,
    prevPage,
    firstPage,
    lastPage,
    reset,
  };
}

const PaginationContext = createContext<PaginationContextValue<any> | null>(null);

export interface PaginationProviderProps<T = any> extends UsePaginationOptions<T> {
  children: ReactNode | ((pagination: PaginationContextValue<T>) => ReactNode);
}

export function PaginationProvider<T = any>({
  children,
  ...options
}: PaginationProviderProps<T>) {
  const pagination = usePagination<T>(options);

  return (
    <PaginationContext.Provider value={pagination}>
      {typeof children === 'function' ? children(pagination) : children}
    </PaginationContext.Provider>
  );
}

export function usePaginationContext<T = any>(): PaginationContextValue<T> {
  const context = useContext(PaginationContext);
  if (!context) {
    throw new Error('usePaginationContext must be used within a <PaginationProvider>');
  }
  return context as PaginationContextValue<T>;
}
