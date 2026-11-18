import { BUSINESS_TIMEZONE } from '@/constants/domain';

const moneyFormatter = new Intl.NumberFormat('es-MX', {
  style: 'currency',
  currency: 'MXN',
});

// "$1,234.56" — formato único de moneda en toda la app
export const formatMoney = (value: number | string | null | undefined): string => {
  const n = Number(value ?? 0);
  return moneyFormatter.format(Number.isFinite(n) ? n : 0);
};

// "17/11/2026, 22:30" en la zona horaria del negocio
export const formatDateTime = (value: string | number | Date): string => {
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleString('es-MX', { timeZone: BUSINESS_TIMEZONE });
};

export const formatDate = (value: string | number | Date): string => {
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString('es-MX', { timeZone: BUSINESS_TIMEZONE });
};

export const formatTime = (value: string | number | Date): string => {
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString('es-MX', { timeZone: BUSINESS_TIMEZONE });
};
