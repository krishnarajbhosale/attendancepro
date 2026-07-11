// A calm status indicator — small dot + label, not a loud pill.
export default function StatusDot({ isActive }) {
  return (
    <span className={`inline-flex items-center gap-1.5 text-sm ${isActive ? 'text-verified' : 'text-signal'}`}>
      <span className={`h-2 w-2 rounded-full ${isActive ? 'bg-verified' : 'bg-signal'}`} />
      {isActive ? 'Active' : 'Inactive'}
    </span>
  );
}
