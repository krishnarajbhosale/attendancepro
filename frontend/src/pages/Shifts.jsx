import { useEffect, useState, useCallback } from 'react';
import { Plus, Pencil, Trash2, Clock, Users } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../api/axios.js';
import { PageHeader, Card, Button, Input, Select, Field } from '../components/ui.jsx';
import { PageLoader } from '../components/Spinner.jsx';
import EmptyState from '../components/EmptyState.jsx';
import Modal from '../components/Modal.jsx';

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const TIME_REGEX = /^([01]\d|2[0-3]):([0-5]\d)$/;

const emptyShift = {
  name: '', startTime: '09:00', endTime: '18:00',
  gracePeriodMins: 10, halfDayMinutes: 240, overtimeAfterMins: 30, weeklyOffs: [0],
};

export default function Shifts() {
  const [shifts, setShifts] = useState([]);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editId, setEditId] = useState(null);
  const [form, setForm] = useState(emptyShift);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      // API now returns employeeCount per shift — no need to fetch all employees
      const res = await api.get('/shifts');
      setShifts(res.data);
    } catch {
      toast.error('Failed to load shifts');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const openCreate = () => {
    setEditId(null);
    setForm(emptyShift);
    setErrors({});
    setModalOpen(true);
  };

  const openEdit = (s) => {
    setEditId(s._id);
    setForm({
      name: s.name, startTime: s.startTime, endTime: s.endTime,
      gracePeriodMins: s.gracePeriodMins, halfDayMinutes: s.halfDayMinutes,
      overtimeAfterMins: s.overtimeAfterMins, weeklyOffs: s.weeklyOffs || [],
    });
    setErrors({});
    setModalOpen(true);
  };

  const toggleOff = (day) => {
    setForm((f) => ({
      ...f,
      weeklyOffs: f.weeklyOffs.includes(day)
        ? f.weeklyOffs.filter((d) => d !== day)
        : [...f.weeklyOffs, day].sort(),
    }));
  };

  const validate = () => {
    const e = {};
    if (!form.name.trim()) e.name = 'Name is required.';
    if (!TIME_REGEX.test(form.startTime)) e.startTime = 'Use HH:MM (24hr).';
    if (!TIME_REGEX.test(form.endTime)) e.endTime = 'Use HH:MM (24hr).';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const save = async () => {
    if (!validate()) return;
    const payload = {
      name: form.name.trim(),
      startTime: form.startTime,
      endTime: form.endTime,
      gracePeriodMins: Number(form.gracePeriodMins) || 0,
      halfDayMinutes: Number(form.halfDayMinutes) || 0,
      overtimeAfterMins: Number(form.overtimeAfterMins) || 0,
      weeklyOffs: form.weeklyOffs,
    };
    setSaving(true);
    try {
      if (editId) {
        await api.put(`/shifts/${editId}`, payload);
        toast.success('Shift updated');
      } else {
        await api.post('/shifts', payload);
        toast.success('Shift created');
      }
      setModalOpen(false);
      load();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to save shift');
    } finally {
      setSaving(false);
    }
  };

  const remove = async (s) => {
    if (!window.confirm(`Delete shift "${s.name}"? This cannot be undone.`)) return;
    try {
      await api.delete(`/shifts/${s._id}`);
      toast.success('Shift deleted');
      load();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to delete shift');
    }
  };

  return (
    <div>
      <PageHeader
        title="Shifts"
        subtitle="Configure work schedules"
        actions={<Button onClick={openCreate}><Plus size={16} /> Add Shift</Button>}
      />

      {loading ? (
        <PageLoader />
      ) : shifts.length === 0 ? (
        <EmptyState
          icon={Clock}
          title="No shifts configured"
          message="Create a shift before adding employees."
          action={<Button onClick={openCreate}><Plus size={16} /> Add Shift</Button>}
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {shifts.map((s) => (
            <Card key={s._id} className="p-5">
              <div className="mb-3 flex items-start justify-between">
                <div>
                  <h3 className="font-semibold text-ink">{s.name}</h3>
                  <p className="text-sm text-ink-muted">{s.startTime} – {s.endTime}</p>
                </div>
                <div className="flex gap-1">
                  <button onClick={() => openEdit(s)} className="rounded-md p-1.5 text-ink-muted hover:bg-app-bg hover:text-navy">
                    <Pencil size={16} />
                  </button>
                  <button onClick={() => remove(s)} className="rounded-md p-1.5 text-ink-muted hover:bg-red-50 hover:text-brand-red">
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>
              <div className="space-y-1.5 text-sm text-ink-muted">
                <p>Grace period: <span className="font-medium text-ink">{s.gracePeriodMins} min</span></p>
                <p>Half-day under: <span className="font-medium text-ink">{s.halfDayMinutes} min</span></p>
                <p>
                  Weekly offs:{' '}
                  <span className="font-medium text-ink">
                    {s.weeklyOffs?.length ? s.weeklyOffs.map((d) => DAYS[d]).join(', ') : 'None'}
                  </span>
                </p>
              </div>
              <div className="mt-3 flex items-center gap-1.5 border-t border-app-border pt-3 text-sm text-ink-muted">
                <Users size={15} className="text-ink-muted" />
                {s.employeeCount || 0} employee(s) on this shift
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editId ? 'Edit Shift' : 'New Shift'}
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button onClick={save} loading={saving}>{editId ? 'Save' : 'Create'}</Button>
          </>
        }
      >
        <div className="space-y-4">
          <Field label="Shift Name" required error={errors.name}>
            <Input value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} placeholder="e.g. Morning Shift" />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Start Time" required error={errors.startTime}>
              <Input value={form.startTime} onChange={(e) => setForm((f) => ({ ...f, startTime: e.target.value }))} placeholder="09:00" />
            </Field>
            <Field label="End Time" required error={errors.endTime}>
              <Input value={form.endTime} onChange={(e) => setForm((f) => ({ ...f, endTime: e.target.value }))} placeholder="18:00" />
            </Field>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <Field label="Grace (min)">
              <Input type="number" min="0" value={form.gracePeriodMins} onChange={(e) => setForm((f) => ({ ...f, gracePeriodMins: e.target.value }))} />
            </Field>
            <Field label="Half-day (min)">
              <Input type="number" min="0" value={form.halfDayMinutes} onChange={(e) => setForm((f) => ({ ...f, halfDayMinutes: e.target.value }))} />
            </Field>
            <Field label="OT after (min)">
              <Input type="number" min="0" value={form.overtimeAfterMins} onChange={(e) => setForm((f) => ({ ...f, overtimeAfterMins: e.target.value }))} />
            </Field>
          </div>
          <Field label="Weekly Offs">
            <div className="flex flex-wrap gap-1.5">
              {DAYS.map((d, i) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => toggleOff(i)}
                  className={`rounded-control px-3 py-1.5 text-xs font-medium transition ${
                    form.weeklyOffs.includes(i)
                      ? 'bg-navy text-white'
                      : 'bg-app-bg text-ink-muted hover:bg-gray-200'
                  }`}
                >
                  {d}
                </button>
              ))}
            </div>
          </Field>
        </div>
      </Modal>
    </div>
  );
}
