import { format, parseISO } from 'date-fns';

export const formatCurrency = (value) => {
  const num = Number(value || 0);
  return `₹${num.toLocaleString('en-IN', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
};

export const formatMinutes = (mins) => {
  const m = Number(mins || 0);
  const h = Math.floor(m / 60);
  const r = m % 60;
  return `${h}h ${r}m`;
};

const toDate = (value) => {
  if (!value) return null;
  if (value instanceof Date) return value;
  try {
    return typeof value === 'string' ? parseISO(value) : new Date(value);
  } catch {
    return null;
  }
};

export const formatDate = (value, pattern = 'dd MMM yyyy') => {
  const d = toDate(value);
  if (!d || isNaN(d.getTime())) return '-';
  return format(d, pattern);
};

export const formatTime = (value) => {
  const d = toDate(value);
  if (!d || isNaN(d.getTime())) return '-';
  return format(d, 'hh:mm a');
};

export const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
