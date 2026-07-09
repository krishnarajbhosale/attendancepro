import { useEffect, useState, useCallback } from 'react';
import { CalendarDays, Wallet, Download, FileText } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../api/axios.js';
import { PageHeader, Card, Button, Select, Field } from '../components/ui.jsx';
import { formatCurrency, formatMinutes, MONTH_NAMES } from '../utils/format.js';
import { downloadFile } from '../utils/download.js';

export default function Reports() {
  const now = new Date();
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());
  const [summary, setSummary] = useState(null);

  // Attendance filters
  const [attMonth, setAttMonth] = useState(now.getMonth() + 1);
  const [attYear, setAttYear] = useState(now.getFullYear());
  const [employeeId, setEmployeeId] = useState('');
  const [department, setDepartment] = useState('');
  const [employees, setEmployees] = useState([]);
  const [departments, setDepartments] = useState([]);

  // Payroll filters
  const [payMonth, setPayMonth] = useState(now.getMonth() + 1);
  const [payYear, setPayYear] = useState(now.getFullYear());
  const [payDepartment, setPayDepartment] = useState('');

  const [exportingAtt, setExportingAtt] = useState(false);
  const [exportingPay, setExportingPay] = useState(false);

  const loadSummary = useCallback(async () => {
    try {
      const res = await api.get('/reports/summary', { params: { month, year } });
      setSummary(res.data);
    } catch {
      toast.error('Failed to load summary');
    }
  }, [month, year]);

  useEffect(() => { loadSummary(); }, [loadSummary]);

  useEffect(() => {
    api.get('/employees', { params: { page: 1, limit: 100, isActive: true } })
      .then((res) => {
        const list = res.data.data || res.data || [];
        setEmployees(list);
        const deps = [...new Set(list.map((e) => e.department).filter(Boolean))].sort();
        setDepartments(deps);
      })
      .catch(() => {});
  }, []);

  const exportAttendance = async () => {
    setExportingAtt(true);
    try {
      const name = `Attendance_Report_${MONTH_NAMES[attMonth - 1]}${attYear}_Siddhivinayak.pdf`;
      await downloadFile('/reports/attendance/pdf', name, {
        month: attMonth,
        year: attYear,
        ...(employeeId ? { employeeId } : {}),
        ...(department ? { department } : {}),
      });
      toast.success('Attendance report downloaded');
    } catch {
      toast.error('Attendance export failed');
    } finally {
      setExportingAtt(false);
    }
  };

  const exportPayroll = async () => {
    setExportingPay(true);
    try {
      const name = `Payroll_Report_${MONTH_NAMES[payMonth - 1]}${payYear}_Siddhivinayak.pdf`;
      await downloadFile('/reports/payroll/pdf', name, {
        month: payMonth,
        year: payYear,
        ...(payDepartment ? { department: payDepartment } : {}),
      });
      toast.success('Payroll report downloaded');
    } catch {
      toast.error('Payroll export failed');
    } finally {
      setExportingPay(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Reports"
        subtitle="Download monthly attendance and payroll PDFs"
        actions={
          <>
            <Select value={month} onChange={(e) => setMonth(Number(e.target.value))} className="w-36">
              {MONTH_NAMES.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
            </Select>
            <Select value={year} onChange={(e) => setYear(Number(e.target.value))} className="w-28">
              {Array.from({ length: 5 }, (_, i) => now.getFullYear() - i).map((y) => (
                <option key={y} value={y}>{y}</option>
              ))}
            </Select>
          </>
        }
      />

      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <Stat label="Present" value={summary?.totalPresent ?? '—'} />
        <Stat label="Absent" value={summary?.totalAbsent ?? '—'} />
        <Stat label="Half Days" value={summary?.totalHalfDays ?? '—'} />
        <Stat label="Employees" value={summary?.totalEmployees ?? '—'} />
        <Stat label="OT Hours" value={summary ? formatMinutes(Math.round((summary.totalOvertimeHours || 0) * 60)) : '—'} />
        <Stat label="Total Payroll" value={summary ? formatCurrency(summary.totalPayroll) : '—'} />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Attendance Report */}
        <Card className="p-5">
          <div className="mb-4 flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-control bg-app-bg text-navy">
              <CalendarDays size={18} strokeWidth={1.75} />
            </div>
            <div>
              <h3 className="font-display text-section font-semibold text-ink">Attendance Report</h3>
              <p className="text-xs text-ink-muted">Who was present, when — no salary figures</p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Month">
              <Select value={attMonth} onChange={(e) => setAttMonth(Number(e.target.value))}>
                {MONTH_NAMES.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
              </Select>
            </Field>
            <Field label="Year">
              <Select value={attYear} onChange={(e) => setAttYear(Number(e.target.value))}>
                {Array.from({ length: 5 }, (_, i) => now.getFullYear() - i).map((y) => (
                  <option key={y} value={y}>{y}</option>
                ))}
              </Select>
            </Field>
            <Field label="Department / Site">
              <Select value={department} onChange={(e) => setDepartment(e.target.value)}>
                <option value="">All departments</option>
                {departments.map((d) => <option key={d} value={d}>{d}</option>)}
              </Select>
            </Field>
            <Field label="Employee">
              <Select value={employeeId} onChange={(e) => setEmployeeId(e.target.value)}>
                <option value="">All employees</option>
                {employees.map((e) => (
                  <option key={e._id} value={e._id}>{e.name} ({e.employeeCode})</option>
                ))}
              </Select>
            </Field>
          </div>

          <Button className="mt-5 w-full" onClick={exportAttendance} loading={exportingAtt}>
            <FileText size={16} strokeWidth={1.75} /> Download PDF
          </Button>
        </Card>

        {/* Payroll Report */}
        <Card className="p-5">
          <div className="mb-4 flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-control bg-app-bg text-navy">
              <Wallet size={18} strokeWidth={1.75} />
            </div>
            <div>
              <h3 className="font-display text-section font-semibold text-ink">Payroll Report</h3>
              <p className="text-xs text-ink-muted">Who gets paid how much — salary register</p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Field label="Month">
              <Select value={payMonth} onChange={(e) => setPayMonth(Number(e.target.value))}>
                {MONTH_NAMES.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
              </Select>
            </Field>
            <Field label="Year">
              <Select value={payYear} onChange={(e) => setPayYear(Number(e.target.value))}>
                {Array.from({ length: 5 }, (_, i) => now.getFullYear() - i).map((y) => (
                  <option key={y} value={y}>{y}</option>
                ))}
              </Select>
            </Field>
            <Field label="Department / Site">
              <Select value={payDepartment} onChange={(e) => setPayDepartment(e.target.value)}>
                <option value="">All departments</option>
                {departments.map((d) => <option key={d} value={d}>{d}</option>)}
              </Select>
            </Field>
            <div />
          </div>

          <Button className="mt-5 w-full" variant="secondary" onClick={exportPayroll} loading={exportingPay}>
            <Download size={16} strokeWidth={1.75} /> Download PDF
          </Button>
        </Card>
      </div>
    </div>
  );
}

const Stat = ({ label, value }) => (
  <Card className="p-3 text-center">
    <p className="truncate font-display text-base font-bold tabular text-ink">{value}</p>
    <p className="text-[11px] text-ink-muted">{label}</p>
  </Card>
);
