import { Routes, Route, Navigate } from 'react-router-dom';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import Layout from './components/Layout.jsx';
import { useAuth } from './context/AuthContext.jsx';

import Login from './pages/Login.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Employees from './pages/Employees.jsx';
import EmployeeForm from './pages/EmployeeForm.jsx';
import EmployeeDetail from './pages/EmployeeDetail.jsx';
import ImportAttendance from './pages/ImportAttendance.jsx';
import Attendance from './pages/Attendance.jsx';
import Payroll from './pages/Payroll.jsx';
import PayrollDetail from './pages/PayrollDetail.jsx';
import Reports from './pages/Reports.jsx';
import Shifts from './pages/Shifts.jsx';
import Tenants from './pages/admin/Tenants.jsx';
import TenantForm from './pages/admin/TenantForm.jsx';

function HomeRedirect() {
  const { user } = useAuth();
  if (user?.role === 'super_admin') return <Navigate to="/admin/tenants" replace />;
  return <Navigate to="/dashboard" replace />;
}

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />

      {/* Company admin area */}
      <Route
        element={
          <ProtectedRoute roles={['admin']}>
            <Layout />
          </ProtectedRoute>
        }
      >
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/employees" element={<Employees />} />
        <Route path="/employees/new" element={<EmployeeForm />} />
        <Route path="/employees/:id" element={<EmployeeDetail />} />
        <Route path="/employees/:id/edit" element={<EmployeeForm />} />
        <Route path="/import" element={<ImportAttendance />} />
        <Route path="/attendance" element={<Attendance />} />
        <Route path="/payroll" element={<Payroll />} />
        <Route path="/payroll/:employeeId" element={<PayrollDetail />} />
        <Route path="/reports" element={<Reports />} />
        <Route path="/shifts" element={<Shifts />} />
      </Route>

      {/* Super admin area */}
      <Route
        element={
          <ProtectedRoute roles={['super_admin']}>
            <Layout />
          </ProtectedRoute>
        }
      >
        <Route path="/admin/tenants" element={<Tenants />} />
        <Route path="/admin/tenants/new" element={<TenantForm />} />
        <Route path="/admin/tenants/:id/edit" element={<TenantForm />} />
      </Route>

      <Route
        path="/"
        element={
          <ProtectedRoute>
            <HomeRedirect />
          </ProtectedRoute>
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
