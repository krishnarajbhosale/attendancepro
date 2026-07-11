// Faint shield watermark echoing the Siddhivinayak shield-and-lock mark.
// Used at very low opacity in the corner of stat cards and the empty state.
export default function ShieldMark({ className = '' }) {
  return (
    <svg
      viewBox="0 0 100 120"
      className={className}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <path
        d="M50 2 L95 18 V55 C95 85 75 105 50 118 C25 105 5 85 5 55 V18 Z"
        stroke="currentColor"
        strokeWidth="3"
      />
    </svg>
  );
}
