import { useLocation } from 'react-router-dom';
import { format } from 'date-fns';
import { LogOut, Menu } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

const TITLES = {
  '/dashboard': 'Dashboard',
  '/employees': 'Employees',
  '/employees/new': 'Add Employee',
  '/import': 'Import Attendance',
  '/attendance': 'Daily Attendance',
  '/payroll': 'Payroll',
  '/reports': 'Reports',
  '/shifts': 'Shifts',
  '/admin/tenants': 'Companies',
  '/admin/tenants/new': 'Add Company',
};

function resolveTitle(pathname) {
  if (TITLES[pathname]) return TITLES[pathname];
  if (pathname.startsWith('/employees/') && pathname.endsWith('/edit')) return 'Edit Employee';
  if (pathname.startsWith('/employees/')) return 'Employee Detail';
  if (pathname.startsWith('/payroll/')) return 'Payslip';
  if (pathname.startsWith('/admin/tenants')) return 'Companies';
  return 'Attendance Pro';
}

export default function Topbar({ onMenuClick }) {
  const { user, logout } = useAuth();
  const { pathname } = useLocation();
  const title = resolveTitle(pathname);
  const today = format(new Date(), 'EEE, dd MMM yyyy');

  return (
    <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-brand bg-brand-surface px-4 md:px-6">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onMenuClick}
          className="rounded-control p-1.5 text-brand-muted hover:bg-brand-page hover:text-brand-ink md:hidden"
          aria-label="Open menu"
        >
          <Menu size={20} strokeWidth={1.75} />
        </button>
        <div>
          <h1 className="font-display text-section font-semibold text-brand-ink">{title}</h1>
          <p className="hidden text-xs text-brand-muted sm:block">{today}</p>
        </div>
      </div>

      <div className="flex items-center gap-3">
        <div className="hidden text-right sm:block">
          <p className="text-sm font-medium text-brand-ink">{user?.name}</p>
          <p className="text-[11px] capitalize text-brand-muted">
            {user?.role?.replace('_', ' ')}
          </p>
        </div>
        <button
          type="button"
          onClick={logout}
          className="inline-flex items-center gap-1.5 rounded-control border border-brand px-3 py-1.5 text-sm text-brand-muted hover:bg-brand-page hover:text-brand-ink"
          title="Log out"
        >
          <LogOut size={16} strokeWidth={1.75} />
          <span className="hidden sm:inline">Log out</span>
        </button>
      </div>
    </header>
  );
}
