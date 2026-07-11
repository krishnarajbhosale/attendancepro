import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Building2, CheckCircle2, Copy } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../../api/axios.js';
import { PageHeader, Card, Button, Input, Select, Field } from '../../components/ui.jsx';
import { PageLoader } from '../../components/Spinner.jsx';

export default function TenantForm() {
  const navigate = useNavigate();
  const { id } = useParams();
  const isEdit = Boolean(id);

  const [form, setForm] = useState({
    companyName: '', adminName: '', adminEmail: '', adminPassword: '', plan: 'basic',
  });
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(isEdit);
  const [submitting, setSubmitting] = useState(false);
  const [created, setCreated] = useState(null);

  // Edit mode: pre-fill the form from the existing company + its primary admin
  useEffect(() => {
    if (!isEdit) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await api.get(`/admin/tenants/${id}`);
        if (cancelled) return;
        const { tenant, admin } = res.data;
        setForm({
          companyName: tenant?.name || '',
          adminName: admin?.name || '',
          adminEmail: admin?.email || '',
          adminPassword: '',
          plan: tenant?.plan || 'basic',
        });
      } catch (err) {
        if (!cancelled) {
          toast.error(err.response?.data?.error || 'Failed to load company');
          navigate('/admin/tenants');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => { cancelled = true; };
  }, [id, isEdit, navigate]);

  const setField = (key, value) => {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
  };

  const validate = () => {
    const e = {};
    if (form.companyName.trim().length < 2) e.companyName = 'Company name must be at least 2 characters.';
    if (form.adminName.trim().length < 2) e.adminName = 'Admin name must be at least 2 characters.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.adminEmail)) e.adminEmail = 'Enter a valid email.';
    if (!isEdit && form.adminPassword.length < 8) e.adminPassword = 'Password must be at least 8 characters.';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = async (ev) => {
    ev.preventDefault();
    if (!validate()) return;
    setSubmitting(true);
    try {
      if (isEdit) {
        await api.put(`/admin/tenants/${id}`, {
          companyName: form.companyName,
          adminName: form.adminName,
          adminEmail: form.adminEmail,
          plan: form.plan,
        });
        toast.success('Company updated');
        navigate('/admin/tenants');
      } else {
        const res = await api.post('/admin/tenants', form);
        toast.success('Company created');
        setCreated({ tenant: res.data.tenant, admin: res.data.adminUser, password: form.adminPassword });
      }
    } catch (err) {
      toast.error(err.response?.data?.error || (isEdit ? 'Failed to update company' : 'Failed to create company'));
    } finally {
      setSubmitting(false);
    }
  };

  const copyCreds = () => {
    navigator.clipboard?.writeText(
      `Company: ${created.tenant.name}\nEmail: ${created.admin.email}\nPassword: ${created.password}`
    );
    toast.success('Credentials copied');
  };

  if (loading) return <PageLoader />;

  if (created) {
    return (
      <div>
        <PageHeader title="Company Created" actions={
          <Button variant="secondary" onClick={() => navigate('/admin/tenants')}>
            <ArrowLeft size={16} /> Back to Companies
          </Button>
        } />
        <Card className="max-w-lg p-6">
          <div className="mb-4 flex items-center gap-3 rounded-control bg-green-50 px-4 py-3 text-green-700">
            <CheckCircle2 size={20} />
            <p className="text-sm font-medium">{created.tenant.name} is ready.</p>
          </div>
          <p className="mb-3 text-sm text-ink-muted">
            Share these credentials with the company admin. They can change the password after first login.
          </p>
          <div className="space-y-2 rounded-control border border-app-border bg-app-bg p-4 text-sm">
            <p><span className="text-ink-muted">Email:</span> <span className="font-medium text-ink">{created.admin.email}</span></p>
            <p><span className="text-ink-muted">Password:</span> <span className="font-mono font-medium text-ink">{created.password}</span></p>
          </div>
          <div className="mt-4 flex gap-2">
            <Button variant="secondary" onClick={copyCreds}><Copy size={16} /> Copy</Button>
            <Button onClick={() => navigate('/admin/tenants')}>Done</Button>
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title={isEdit ? 'Edit Company' : 'New Company'}
        subtitle={isEdit ? 'Update company details and its admin account' : 'Create a company and its first admin account'}
        actions={
          <Button variant="secondary" onClick={() => navigate('/admin/tenants')}>
            <ArrowLeft size={16} /> Back
          </Button>
        }
      />

      <Card className="max-w-lg p-6">
        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="flex items-center gap-3 border-b border-app-border pb-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-control bg-app-bg text-navy">
              <Building2 size={20} />
            </div>
            <p className="text-sm text-ink-muted">Company & admin details</p>
          </div>

          <Field label="Company Name" required error={errors.companyName}>
            <Input value={form.companyName} onChange={(e) => setField('companyName', e.target.value)} placeholder="ABC Security" />
          </Field>
          <Field label="Admin Name" required error={errors.adminName}>
            <Input value={form.adminName} onChange={(e) => setField('adminName', e.target.value)} placeholder="Ramesh Sharma" />
          </Field>
          <Field label="Admin Email" required error={errors.adminEmail}>
            <Input type="email" value={form.adminEmail} onChange={(e) => setField('adminEmail', e.target.value)} placeholder="ramesh@abcsecurity.com" />
          </Field>
          {!isEdit && (
            <Field label="Admin Password" required error={errors.adminPassword}>
              <Input type="text" value={form.adminPassword} onChange={(e) => setField('adminPassword', e.target.value)} placeholder="Min 8 characters" />
            </Field>
          )}
          {isEdit && (
            <Field label="Plan">
              <Select value={form.plan} onChange={(e) => setField('plan', e.target.value)}>
                <option value="basic">Basic</option>
                <option value="pro">Pro</option>
              </Select>
            </Field>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" type="button" onClick={() => navigate('/admin/tenants')}>Cancel</Button>
            <Button type="submit" loading={submitting}>{isEdit ? 'Save Changes' : 'Create Company'}</Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
