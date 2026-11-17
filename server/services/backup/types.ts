import { AppError } from '@/core/errors/AppError';

/**
 * Contrato compartido para los motores de respaldo.
 * Cada motor de base de datos implementa BackupEngine;
 * el servicio de respaldos solo conoce esta interfaz (Open/Closed).
 */

export type BackupRows = Record<string, Record<string, unknown>[]>;

export interface BackupDocument {
  format: string;
  version: number;
  createdAt: string;
  engine: 'sqlite' | 'mysql';
  label?: string;
  tables: BackupRows;
}

export interface BackupFileInfo {
  file: string;
  size: number;
  createdAt: string;
  label?: string;
  tables: number;
  rows: number;
}

export interface BackupEngine {
  readonly engineName: 'sqlite' | 'mysql';
  listTables(): Promise<string[]>;
  listColumns(table: string): Promise<string[]>;
  exportTables(tables: string[]): Promise<BackupRows>;
  /** Restaura las tablas indicadas. Devuelve el número de filas insertadas. */
  restoreTables(
    tableNames: string[],
    source: BackupRows,
    columnsByTable: Record<string, string[]>
  ): Promise<number>;
}

export class BackupError extends AppError {
  constructor(message: string, statusCode = 400) {
    super(message, statusCode);
  }
}

export function normalizeValue(v: unknown) {
  if (v === undefined) return null;
  if (typeof v === 'boolean') return v ? 1 : 0;
  if (v !== null && typeof v === 'object') return JSON.stringify(v);
  return v;
}
