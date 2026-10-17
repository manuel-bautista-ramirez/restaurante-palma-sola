'use client';

import React from 'react';
import { usePagination } from '@/components/providers/PaginationProvider';
import PaginationControls from '@/components/ui/PaginationControls';

interface TableProps {
  headers: string[];
  data: (string | number | React.ReactNode)[][];
  className?: string;
  paginate?: boolean;
  pageSize?: number;
  pageSizeOptions?: number[];
  showPageSize?: boolean;
}

export default function Table({
  headers,
  data,
  className = '',
  paginate = false,
  pageSize = 10,
  pageSizeOptions = [5, 10, 25, 50],
  showPageSize = true,
}: TableProps) {
  const pagination = usePagination({
    data,
    initialPageSize: pageSize,
    pageSizeOptions,
  });

  const displayData = paginate ? pagination.paginatedData : data;

  return (
    <div className={`overflow-x-auto rounded-xl border border-gray-200 bg-white ${className}`}>
      <table className="min-w-full bg-white">
        <thead className="bg-gray-50">
          <tr>
            {headers.map((header, index) => (
              <th
                key={index}
                className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider border-b border-gray-200"
              >
                {header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-200">
          {displayData.map((row, rowIndex) => (
            <tr key={rowIndex} className="hover:bg-gray-50">
              {row.map((cell, cellIndex) => (
                <td
                  key={cellIndex}
                  className="px-6 py-4 whitespace-nowrap text-sm text-gray-900"
                >
                  {cell}
                </td>
              ))}
            </tr>
          ))}
          {displayData.length === 0 && (
            <tr>
              <td
                colSpan={headers.length}
                className="px-6 py-8 text-center text-sm text-gray-500"
              >
                No hay datos disponibles.
              </td>
            </tr>
          )}
        </tbody>
      </table>
      {paginate && data.length > 0 && (
        <PaginationControls
          pagination={pagination}
          showPageSize={showPageSize}
        />
      )}
    </div>
  );
}