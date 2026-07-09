import { getStatusMeta } from '../utils/status.js';

export default function StatusBadge({ status }) {
  const meta = getStatusMeta(status);
  return (
    <span className={`inline-flex items-center rounded-control px-2 py-0.5 text-[11px] font-medium ${meta.classes}`}>
      {meta.label}
    </span>
  );
}
