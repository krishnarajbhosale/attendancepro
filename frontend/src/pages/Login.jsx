import { useState } from 'react';
import { useNavigate, useLocation, Navigate } from 'react-router-dom';
import { Mail, Lock, Eye, EyeOff, ShieldCheck } from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext.jsx';
import { Button, Input, Field } from '../components/ui.jsx';
import PoweredBy from '../components/PoweredBy.jsx';
import logo from '../assets/Logo1.png';

export default function Login() {
  const { login, isAuthenticated, user, loading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const homeFor = (role) => (role === 'super_admin' ? '/admin/tenants' : '/dashboard');

  if (!loading && isAuthenticated) {
    return <Navigate to={location.state?.from?.pathname || homeFor(user?.role)} replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!email.trim() || !password) {
      setError('Please enter both email and password.');
      return;
    }

    setSubmitting(true);
    try {
      const loggedIn = await login(email.trim(), password);
      toast.success(`Welcome back, ${loggedIn.name}`);
      navigate(location.state?.from?.pathname || homeFor(loggedIn.role), { replace: true });
    } catch (err) {
      setError(err.response?.data?.error || 'Login failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-brand-navy px-4 py-10">
      <div className="relative w-full max-w-md">
        <div className="mb-6 flex flex-col items-center text-center">
          <img
            src={logo}
            alt="Siddhivinayak Security Services"
            className="block h-36 w-auto max-w-[280px] object-contain object-bottom sm:h-44 sm:max-w-[320px]"
          />
          {/* Negative margin cancels transparent padding baked into Logo1.png */}
          <h1 className="-mt-8 font-display text-2xl font-bold tracking-tight text-brand-on-dark sm:-mt-10">
            Attendance Pro
          </h1>
          <p className="mt-0.5 text-sm text-brand-on-dark-muted">Attendance &amp; Payroll Management</p>
        </div>

        <div className="rounded-card border border-brand bg-brand-surface p-8 shadow-card">
          <div className="mb-6">
            <h2 className="font-display text-section font-semibold text-brand-ink">Sign in to your account</h2>
            <p className="mt-1 text-sm text-brand-muted">Enter your credentials to continue</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            <Field label="Email" required>
              <div className="relative">
                <Mail size={16} strokeWidth={1.75} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-brand-muted" />
                <Input
                  type="email"
                  name="email"
                  autoComplete="username"
                  autoFocus
                  className="pl-9"
                  placeholder="you@company.com"
                  value={email}
                  onChange={(e) => { setEmail(e.target.value); setError(''); }}
                />
              </div>
            </Field>

            <Field label="Password" required>
              <div className="relative">
                <Lock size={16} strokeWidth={1.75} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-brand-muted" />
                <Input
                  type={showPassword ? 'text' : 'password'}
                  name="password"
                  autoComplete="current-password"
                  className="pl-9 pr-10"
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => { setPassword(e.target.value); setError(''); }}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-control p-1.5 text-brand-muted hover:bg-brand-page hover:text-brand-ink"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  tabIndex={-1}
                >
                  {showPassword ? <EyeOff size={16} strokeWidth={1.75} /> : <Eye size={16} strokeWidth={1.75} />}
                </button>
              </div>
            </Field>

            {error && (
              <div className="rounded-control px-3 py-2 text-sm" style={{ backgroundColor: '#FEF2F2', color: 'var(--red)' }} role="alert">
                {error}
              </div>
            )}

            <Button
              type="submit"
              loading={submitting}
              disabled={!email.trim() || !password}
              className="w-full"
            >
              {submitting ? 'Signing in...' : 'Sign in'}
            </Button>
          </form>

          <div className="mt-6 flex items-center justify-center gap-1.5 border-t border-brand pt-5 text-xs text-brand-muted">
            <ShieldCheck size={14} strokeWidth={1.75} style={{ color: 'var(--success)' }} />
            Secure, isolated access for every company
          </div>
        </div>

        <PoweredBy className="mt-6" variant="dark" />

        <p className="mt-3 text-center text-xs text-brand-on-dark-muted">
          © {new Date().getFullYear()} Siddhivinayak Security Services. All rights reserved.
        </p>
      </div>
    </div>
  );
}
