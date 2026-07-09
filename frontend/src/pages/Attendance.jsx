import { useEffect, useState, useCallback } from 'react';
import { Download, CalendarDays } from 'lucide-react';
import toast from 'react-hot-toast';
import { format } from 'date-fns';
import api from '../api/axios.js';
import { PageHeader, Card, Button, Input, TableSkeleton } from '../components/ui.jsx';
import EmptyState from '../components/EmptyState.jsx';
import Pagination from '../components/Pagination.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import { formatTime, formatMinutes } from '../utils/format.js';
import { downloadFile } from '../utils/download.js';

export default function Attendance() {
  const [date, setDate] = useState(format(new Date(), 'yyyy-MM-dd'));
  const [records, setRecords] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.get('/attendance/daily', { params: { date, page, limit: 100 } });
      setRecords(res.data.data);
      setPagination(res.data.pagination);
    } catch {
      toast.error('Failed to load attendance');
    } finally {
      setLoading(false);
    }
  }, [date, page]);

  useEffect(() => { load(); }, [load]);

  const handleExport = async () => {
    const d = new Date(date);
    setExporting(true);
    try {
      await downloadFile(
        '/reports/attendance/excel',
        `attendance-${d.getMonth() + 1}-${d.getFullYear()}.xlsx`,
        { month: d.getMonth() + 1, year: d.getFullYear() }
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
        title="Daily Attendance"
        subtitle={format(new Date(date), 'EEEE, dd MMMM yyyy')}
        actions={
          <>
            <Input
              type="date"
              value={date}
              onChange={(e) => { setDate(e.target.value); setPage(1); }}
              className="w-44"
            />
            <Button variant="secondary" onClick={handleExport} loading={exporting}>
              <Download size={16} strokeWidth={1.75} /> Export Month
            </Button>
          </>
        }
      />

      <Card>
        {loading ? (
          <TableSkeleton rows={8} cols={7} />
        ) : records.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={CalendarDays}
              title="No attendance for this date"
              message="Import attendance data or pick another date."
            />
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th className="sticky-col">Employee</th>
                  <th>Check In</th>
                  <th>Check Out</th>
                  <th className="num">Hours</th>
                  <th>Status</th>
                  <th>Late</th>
                  <th className="num">OT</th>
                </tr>
              </thead>
              <tbody>
                {records.map((r) => (
                  <tr key={r._id}>
                    <td className="sticky-col">
                      <p className="font-medium text-ink">{r.employeeId?.name || '—'}</p>
                      <p className="font-mono text-xs text-ink-muted">{r.employeeId?.employeeCode}</p>
                    </td>
                    <td className="text-ink-muted">{formatTime(r.checkIn)}</td>
                    <td className="text-ink-muted">{formatTime(r.checkOut)}</td>
                    <td className="num text-ink-muted">{formatMinutes(r.workedMinutes)}</td>
                    <td><StatusBadge status={r.status} /></td>
                    <td>
                      {r.isLate ? (
                        <span className="rounded-control bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-warning">
                          {r.lateByMinutes}m late
                        </span>
                      ) : (
                        <span className="text-xs text-ink-muted">—</span>
                      )}
                    </td>
                    <td className="num text-ink-muted">
                      {r.overtimeMinutes > 0 ? formatMinutes(r.overtimeMinutes) : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <Pagination pagination={pagination} onPageChange={setPage} />
          </div>
        )}
      </Card>
    </div>
  );
}
