import { Loader2 } from 'lucide-react';
import { TableSkeleton } from './ui.jsx';

export default function Spinner({ size = 24, className = '' }) {
  return (
    <Loader2
      className={`animate-spin ${className}`}
      style={{ color: 'var(--navy)' }}
      size={size}
      strokeWidth={1.75}
    />
  );
}

export function PageLoader({ label = 'Loading...' }) {
  return (
    <div className="flex h-64 flex-col items-center justify-center gap-3 text-ink-muted">
      <Spinner size={28} />
      <span className="text-sm">{label}</span>
    </div>
  );
}

/** Prefer this over PageLoader on list/table pages */
export function TableLoader({ rows = 6, cols = 5 }) {
  return <TableSkeleton rows={rows} cols={cols} />;
}
