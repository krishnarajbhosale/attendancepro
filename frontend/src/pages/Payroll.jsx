import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Wallet, Download, Lock, Play } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../api/axios.js';
import { PageHeader, Card, Button, Select, TableSkeleton } from '../components/ui.jsx';
import EmptyState from '../components/EmptyState.jsx';
import Pagination from '../components/Pagination.jsx';
import { formatCurrency, formatMinutes, MONTH_NAMES } from '../utils/format.js';
import { downloadFile } from '../utils/download.js';

export default function Payroll() {
  const navigate = useNavigate();
  const now = new Date();
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());
  const [rows, setRows] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [finalizing, setFinalizing] = useState(false);
  const [exporting, setExporting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/payroll', { params: { month, year, page, limit: 100 } });
      setRows(res.data.data);
      setPagination(res.data.pagination);
    } catch {
      toast.error('Failed to load payroll');
    } finally {
      setLoading(false);
    }
  }, [month, year, page]);

  useEffect(() => { load(); }, [load]);

  const allFinalized = rows.length > 0 && rows.every((r) => r.status === 'finalized');
  const hasDrafts = rows.some((r) => r.status === 'draft');

  const handleGenerate = async () => {
    setGenerating(true);
    try {
      const res = await api.post('/payroll/generate', null, { params: { month, year } });
      const skipped = res.data.skipped?.length || 0;
      toast.success(`Generated ${res.data.generated} payrolls${skipped ? `, ${skipped} skipped` : ''}`);
      load();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Generation failed');
    } finally {
      setGenerating(false);
    }
  };

  const handleFinalizeAll = async () => {
    const drafts = rows.filter((r) => r.status === 'draft');
    if (drafts.length === 0) return;
    if (!window.confirm(`Finalize ${drafts.length} draft payroll record(s)? This cannot be undone.`)) return;
    setFinalizing(true);
    try {
      await Promise.all(drafts.map((r) => api.patch(`/payroll/${r._id}/finalize`)));
      toast.success(`Finalized ${drafts.length} record(s)`);
      load();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Finalize failed');
    } finally {
      setFinalizing(false);
    }
  };

  const handleExport = async () => {
    setExporting(true);
    try {
      await downloadFile(
        '/reports/payroll/pdf',
        `Payroll_Report_${MONTH_NAMES[month - 1]}${year}_Siddhivinayak.pdf`,
        { month, year }
      );
    } catch {
      toast.error('Export failed');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div>
      <PageHeader
        title="Payroll"
        subtitle={`${MONTH_NAMES[month - 1]} ${year}`}
        actions={
          <>
            <Select value={month} onChange={(e) => { setMonth(Number(e.target.value)); setPage(1); }} className="w-36">
              {MONTH_NAMES.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}
            </Select>
            <Select value={year} onChange={(e) => { setYear(Number(e.target.value)); setPage(1); }} className="w-28">
              {Array.from({ length: 5 }, (_, i) => now.getFullYear() - i).map((y) => (
                <option key={y} value={y}>{y}</option>
              ))}
            </Select>
          </>
        }
      />

      <div className="mb-4 flex flex-wrap gap-2">
        <Button onClick={handleGenerate} loading={generating} disabled={allFinalized}>
          <Play size={16} strokeWidth={1.75} /> Generate Payroll
        </Button>
        <Button variant="success" onClick={handleFinalizeAll} loading={finalizing} disabled={!hasDrafts}>
          <Lock size={16} strokeWidth={1.75} /> Finalize Month
        </Button>
        <Button variant="secondary" onClick={handleExport} loading={exporting} disabled={rows.length === 0}>
          <Download size={16} strokeWidth={1.75} /> Download PDF
        </Button>
      </div>

      <Card>
        {loading ? (
          <TableSkeleton rows={8} cols={8} />
        ) : rows.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={Wallet}
              title="No payroll generated yet"
              message="Click Generate Payroll to calculate salaries for this month."
              action={<Button onClick={handleGenerate} loading={generating}><Play size={16} strokeWidth={1.75} /> Generate Payroll</Button>}
            />
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th className="sticky-col">Employee</th>
                  <th className="num">Present</th>
                  <th className="num">Absent</th>
                  <th className="num">Half</th>
                  <th className="num">OT</th>
                  <th className="num">Gross</th>
                  <th className="num">Deductions</th>
                  <th className="num">Net Salary</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((p) => {
                  const deductions =
                    (p.deductions?.absentDeduction || 0) + (p.deductions?.halfDayDeduction || 0);
                  return (
                    <tr
                      key={p._id}
                      onClick={() => navigate(`/payroll/${p.employeeId?._id}?month=${month}&year=${year}`)}
                      className="cursor-pointer"
                    >
                      <td className="sticky-col">
                        <p className="font-medium text-ink">{p.employeeId?.name || '—'}</p>
                        <p className="font-mono text-xs text-ink-muted">{p.employeeId?.employeeCode}</p>
                      </td>
                      <td className="num text-ink-muted">{p.presentDays}</td>
                      <td className="num text-ink-muted">{p.absentDays}</td>
                      <td className="num text-ink-muted">{p.halfDays}</td>
                      <td className="num text-ink-muted">{formatMinutes(p.overtimeMinutes)}</td>
                      <td className="num text-ink-muted">{formatCurrency(p.grossSalary)}</td>
                      <td className="num text-brand-red">-{formatCurrency(deductions)}</td>
                      <td className="num font-semibold text-ink">{formatCurrency(p.netSalary)}</td>
                      <td>
                        <span
                          className={`inline-flex rounded-control px-2 py-0.5 text-[11px] font-medium ${
                            p.status === 'finalized'
                              ? 'bg-green-50 text-success'
                              : 'bg-amber-50 text-warning'
                          }`}
                        >
                          {p.status === 'finalized' ? 'Finalized' : 'Draft'}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            <Pagination pagination={pagination} onPageChange={setPage} />
          </div>
        )}
      </Card>
    </div>
  );
}
