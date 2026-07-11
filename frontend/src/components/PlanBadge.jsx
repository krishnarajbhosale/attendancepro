// Pro plans get a subtle gold pill. Basic is the default — no badge, no clutter.
export default function PlanBadge({ plan }) {
  if (plan !== 'pro') return null;

  return (
    <span className="inline-flex items-center rounded-full border border-vault bg-vault/5 px-2 py-0.5 text-xs font-semibold uppercase tracking-wide text-vault">
      Pro
    </span>
  );
}
