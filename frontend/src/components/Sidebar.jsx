import { NavLink } from 'react-router-dom';
import {
  LayoutDashboard, Users, Upload,
  CalendarDays, Wallet, FileBarChart, Clock, Building2, X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import PoweredBy from './PoweredBy.jsx';
import logo from '../assets/Logo1.png';

const adminLinks = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/employees', label: 'Employees', icon: Users },
  { to: '/attendance', label: 'Attendance', icon: CalendarDays },
  { to: '/import', label: 'Import', icon: Upload },
  { to: '/payroll', label: 'Payroll', icon: Wallet },
  { to: '/reports', label: 'Reports', icon: FileBarChart },
  { to: '/shifts', label: 'Shifts', icon: Clock },
];

const superAdminLinks = [
  { to: '/admin/tenants', label: 'Companies', icon: Building2 },
];

const linkClass = ({ isActive }) =>
  `group relative flex items-center gap-3 rounded-control px-3 py-2 text-sm font-medium transition-colors ${
    isActive
      ? 'bg-white/10 text-brand-on-dark'
      : 'text-brand-on-dark-muted hover:bg-white/10 hover:text-brand-on-dark'
  }`;

export default function Sidebar({ mobileOpen = false, onClose }) {
  const { user } = useAuth();
  const links = user?.role === 'super_admin' ? superAdminLinks : adminLinks;

  const nav = (
    <>
      <div className="flex items-center gap-3 px-3 py-4 lg:px-4">
        <img
          src={logo}
          alt="Siddhivinayak Security Services"
          className="mx-auto h-12 w-auto object-contain lg:mx-0 lg:h-14"
        />
        <div className="min-w-0 md:hidden lg:block">
          <p className="truncate font-display text-sm font-bold leading-tight text-brand-on-dark">
            Attendance Pro
          </p>
          <p className="truncate text-[11px] text-brand-on-dark-muted">
            {user?.role === 'super_admin' ? 'Super Admin' : 'Admin Panel'}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="ml-auto rounded-control p-1 text-brand-on-dark-muted hover:bg-white/10 hover:text-brand-on-dark md:hidden"
          aria-label="Close menu"
        >
          <X size={18} strokeWidth={1.75} />
        </button>
      </div>

      <nav className="flex-1 space-y-0.5 overflow-y-auto px-2 py-2">
        {links.map(({ to, label, icon: Icon }) => (
          <NavLink key={to} to={to} className={linkClass} title={label}>
            {({ isActive }) => (
              <>
                {isActive && (
                  <span
                    className="absolute left-0 top-1/2 h-5 w-0.5 -translate-y-1/2 rounded-r"
                    style={{ backgroundColor: 'var(--red)' }}
                  />
                )}
                <Icon size={18} strokeWidth={1.75} className="shrink-0" />
                <span className="truncate md:hidden lg:inline">{label}</span>
              </>
            )}
          </NavLink>
        ))}
      </nav>

      <div className="mt-auto block border-t border-white/20 px-3 py-3 md:hidden lg:block">
        <PoweredBy variant="dark" />
        <p className="mt-2 text-center text-[10px] text-brand-on-dark-muted">v1.0</p>
      </div>
    </>
  );

  return (
    <>
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-16 flex-col bg-brand-navy text-brand-on-dark md:flex lg:w-60">
        {nav}
      </aside>

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-60 flex-col bg-brand-navy text-brand-on-dark transition-transform duration-150 ease-out lg:hidden md:hidden ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {nav}
      </aside>
    </>
  );
}
