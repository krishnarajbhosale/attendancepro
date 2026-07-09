import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Building2, Plus, Users } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../api/axios.js';
import { PageHeader, Card, Button } from '../../components/ui.jsx';
import { PageLoader } from '../../components/Spinner.jsx';
import EmptyState from '../../components/EmptyState.jsx';
import { formatDate } from '../../utils/format.js';

export default function Tenants() {
  const navigate = useNavigate();
  const [tenants, setTenants] = useState([]);
  const [loading, setLoading] = useState(true);
  const [togglingId, setTogglingId] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/admin/tenants');
      setTenants(res.data);
    } catch {
      toast.error('Failed to load companies');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const toggleActive = async (tenant) => {
    setTogglingId(tenant._id);
    try {
      await api.patch(`/admin/tenants/${tenant._id}`, { isActive: !tenant.isActive });
      toast.success(`${tenant.name} ${tenant.isActive ? 'deactivated' : 'activated'}`);
      load();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Update failed');
    } finally {
      setTogglingId(null);
    }
  };

  return (
    <div>
      <PageHeader
        title="Companies"
        subtitle="Manage all tenants on the platform"
        actions={<Button onClick={() => navigate('/admin/tenants/new')}><Plus size={16} /> New Company</Button>}
      />

      {loading ? (
        <PageLoader />
      ) : tenants.length === 0 ? (
        <EmptyState
          icon={Building2}
          title="No companies yet"
          message="Create your first company and its admin account."
          action={<Button onClick={() => navigate('/admin/tenants/new')}><Plus size={16} /> New Company</Button>}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {tenants.map((t) => (
            <Card key={t._id} className="p-5">
              <div className="mb-3 flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 items-center justify-center rounded-control bg-app-bg text-navy">
                    <Building2 size={20} />
                  </div>
                  <div>
                    <h3 className="font-semibold text-ink">{t.name}</h3>
                    <p className="text-xs text-ink-muted">/{t.slug}</p>
                  </div>
                </div>
                <span
                  className={`inline-flex rounded-control px-2.5 py-0.5 text-xs font-medium ${
                    t.isActive ? 'bg-green-50 text-success' : 'bg-gray-200 text-ink-muted'
                  }`}
                >
                  {t.isActive ? 'Active' : 'Inactive'}
                </span>
              </div>

              <div className="flex items-center gap-1.5 text-sm text-ink-muted">
                <Users size={15} className="text-ink-muted" />
                {t.activeEmployees ?? 0} active employee(s)
              </div>
              <p className="mt-1 text-xs text-ink-muted">
                Plan: {t.plan} · Created {formatDate(t.createdAt)}
              </p>

              <div className="mt-4 border-t border-app-border pt-3">
                <Button
                  variant={t.isActive ? 'secondary' : 'success'}
                  className="w-full"
                  loading={togglingId === t._id}
                  onClick={() => toggleActive(t)}
                >
                  {t.isActive ? 'Deactivate' : 'Activate'}
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
