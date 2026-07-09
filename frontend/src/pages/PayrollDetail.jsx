import { useEffect, useState, useCallback } from 'react';
import { useParams, useSearchParams, useNavigate } from 'react-router-dom';
import { ArrowLeft, Download, Lock } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../api/axios.js';
import { PageHeader, Card, Button } from '../components/ui.jsx';
import { PageLoader } from '../components/Spinner.jsx';
import { formatCurrency, formatMinutes, MONTH_NAMES } from '../utils/format.js';
import { downloadFile } from '../utils/download.js';

const Line = ({ label, value, strong, accent }) => (
  <div className="flex items-center justify-between py-1.5 text-sm">
    <span className={strong ? 'font-semibold text-ink' : 'text-ink-muted'}>{label}</span>
    <span className={`tabular ${strong ? 'font-bold' : 'font-medium'} ${accent || 'text-ink'}`}>{value}</span>
  </div>
);

export default function PayrollDetail() {
  const { employeeId } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const month = Number(params.get('month')) || new Date().getMonth() + 1;
  const year = Number(params.get('year')) || new Date().getFullYear();

  const [payroll, setPayroll] = useState(null);
  const [loading, setLoading] = useState(true);
  const [downloading, setDownloading] = useState(false);
  const [finalizing, setFinalizing] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get(`/payroll/${employeeId}`, { params: { month, year } });
      setPayroll(res.data);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Payroll not found');
    } finally {
      setLoading(false);
    }
  }, [employeeId, month, year]);

  useEffect(() => { load(); }, [load]);

  const handleDownload = async () => {
    setDownloading(true);
    try {
      const safe = (payroll.employeeId?.name || 'employee').replace(/[^a-zA-Z0-9]/g, '_');
      await downloadFile(`/payroll/${payroll._id}/payslip`, `payslip-${safe}-${month}-${year}.pdf`);
    } catch {
      toast.error('Download failed');
    } finally {
      setDownloading(false);
    }
  };

  const handleFinalize = async () => {
    setFinalizing(true);
    try {
      await api.patch(`/payroll/${payroll._id}/finalize`);
      toast.success('Payroll finalized');
      load();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Finalize failed');
    } finally {
      setFinalizing(false);
    }
  };

  if (loading) return <PageLoader />;
  if (!payroll) return null;

  const emp = payroll.employeeId || {};
  const deductions =
    (payroll.deductions?.absentDeduction || 0) + (payroll.deductions?.halfDayDeduction || 0);

  return (
    <div>
      <PageHeader
        title={`Payslip — ${emp.name || ''}`}
        subtitle={`${MONTH_NAMES[month - 1]} ${year}`}
        actions={
          <>
            <Button variant="secondary" onClick={() => navigate(-1)}>
              <ArrowLeft size={16} /> Back
            </Button>
            {payroll.status === 'draft' && (
              <Button variant="success" onClick={handleFinalize} loading={finalizing}>
                <Lock size={16} /> Finalize
              </Button>
            )}
            <Button onClick={handleDownload} loading={downloading}>
              <Download size={16} strokeWidth={1.75} /> Download PDF
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card className="p-6">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="font-display text-section font-semibold text-ink">Employee & Attendance</h3>
            <span
              className={`inline-flex rounded-control px-2 py-0.5 text-[11px] font-medium ${
                payroll.status === 'finalized' ? 'bg-green-50 text-success' : 'bg-amber-50 text-warning'
              }`}
            >
              {payroll.status === 'finalized' ? 'Finalized' : 'Draft'}
            </span>
          </div>
          <div className="mb-4 rounded-control bg-app-bg p-3 text-sm">
            <p className="font-medium text-ink">{emp.name}</p>
            <p className="font-mono text-xs text-ink-muted">Code: {emp.employeeCode}</p>
            <p className="text-xs text-ink-muted">{emp.designation || '—'} · {emp.department || '—'}</p>
          </div>
          <Line label="Working Days" value={payroll.workingDays} />
          <Line label="Present Days" value={payroll.presentDays} />
          <Line label="Absent Days" value={payroll.absentDays} />
          <Line label="Half Days" value={payroll.halfDays} />
          <Line label="Late Days" value={payroll.lateDays} />
          <Line label="Overtime" value={formatMinutes(payroll.overtimeMinutes)} />
        </Card>

        <Card className="p-6">
          <h3 className="mb-4 font-display text-section font-semibold text-ink">Salary Breakdown</h3>
          <Line label="Gross Salary" value={formatCurrency(payroll.grossSalary)} />
          <Line label="Absent Deduction" value={`-${formatCurrency(payroll.deductions?.absentDeduction)}`} accent="text-brand-red" />
          <Line label="Half Day Deduction" value={`-${formatCurrency(payroll.deductions?.halfDayDeduction)}`} accent="text-brand-red" />
          <Line label="Total Deductions" value={`-${formatCurrency(deductions)}`} accent="text-brand-red" />
          <Line label="Overtime Pay" value={`+${formatCurrency(payroll.overtimePay)}`} accent="text-success" />
          <div className="my-3 border-t border-app-border" />
          <Line label="Net Salary" value={formatCurrency(payroll.netSalary)} strong accent="text-navy" />
        </Card>
      </div>
    </div>
  );
}
