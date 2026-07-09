import { useState, useEffect } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Sidebar from './Sidebar.jsx';
import Topbar from './Topbar.jsx';
import PoweredBy from './PoweredBy.jsx';

export default function Layout() {
  const [mobileOpen, setMobileOpen] = useState(false);
  const location = useLocation();

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  return (
    <div className="min-h-screen bg-brand-page">
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 lg:hidden"
          style={{ backgroundColor: 'rgba(20, 29, 66, 0.45)' }}
          onClick={() => setMobileOpen(false)}
          aria-hidden="true"
        />
      )}

      <Sidebar mobileOpen={mobileOpen} onClose={() => setMobileOpen(false)} />

      <div className="flex min-h-screen flex-col lg:ml-60 md:ml-16">
        <Topbar onMenuClick={() => setMobileOpen(true)} />
        <main className="flex-1 p-4 pb-20 md:p-6 md:pb-6 lg:pb-6">
          <Outlet />
        </main>

        <footer className="border-t border-brand bg-brand-surface px-4 py-2 md:hidden">
          <PoweredBy variant="light" />
        </footer>
      </div>
    </div>
  );
}
