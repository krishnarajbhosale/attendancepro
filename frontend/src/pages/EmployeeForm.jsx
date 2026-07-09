import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import toast from 'react-hot-toast';
import { format } from 'date-fns';
import api from '../api/axios.js';
import { PageHeader, Card, Button, Input, Select, Field } from '../components/ui.jsx';
import { PageLoader } from '../components/Spinner.jsx';

const emptyForm = {
  employeeCode: '',
  name: '',
  phone: '',
  department: '',
  designation: '',
  shiftId: '',
  salaryType: 'monthly',
  monthlySalary: '',
  dailyRate: '',
  overtimeRatePerHour: '',
  joinDate: format(new Date(), 'yyyy-MM-dd'),
};

export default function EmployeeForm() {
  const navigate = useNavigate();
  const { id } = useParams();
  const isEdit = Boolean(id);

  const [form, setForm] = useState(emptyForm);
  const [shifts, setShifts] = useState([]);
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const load = async () => {
      try {
        const shiftRes = await api.get('/shifts');
        setShifts(shiftRes.data);

        if (isEdit) {
          const empRes = await api.get(`/employees/${id}`);
          const e = empRes.data;
          setForm({
            employeeCode: e.employeeCode || '',
            name: e.name || '',
            phone: e.phone || '',
            department: e.department || '',
            designation: e.designation || '',
            shiftId: e.shiftId?._id || e.shiftId || '',
            salaryType: e.salaryType || 'monthly',
            monthlySalary: e.monthlySalary ?? '',
            dailyRate: e.dailyRate ?? '',
            overtimeRatePerHour: e.overtimeRatePerHour ?? '',
            joinDate: e.joinDate ? format(new Date(e.joinDate), 'yyyy-MM-dd') : '',
          });
        }
      } catch {
        toast.error('Failed to load form data');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [id, isEdit]);

  const setField = (key, value) => {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => ({ ...e, [key]: undefined }));
  };

  const validate = () => {
    const e = {};
    if (!form.employeeCode.trim()) e.employeeCode = 'Employee code is required.';
    if (!form.name.trim()) e.name = 'Name is required.';
    if (!form.shiftId) e.shiftId = 'Please select a shift.';
    if (!form.joinDate) e.joinDate = 'Join date is required.';
    if (!['monthly', 'daily'].includes(form.salaryType)) e.salaryType = 'Select a salary type.';
    if (form.salaryType === 'monthly' && !(Number(form.monthlySalary) > 0))
      e.monthlySalary = 'Monthly salary must be greater than 0.';
    if (form.salaryType === 'daily' && !(Number(form.dailyRate) > 0))
      e.dailyRate = 'Daily rate must be greater than 0.';
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const handleSubmit = async (ev) => {
    ev.preventDefault();
    if (!validate()) return;

    const payload = {
      employeeCode: form.employeeCode.trim(),
      name: form.name.trim(),
      phone: form.phone.trim(),
      department: form.department.trim(),
      designation: form.designation.trim(),
      shiftId: form.shiftId,
      salaryType: form.salaryType,
      monthlySalary: form.salaryType === 'monthly' ? Number(form.monthlySalary) : 0,
      dailyRate: form.salaryType === 'daily' ? Number(form.dailyRate) : 0,
      overtimeRatePerHour: Number(form.overtimeRatePerHour) || 0,
      joinDate: form.joinDate,
    };

    setSubmitting(true);
    try {
      if (isEdit) {
        await api.put(`/employees/${id}`, payload);
        toast.success('Employee updated');
        navigate(`/employees/${id}`);
      } else {
        const res = await api.post('/employees', payload);
        toast.success('Employee created');
        navigate(`/employees/${res.data._id}`);
      }
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to save employee');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return <PageLoader />;

  return (
    <div>
      <PageHeader
        title={isEdit ? 'Edit Employee' : 'New Employee'}
        actions={
          <Button variant="secondary" onClick={() => navigate(-1)}>
            <ArrowLeft size={16} strokeWidth={1.75} /> Back
          </Button>
        }
      />

      <Card className="max-w-3xl p-6">
        <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <Field label="Employee Code (Device ID)" required error={errors.employeeCode}>
            <Input
              value={form.employeeCode}
              onChange={(e) => setField('employeeCode', e.target.value)}
              disabled={isEdit}
              placeholder="e.g. 001"
            />
            {isEdit && (
              <p className="mt-1 text-xs text-ink-muted">Device ID cannot be changed.</p>
            )}
          </Field>

          <Field label="Full Name" required error={errors.name}>
            <Input value={form.name} onChange={(e) => setField('name', e.target.value)} />
          </Field>

          <Field label="Phone">
            <Input value={form.phone} onChange={(e) => setField('phone', e.target.value)} />
          </Field>

          <Field label="Department">
            <Input value={form.department} onChange={(e) => setField('department', e.target.value)} />
          </Field>

          <Field label="Designation">
            <Input value={form.designation} onChange={(e) => setField('designation', e.target.value)} />
          </Field>

          <Field label="Shift" required error={errors.shiftId}>
            <Select value={form.shiftId} onChange={(e) => setField('shiftId', e.target.value)}>
              <option value="">Select a shift</option>
              {shifts.map((s) => (
                <option key={s._id} value={s._id}>
                  {s.name} ({s.startTime}–{s.endTime})
                </option>
              ))}
            </Select>
          </Field>

          <Field label="Salary Type" required error={errors.salaryType}>
            <Select value={form.salaryType} onChange={(e) => setField('salaryType', e.target.value)}>
              <option value="monthly">Monthly</option>
              <option value="daily">Daily</option>
            </Select>
          </Field>

          {form.salaryType === 'monthly' ? (
            <Field label="Monthly Salary (₹)" required error={errors.monthlySalary}>
              <Input
                type="number"
                min="0"
                value={form.monthlySalary}
                onChange={(e) => setField('monthlySalary', e.target.value)}
              />
            </Field>
          ) : (
            <Field label="Daily Rate (₹)" required error={errors.dailyRate}>
              <Input
                type="number"
                min="0"
                value={form.dailyRate}
                onChange={(e) => setField('dailyRate', e.target.value)}
              />
            </Field>
          )}

          <Field label="Overtime Rate / hour (₹)">
            <Input
              type="number"
              min="0"
              value={form.overtimeRatePerHour}
              onChange={(e) => setField('overtimeRatePerHour', e.target.value)}
            />
          </Field>

          <Field label="Join Date" required error={errors.joinDate}>
            <Input
              type="date"
              value={form.joinDate}
              onChange={(e) => setField('joinDate', e.target.value)}
            />
          </Field>

          <div className="col-span-full mt-2 flex justify-end gap-2">
            <Button variant="secondary" onClick={() => navigate(-1)} type="button">
              Cancel
            </Button>
            <Button type="submit" loading={submitting}>
              {isEdit ? 'Save Employee' : 'Save Employee'}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
