import Spinner from './Spinner.jsx';

export function PageHeader({ title, subtitle, actions }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h2 className="font-display text-page font-bold text-brand-ink">{title}</h2>
        {subtitle && <p className="mt-0.5 text-sm text-brand-muted">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Card({ children, className = '' }) {
  return (
    <div className={`card-surface bg-brand-surface ${className}`}>
      {children}
    </div>
  );
}

const variants = {
  primary: 'btn-primary',
  secondary: 'border border-brand bg-brand-surface text-brand-ink hover:bg-brand-page disabled:opacity-50',
  danger: 'text-white disabled:opacity-50',
  success: 'text-white disabled:opacity-50',
  ghost: 'bg-transparent text-brand-muted hover:bg-brand-page hover:text-brand-ink disabled:opacity-50',
};

export function Button({
  children, variant = 'primary', loading = false, disabled = false,
  type = 'button', className = '', style, ...props
}) {
  const extraStyle =
    variant === 'danger'
      ? { backgroundColor: 'var(--red)', ...style }
      : variant === 'success'
        ? { backgroundColor: 'var(--success)', ...style }
        : style;

  return (
    <button
      type={type}
      disabled={disabled || loading}
      style={extraStyle}
      className={`inline-flex items-center justify-center gap-2 rounded-control px-4 py-2 text-sm font-medium disabled:cursor-not-allowed ${variants[variant]} ${className}`}
      {...props}
    >
      {loading && <Spinner size={16} className="text-current" />}
      {children}
    </button>
  );
}

export function Field({ label, error, children, required }) {
  return (
    <div>
      {label && (
        <label className="mb-1 block text-sm font-medium text-brand-ink">
          {label} {required && <span style={{ color: 'var(--red)' }}>*</span>}
        </label>
      )}
      {children}
      {error && <p className="mt-1 text-xs" style={{ color: 'var(--red)' }}>{error}</p>}
    </div>
  );
}

const inputBase =
  'w-full rounded-control border border-brand bg-brand-surface px-3 py-2 text-sm text-brand-ink outline-none';

export function Input({ className = '', style, onFocus, onBlur, ...props }) {
  return (
    <input
      className={`${inputBase} ${className}`}
      style={{
        borderColor: 'var(--border)',
        ...style,
      }}
      onFocus={(e) => {
        e.target.style.borderColor = 'var(--navy)';
        e.target.style.boxShadow = '0 0 0 2px rgba(30, 42, 94, 0.15)';
        onFocus?.(e);
      }}
      onBlur={(e) => {
        e.target.style.borderColor = 'var(--border)';
        e.target.style.boxShadow = 'none';
        onBlur?.(e);
      }}
      {...props}
    />
  );
}

export function Select({ className = '', children, style, ...props }) {
  return (
    <select
      className={`${inputBase} bg-brand-surface ${className}`}
      style={{ borderColor: 'var(--border)', ...style }}
      {...props}
    >
      {children}
    </select>
  );
}

export function TableSkeleton({ rows = 6, cols = 5 }) {
  return (
    <div className="p-4 space-y-3">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="flex gap-3">
          {Array.from({ length: cols }).map((__, j) => (
            <div key={j} className="skeleton h-4 flex-1" />
          ))}
        </div>
      ))}
    </div>
  );
}
