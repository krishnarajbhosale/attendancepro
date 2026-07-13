import { useEffect, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Search, UserPlus, Users, Pencil, UserX, Trash2 } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../api/axios.js';
import { PageHeader, Card, Button, Input, TableSkeleton } from '../components/ui.jsx';
import EmptyState from '../components/EmptyState.jsx';
import Pagination from '../components/Pagination.jsx';
import DeleteEmployeeModal from '../components/DeleteEmployeeModal.jsx';
import { formatCurrency } from '../utils/format.js';

export default function Employees() {
  const navigate = useNavigate();
  const [employees, setEmployees] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deactivatingId, setDeactivatingId] = useState(null);

  const load = useCallback(async (searchTerm, pageNum) => {
    setLoading(true);
    try {
      const res = await api.get('/employees', {
        params: { page: pageNum, limit: 50, ...(searchTerm ? { search: searchTerm } : {}) },
      });
      setEmployees(res.data.data);
      setPagination(res.data.pagination);
    } catch {
      toast.error('Failed to load employees');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const t = setTimeout(() => load(search, page), 300);
    return () => clearTimeout(t);
  }, [search, page, load]);

  const handleSearch = (value) => {
    setSearch(value);
    setPage(1);
  };

  // Refresh the current page after a mutation without flashing the skeleton loader.
  const reload = useCallback(() => load(search, page), [load, search, page]);

  const handleDeactivate = async (emp) => {
    if (!emp.isActive || deactivatingId) return;
    setDeactivatingId(emp._id);
    try {
      await api.patch(`/employees/${emp._id}/deactivate`);
      toast.success(`${emp.name} deactivated.`);
      reload();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to deactivate employee');
    } finally {
      setDeactivatingId(null);
    }
  };

  return (
    <div>
      <PageHeader
        title="Employees"
        subtitle="Manage your workforce"
        actions={
          <Button onClick={() => navigate('/employees/new')}>
            <UserPlus size={16} strokeWidth={1.75} />
            Add Employee
          </Button>
        }
      />

      <Card className="mb-4 p-4">
        <div className="relative max-w-sm">
          <Search size={16} strokeWidth={1.75} className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted" />
          <Input
            className="pl-9"
            placeholder="Search by name or code..."
            value={search}
            onChange={(e) => handleSearch(e.target.value)}
          />
        </div>
      </Card>

      <Card>
        {loading ? (
          <TableSkeleton rows={8} cols={6} />
        ) : employees.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={Users}
              title="No records yet — add your first employee"
              message={search ? 'Try a different search term.' : 'Add your first employee to get started.'}
              action={
                !search && (
                  <Button onClick={() => navigate('/employees/new')}>
                    <UserPlus size={16} strokeWidth={1.75} /> Add Employee
                  </Button>
                )
              }
            />
          </div>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th className="sticky-col">Code</th>
                  <th>Name</th>
                  <th>Department</th>
                  <th>Shift</th>
                  <th className="num">Salary</th>
                  <th>Status</th>
                  <th className="text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {employees.map((emp) => (
                  <tr
                    key={emp._id}
                    onClick={() => navigate(`/employees/${emp._id}`)}
                    className="cursor-pointer"
                  >
                    <td className="sticky-col font-mono text-ink-muted">{emp.employeeCode}</td>
                    <td className="font-medium">{emp.name}</td>
                    <td className="text-ink-muted">{emp.department || '—'}</td>
                    <td className="text-ink-muted">{emp.shiftId?.name || '—'}</td>
                    <td className="num text-ink-muted">
                      {emp.salaryType === 'monthly'
                        ? `${formatCurrency(emp.monthlySalary)}/mo`
                        : `${formatCurrency(emp.dailyRate)}/day`}
                    </td>
                    <td>
                      <span
                        className={`inline-flex rounded-control px-2 py-0.5 text-[11px] font-medium ${
                          emp.isActive
                            ? 'bg-green-50 text-success'
                            : 'bg-slate-100 text-ink-muted'
                        }`}
                      >
                        {emp.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => navigate(`/employees/${emp._id}/edit`)}
                          title="Edit employee"
                          aria-label={`Edit ${emp.name}`}
                          className="rounded-md p-1.5 text-steel hover:bg-mist hover:text-ink"
                        >
                          <Pencil size={16} />
                        </button>
                        <button
                          onClick={() => handleDeactivate(emp)}
                          disabled={!emp.isActive || deactivatingId === emp._id}
                          title={emp.isActive
                            ? 'Deactivate — keeps their records for compliance'
                            : 'Already deactivated'}
                          aria-label={`Deactivate ${emp.name}`}
                          className="rounded-md p-1.5 text-steel hover:bg-mist hover:text-ink disabled:opacity-40 disabled:hover:bg-transparent"
                        >
                          <UserX size={16} />
                        </button>
                        <button
                          onClick={() => setDeleteTarget(emp)}
                          title="Delete — permanently removes everything"
                          aria-label={`Delete ${emp.name}`}
                          className="rounded-md p-1.5 text-steel hover:bg-signal/10 hover:text-signal"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <Pagination pagination={pagination} onPageChange={setPage} />
            <p className="border-t border-app-border px-4 py-2.5 text-xs text-steel">
              <strong className="font-medium text-ink">Deactivate</strong> keeps their records for
              compliance. <strong className="font-medium text-signal">Delete</strong> permanently
              removes everything.
            </p>
          </div>
        )}
      </Card>

      <DeleteEmployeeModal
        employee={deleteTarget}
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onDeleted={reload}
        onDeactivateInstead={handleDeactivate}
      />
    </div>
  );
}
