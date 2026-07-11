import { useEffect } from 'react';
import { X } from 'lucide-react';

export default function Modal({ open, onClose, title, ariaLabel, children, footer }) {
  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="absolute inset-0 bg-navy-dark/40"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={ariaLabel || (typeof title === 'string' ? title : undefined)}
        className="relative z-10 w-full max-w-md rounded-card border border-app-border bg-surface shadow-card"
      >
        <div className="flex items-center justify-between border-b border-app-border px-5 py-3">
          <h3 className="font-display text-section font-semibold text-ink">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-control p-1 text-ink-muted hover:bg-app-bg hover:text-ink"
            aria-label="Close"
          >
            <X size={18} strokeWidth={1.75} />
          </button>
        </div>
        <div className="px-5 py-4">{children}</div>
        {footer && (
          <div className="flex justify-end gap-2 border-t border-app-border px-5 py-3">
            {footer}
          </div>
        )}
      </div>
    </div>
  );
}
