import { useEffect, useState, useCallback, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { Building2, ShieldCheck, Users, TrendingUp, Search, Plus, Pencil, Trash2, Power } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../api/axios.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { Button } from '../../components/ui.jsx';
import Spinner, { PageLoader } from '../../components/Spinner.jsx';
import StatCard from '../../components/StatCard.jsx';
import StatusDot from '../../components/StatusDot.jsx';
import PlanBadge from '../../components/PlanBadge.jsx';
import CompanyAvatar from '../../components/CompanyAvatar.jsx';
import ShieldMark from '../../components/ShieldMark.jsx';
import DeleteTenantModal from '../../components/DeleteTenantModal.jsx';
import { formatDate } from '../../utils/format.js';

const SEVEN_DAYS = 7 * 24 * 60 * 60 * 1000;
const isNew = (createdAt) => Date.now() - new Date(createdAt).getTime() < SEVEN_DAYS;

const greetingFor = (hour) => (hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening');

export default function Tenants() {
  const navigate = useNavigate();
  const { user } = useAuth();

  const [stats, setStats] = useState(null);
  const [tenants, setTenants] = useState([]);
  const [loading, setLoading] = useState(true);
  const [togglingId, setTogglingId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all'); // 'all' | 'active' | 'inactive'

  const fetchData = useCallback(async () => {
    const [dashRes, tenantsRes] = await Promise.all([
      api.get('/admin/dashboard'),
      api.get('/admin/tenants'),
    ]);
    setStats(dashRes.data);
    setTenants(tenantsRes.data.tenants || []);
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      await fetchData();
    } catch {
      toast.error('Failed to load dashboard');
    } finally {
      setLoading(false);
    }
  }, [fetchData]);

  useEffect(() => { load(); }, [load]);

  // Refresh after a mutation without flashing the full-page loader.
  const refresh = useCallback(async () => {
    try { await fetchData(); } catch { /* keep the current view on a transient error */ }
  }, [fetchData]);

  const toggleActive = async (tenant) => {
    setTogglingId(tenant._id);
    try {
      await api.patch(`/admin/tenants/${tenant._id}`, { isActive: !tenant.isActive });
      toast.success(`${tenant.name} ${tenant.isActive ? 'deactivated' : 'activated'}`);
      await refresh();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Update failed');
    } finally {
      setTogglingId(null);
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tenants.filter((t) => {
      if (filter === 'active' && !t.isActive) return false;
      if (filter === 'inactive' && t.isActive) return false;
      if (q && !t.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [tenants, search, filter]);

  if (loading) return <PageLoader />;

  const firstName = user?.name?.split(' ')[0] || 'Admin';
  const totalCompanies = stats?.totalCompanies ?? tenants.length;

  const statCards = [
    { label: 'Total Companies', value: stats?.totalCompanies ?? 0, icon: Building2, accentColor: 'ink' },
    { label: 'Active Companies', value: stats?.activeCompanies ?? 0, icon: ShieldCheck, accentColor: 'verified' },
    { label: 'Employees Managed', value: stats?.totalEmployees ?? 0, icon: Users, accentColor: 'vault' },
    { label: 'New This Month', value: stats?.newThisMonth ?? 0, icon: TrendingUp, accentColor: 'signal' },
  ];

  return (
    <div>
      {/* 1. Greeting */}
      <div className="mb-8 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-fraunces text-3xl text-ink">Good {greetingFor(new Date().getHours())}, {firstName}</h1>
          <p className="mt-1 text-sm text-steel">
            {formatDate(new Date(), 'EEEE, dd MMM yyyy')} · {totalCompanies} {totalCompanies === 1 ? 'company' : 'companies'} under management
          </p>
        </div>
        <Button onClick={() => navigate('/admin/tenants/new')}><Plus size={16} /> Add Company</Button>
      </div>

      {/* 2. Stat row */}
      <div className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {statCards.map((s, i) => (
          <StatCard key={s.label} {...s} delay={i * 150} />
        ))}
      </div>

      {tenants.length === 0 ? (
        /* 5. Empty state — no companies at all */
        <div className="py-16 text-center">
          <ShieldMark className="mx-auto h-20 w-16 text-ink/10" />
          <h3 className="mt-4 font-semibold text-ink">No companies yet</h3>
          <p className="mx-auto mt-1 max-w-sm text-sm text-steel">
            Add your first client to start managing their attendance and payroll.
          </p>
          <div className="mt-4 flex justify-center">
            <Button onClick={() => navigate('/admin/tenants/new')}><Plus size={16} /> Add Company</Button>
          </div>
        </div>
      ) : (
        <>
          {/* 3. Search + filter bar */}
          <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative sm:max-w-xs sm:flex-1">
              <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-steel" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search companies..."
                className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-3 text-sm text-ink outline-none focus:border-ink"
              />
            </div>
            <div className="flex gap-1.5">
              {['all', 'active', 'inactive'].map((f) => (
                <button
                  key={f}
                  onClick={() => setFilter(f)}
                  className={`rounded-full px-4 py-1.5 text-sm font-medium capitalize transition ${
                    filter === f
                      ? 'bg-ink text-white'
                      : 'border border-slate-200 bg-white text-steel hover:text-ink'
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>

          {/* 4. Company directory */}
          {filtered.length === 0 ? (
            /* 6. No search results */
            <div className="py-12 text-center">
              <p className="text-sm text-steel">No companies match your search.</p>
              <button
                onClick={() => { setSearch(''); setFilter('all'); }}
                className="mt-2 text-sm font-medium text-ink underline"
              >
                Clear filters
              </button>
            </div>
          ) : (
            <div className="space-y-2">
              {filtered.map((t) => (
                <div
                  key={t._id}
                  className="flex flex-col gap-3 rounded-xl border border-slate-100 bg-white px-4 py-3 transition hover:border-slate-200 hover:shadow-sm sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <CompanyAvatar name={t.name} />
                    <div className="flex min-w-0 flex-wrap items-center gap-2">
                      <span className="truncate font-semibold text-ink">{t.name}</span>
                      <PlanBadge plan={t.plan} />
                      {isNew(t.createdAt) && (
                        <span className="inline-flex items-center rounded-full border border-vault/40 px-2 py-0.5 text-xs text-vault">
                          New
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-4 sm:justify-end">
                    <StatusDot isActive={t.isActive} />
                    <span className="whitespace-nowrap text-sm text-steel">
                      {t.employeeCount} {t.employeeCount === 1 ? 'employee' : 'employees'}
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        onClick={() => toggleActive(t)}
                        disabled={togglingId === t._id}
                        title={t.isActive ? 'Deactivate company' : 'Activate company'}
                        aria-label={t.isActive ? `Deactivate ${t.name}` : `Activate ${t.name}`}
                        className="rounded-md p-1.5 text-steel hover:bg-mist hover:text-ink disabled:opacity-50"
                      >
                        {togglingId === t._id ? <Spinner size={16} /> : <Power size={16} />}
                      </button>
                      <button
                        onClick={() => navigate(`/admin/tenants/${t._id}/edit`)}
                        title="Edit company"
                        aria-label={`Edit ${t.name}`}
                        className="rounded-md p-1.5 text-steel hover:bg-mist hover:text-ink"
                      >
                        <Pencil size={16} />
                      </button>
                      <button
                        onClick={() => setDeleteTarget(t)}
                        title="Delete company"
                        aria-label={`Delete ${t.name}`}
                        className="rounded-md p-1.5 text-steel hover:bg-signal/10 hover:text-signal"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}

      <DeleteTenantModal
        tenant={deleteTarget}
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onDeleted={refresh}
      />
    </div>
  );
}
