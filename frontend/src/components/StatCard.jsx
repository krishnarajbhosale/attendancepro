import ShieldMark from './ShieldMark.jsx';

// Static class map — keeps the accent colours in Tailwind's JIT output.
// (Dynamically building `text-${accent}` would get purged from the build.)
const ACCENTS = {
  ink:      { text: 'text-ink',      tint: 'bg-ink/10' },
  verified: { text: 'text-verified', tint: 'bg-verified/10' },
  vault:    { text: 'text-vault',    tint: 'bg-vault/10' },
  signal:   { text: 'text-signal',   tint: 'bg-signal/10' },
};

export default function StatCard({ label, value, icon: Icon, accentColor = 'ink', delay = 0 }) {
  const accent = ACCENTS[accentColor] || ACCENTS.ink;

  return (
    <div
      className="animate-fade-up relative overflow-hidden rounded-2xl border border-slate-100 bg-white p-5"
      style={{ animationDelay: `${delay}ms` }}
    >
      <ShieldMark className="pointer-events-none absolute -right-3 -top-3 h-24 w-20 text-ink/5" />

      <div className={`flex h-10 w-10 items-center justify-center rounded-full ${accent.tint} ${accent.text}`}>
        {Icon && <Icon size={20} strokeWidth={1.75} />}
      </div>

      <p className="mt-4 font-sans text-3xl font-bold tabular-nums text-ink">{value}</p>
      <p className="mt-0.5 text-sm text-steel">{label}</p>
    </div>
  );
}
