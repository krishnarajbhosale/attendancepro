import { Inbox } from 'lucide-react';

export default function EmptyState({ title = 'No records yet', message = '', icon: Icon = Inbox, action = null }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-card border border-dashed border-app-border bg-app-bg px-6 py-12 text-center">
      <Icon className="mb-3 text-ink-muted" size={36} strokeWidth={1.75} />
      <h3 className="text-sm font-semibold text-ink">{title}</h3>
      {message && <p className="mt-1 max-w-sm text-sm text-ink-muted">{message}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
