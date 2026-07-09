import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Legend, CartesianGrid,
} from 'recharts';
import {
  UserCheck, UserX, Clock, Users, Upload, Wallet, UserPlus, ArrowRight, PieChart,
} from 'lucide-react';
import { format } from 'date-fns';
import toast from 'react-hot-toast';
import api from '../api/axios.js';
import { PageHeader, Card, TableSkeleton } from '../components/ui.jsx';

const StatCard = ({ label, value, icon: Icon }) => (
  <Card className="p-4">
    <div className="flex items-start justify-between gap-3">
      <div>
        <p className="text-xs font-medium uppercase tracking-wide text-ink-muted">{label}</p>
        <p className="mt-1 font-display text-2xl font-bold tabular text-ink">{value ?? '—'}</p>
      </div>
      <div className="flex h-9 w-9 items-center justify-center rounded-control bg-app-bg text-navy">
        <Icon size={18} strokeWidth={1.75} />
      </div>
    </div>
  </Card>
);

const QuickLink = ({ to, label, icon: Icon }) => (
  <Link
    to={to}
    className="flex items-center justify-between rounded-card border border-app-border bg-surface p-4 shadow-card hover:border-navy/30"
  >
    <div className="flex items-center gap-3">
      <div className="flex h-9 w-9 items-center justify-center rounded-control bg-app-bg text-navy">
        <Icon size={18} strokeWidth={1.75} />
      </div>
      <span className="text-sm font-medium text-ink">{label}</span>
    </div>
    <ArrowRight size={16} strokeWidth={1.75} className="text-ink-muted" />
  </Link>
);

export default function Dashboard() {
  const [stats, setStats] = useState(null);
  const [trend, setTrend] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const now = new Date();
    const load = async () => {
      try {
        const [statsRes, trendRes] = await Promise.all([
          api.get('/dashboard/stats'),
          api.get('/dashboard/monthly-trend', {
            params: { month: now.getMonth() + 1, year: now.getFullYear() },
          }),
        ]);
        setStats(statsRes.data);
        setTrend(
          trendRes.data.map((d) => ({
            ...d,
            day: format(new Date(d.date), 'd'),
          }))
        );
      } catch {
        toast.error('Failed to load dashboard');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  if (loading) {
    return (
      <div>
        <PageHeader title="Dashboard" subtitle={`Overview for ${format(new Date(), 'MMMM yyyy')}`} />
        <TableSkeleton rows={4} cols={4} />
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title="Dashboard"
        subtitle={`Overview for ${format(new Date(), 'MMMM yyyy')}`}
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <StatCard label="Total Guards" value={stats?.totalEmployees ?? 0} icon={Users} />
        <StatCard label="Present Today" value={stats?.todayPresent ?? 0} icon={UserCheck} />
        <StatCard label="Absent" value={stats?.todayAbsent ?? 0} icon={UserX} />
        <StatCard label="Half Days" value={stats?.todayHalfDay ?? 0} icon={PieChart} />
        <StatCard label="Late Today" value={stats?.todayLate ?? 0} icon={Clock} />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-3">
        <Card className="p-4 lg:col-span-2">
          <h3 className="mb-4 font-display text-section font-semibold text-ink">
            Attendance Trend — This Month
          </h3>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={trend}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E3E6EF" />
                <XAxis dataKey="day" tick={{ fontSize: 11, fill: '#6B7280' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#6B7280' }} />
                <Tooltip />
                <Legend />
                <Bar dataKey="present" name="Present" fill="#1F8A4C" radius={[2, 2, 0, 0]} />
                <Bar dataKey="absent" name="Absent" fill="#D9232A" radius={[2, 2, 0, 0]} />
                <Bar dataKey="halfDay" name="Half Day" fill="#C97A00" radius={[2, 2, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <div className="space-y-3">
          <h3 className="font-display text-section font-semibold text-ink">Quick Actions</h3>
          <QuickLink to="/import" label="Import Attendance" icon={Upload} />
          <QuickLink to="/payroll" label="View Payroll" icon={Wallet} />
          <QuickLink to="/employees/new" label="Add Employee" icon={UserPlus} />
        </div>
      </div>
    </div>
  );
}
