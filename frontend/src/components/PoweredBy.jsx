import logo from '../assets/Logo1.png';

/**
 * App branding strip — bottom of sidebar / login / mobile footer.
 */
export default function PoweredBy({ className = '', variant = 'dark' }) {
  const textClass = variant === 'dark' ? 'text-brand-on-dark-muted' : 'text-brand-muted';

  return (
    <div className={`flex flex-col items-center gap-1.5 text-center ${className}`}>
      <p className={`text-[12px] leading-tight ${textClass}`}>
        Attendance Pro — Powered by
      </p>
      <img
        src={logo}
        alt="Siddhivinayak Security Services"
        className="h-9 w-auto max-w-full object-contain"
      />
    </div>
  );
}
