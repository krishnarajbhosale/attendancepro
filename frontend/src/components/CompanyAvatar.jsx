// Initials avatar: first letter of the first two words of the company name.
// "ABC Security" -> "AS", "Siddhivinayak" -> "S".
const initialsOf = (name = '') =>
  name
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((word) => word[0]?.toUpperCase() || '')
    .join('') || '?';

export default function CompanyAvatar({ name }) {
  return (
    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-ink font-semibold text-white">
      {initialsOf(name)}
    </div>
  );
}
