import { useEffect, useState, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Pencil, UserX, Trash2, Phone, Briefcase, CalendarDays } from 'lucide-react';
import toast from 'react-hot-toast';
import {
  format, getDaysInMonth, startOfMonth, getDay,
} from 'date-fns';
import api from '../api/axios.js';
import { PageHeader, Card, Button, Select, Field, Input } from '../components/ui.jsx';
import { PageLoader } from '../components/Spinner.jsx';
import Modal from '../components/Modal.jsx';
import DeleteEmployeeModal from '../components/DeleteEmployeeModal.jsx';
import { formatCurrency, formatMinutes, formatTime, MONTH_NAMES } from '../utils/format.js';
import { getStatusMeta } from '../utils/status.js';

const STATUS_OPTIONS = ['present', 'absent', 'half_day', 'leave', 'holiday', 'weekly_off'];

export default function EmployeeDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const now = new Date();

  const [employee, setEmployee] = useState(null);
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());
  const [records, setRecords] = useState([]);
  const [summary, setSummary] = useState(null);
  const [payroll, setPayroll] = useState(null);
  const [loading, setLoading] = useState(true);
  const [gridLoading, setGridLoading] = useState(false);

  const [editDay, setEditDay] = useState(null); // { day, record }
  const [editForm, setEditForm] = useState({ status: 'present', checkIn: '', checkOut: '', remarks: '' });
  const [saving, setSaving] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deactivating, setDeactivating] = useState(false);

  const loadEmployee = useCallback(async () => {
    try {
      const res = await api.get(`/employees/${id}`);
      setEmployee(res.data);
    } catch {
      toast.error('Employee not found');
      navigate('/employees');
    } finally {
      setLoading(false);
    }
  }, [id, navigate]);

  const loadMonth = useCallback(async () => {
    setGridLoading(true);
    try {
      const [attRes, payRes] = await Promise.all([
        api.get('/attendance/monthly', { params: { month, year, employeeId: id } }),
        api.get(`/payroll/${id}`, { params: { month, year } }).catch(() => null),
      ]);
      setRecords(attRes.data.records || []);
      setSummary(attRes.data.summary || null);
      setPayroll(payRes?.data || null);
    } catch {
      toast.error('Failed to load attendance');
    } finally {
      setGridLoading(false);
    }
  }, [id, month, year]);

  useEffect(() => { loadEmployee(); }, [loadEmployee]);
  useEffect(() => { loadMonth(); }, [loadMonth]);

  const recordByDay = {};
  for (const r of records) {
    recordByDay[new Date(r.date).getUTCDate()] = r;
  }

  const daysInMonth = getDaysInMonth(new Date(year, month - 1));
  const leadingBlanks = getDay(startOfMonth(new Date(year, month - 1)));

  const openDay = (day) => {
    const record = recordByDay[day] || null;
    setEditDay({ day, record });
    setEditForm({
      status: record?.status || 'present',
      checkIn: record?.checkIn ? format(new Date(record.checkIn), "yyyy-MM-dd'T'HH:mm") : '',
      checkOut: record?.checkOut ? format(new Date(record.checkOut), "yyyy-MM-dd'T'HH:mm") : '',
      remarks: record?.remarks || '',
    });
  };

  const saveDay = async () => {
    setSaving(true);
    try {
      const payload = {
        status: editForm.status,
        remarks: editForm.remarks,
        checkIn: editForm.checkIn ? new Date(editForm.checkIn).toISOString() : null,
        checkOut: editForm.checkOut ? new Date(editForm.checkOut).toISOString() : null,
      };
      if (editDay.record) {
        await api.put(`/attendance/${editDay.record._id}`, payload);
      } else {
        const dateStr = `${year}-${String(month).padStart(2, '0')}-${String(editDay.day).padStart(2, '0')}`;
        await api.post('/attendance/manual', { employeeId: id, date: dateStr, ...payload });
      }
      toast.success('Attendance updated');
      setEditDay(null);
      loadMonth();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to update');
    } finally {
      setSaving(false);
    }
  };

  const handleDeactivate = async () => {
    if (deactivating) return;
    setDeactivating(true);
    try {
      await api.patch(`/employees/${id}/deactivate`);
      toast.success(`${employee.name} deactivated.`);
      await loadEmployee();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to deactivate employee');
    } finally {
      setDeactivating(false);
    }
  };

  if (loading) return <PageLoader />;

  return (
    <div>
      <PageHeader
        title={employee.name}
        subtitle={
          employee.isActive
            ? `Employee Code: ${employee.employeeCode}`
            : `Employee Code: ${employee.employeeCode} · Inactive`
        }
        actions={
          <>
            <Button variant="secondary" onClick={() => navigate('/employees')}>
              <ArrowLeft size={16} /> Back
            </Button>
            <Button onClick={() => navigate(`/employees/${id}/edit`)}>
              <Pencil size={16} /> Edit
            </Button>
            {employee.isActive && (
              <Button
                variant="secondary"
                onClick={handleDeactivate}
                loading={deactivating}
                title="Deactivate — keeps their records for compliance"
              >
                <UserX size={16} /> Deactivate
              </Button>
            )}
            <Button
              variant="secondary"
              onClick={() => setDeleteOpen(true)}
              className="!text-signal hover:!bg-signal/10"
              title="Delete — permanently removes everything"
            >
              <Trash2 size={16} /> Delete
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <Card className="p-5">
          <h3 className="mb-4 text-sm font-semibold text-ink">Employee Information</h3>
          <dl className="space-y-3 text-sm">
            <div className="flex items-center gap-2 text-ink-muted">
              <Briefcase size={15} className="text-ink-muted" />
              {employee.designation || '-'} · {employee.department || '-'}
            </div>
            <div className="flex items-center gap-2 text-ink-muted">
              <Phone size={15} className="text-ink-muted" />
              {employee.phone || '-'}
            </div>
            <div className="flex items-center gap-2 text-ink-muted">
              <CalendarDays size={15} className="text-ink-muted" />
              Joined {format(new Date(employee.joinDate), 'dd MMM yyyy')}
            </div>
            <div className="border-t border-app-border pt-3">
              <p className="text-xs text-ink-muted">Salary</p>
              <p className="font-semibold text-ink">
                {employee.salaryType === 'monthly'
                  ? `${formatCurrency(employee.monthlySalary)} / month`
                  : `${formatCurrency(employee.dailyRate)} / day`}
              </p>
            </div>
            <div>
              <p className="text-xs text-ink-muted">Shift</p>
              <p className="font-medium text-ink">
                {employee.shiftId?.name || '-'}{' '}
                {employee.shiftId && `(${employee.shiftId.startTime}–${employee.shiftId.endTime})`}
              </p>
            </div>
          </dl>
        </Card>

        <Card className="p-5 lg:col-span-2">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-sm font-semibold text-ink">Monthly Attendance</h3>
            <div className="flex gap-2">
              <Select value={month} onChange={(e) => setMonth(Number(e.target.value))} className="w-36">
                {MONTH_NAMES.map((m, i) => (
                  <option key={m} value={i + 1}>{m}</option>
                ))}
              </Select>
              <Select value={year} onChange={(e) => setYear(Number(e.target.value))} className="w-28">
                {Array.from({ length: 5 }, (_, i) => now.getFullYear() - i).map((y) => (
                  <option key={y} value={y}>{y}</option>
                ))}
              </Select>
            </div>
          </div>

          {gridLoading ? (
            <PageLoader />
          ) : (
            <>
              <div className="grid grid-cols-7 gap-1.5">
                {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
                  <div key={d} className="py-1 text-center text-[11px] font-semibold text-ink-muted">
                    {d}
                  </div>
                ))}
                {Array.from({ length: leadingBlanks }).map((_, i) => (
                  <div key={`blank-${i}`} />
                ))}
                {Array.from({ length: daysInMonth }, (_, i) => i + 1).map((day) => {
                  const record = recordByDay[day];
                  const meta = record ? getStatusMeta(record.status) : null;
                  return (
                    <button
                      key={day}
                      onClick={() => openDay(day)}
                      className={`flex h-16 flex-col items-center justify-center rounded-control border text-xs transition hover:ring-2 hover:ring-primary-200 ${
                        meta ? meta.classes + ' border-transparent' : 'border-app-border bg-white text-ink-muted'
                      }`}
                      title={record ? meta.label : 'No record — click to add'}
                    >
                      <span className="font-semibold">{day}</span>
                      <span className="mt-0.5 text-[10px] font-bold">{meta ? meta.short : '-'}</span>
                    </button>
                  );
                })}
              </div>

              <div className="mt-5 grid grid-cols-2 gap-3 border-t border-app-border pt-4 sm:grid-cols-3 lg:grid-cols-5">
                <SummaryStat label="Present" value={summary?.presentDays ?? 0} />
                <SummaryStat label="Absent" value={summary?.absentDays ?? 0} />
                <SummaryStat label="Half Days" value={summary?.halfDays ?? 0} />
                <SummaryStat label="OT Hours" value={formatMinutes(summary?.overtimeMinutes ?? 0)} />
                <SummaryStat
                  label="Net Salary"
                  value={payroll ? formatCurrency(payroll.netSalary) : 'Not generated'}
                />
              </div>
            </>
          )}
        </Card>
      </div>

      <Modal
        open={!!editDay}
        onClose={() => setEditDay(null)}
        title={editDay ? `Correct Attendance — ${MONTH_NAMES[month - 1]} ${editDay.day}, ${year}` : ''}
        footer={
          <>
            <Button variant="secondary" onClick={() => setEditDay(null)}>Cancel</Button>
            <Button onClick={saveDay} loading={saving}>Save</Button>
          </>
        }
      >
        <div className="space-y-4">
          <Field label="Status">
            <Select value={editForm.status} onChange={(e) => setEditForm((f) => ({ ...f, status: e.target.value }))}>
              {STATUS_OPTIONS.map((s) => (
                <option key={s} value={s}>{getStatusMeta(s).label}</option>
              ))}
            </Select>
          </Field>
          <Field label="Check In">
            <Input type="datetime-local" value={editForm.checkIn} onChange={(e) => setEditForm((f) => ({ ...f, checkIn: e.target.value }))} />
          </Field>
          <Field label="Check Out">
            <Input type="datetime-local" value={editForm.checkOut} onChange={(e) => setEditForm((f) => ({ ...f, checkOut: e.target.value }))} />
          </Field>
          <Field label="Remarks">
            <Input value={editForm.remarks} onChange={(e) => setEditForm((f) => ({ ...f, remarks: e.target.value }))} placeholder="Reason for correction" />
          </Field>
          {editDay?.record?.checkIn && (
            <p className="text-xs text-ink-muted">
              Recorded: {formatTime(editDay.record.checkIn)} – {editDay.record.checkOut ? formatTime(editDay.record.checkOut) : '—'}
            </p>
          )}
        </div>
      </Modal>

      <DeleteEmployeeModal
        employee={employee}
        isOpen={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onDeleted={() => navigate('/employees')}
        onDeactivateInstead={handleDeactivate}
      />
    </div>
  );
}

const SummaryStat = ({ label, value }) => (
  <div className="rounded-control bg-app-bg p-3">
    <p className="text-xs text-ink-muted">{label}</p>
    <p className="mt-0.5 text-sm font-bold text-ink">{value}</p>
  </div>
);
