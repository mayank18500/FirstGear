import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AlertCircle, Eye, EyeOff, KeyRound, Loader2 } from 'lucide-react';
import AuthLayout from '../layouts/AuthLayout';
import { useAuth } from '../context/AuthContext';
import { extractApiError } from '../services/api';

const DEMO_ACCOUNTS = [
  {
    role: 'ADMIN',
    email: 'admin@firstgear.demo',
    password: 'Admin@1234',
    badgeClass: 'bg-navy-900 text-white',
    hint: 'Full access, users, fleet, courses',
  },
  {
    role: 'STAFF',
    email: 'staff@firstgear.demo',
    password: 'Staff@1234',
    badgeClass: 'bg-sky-50 text-sky-700 border border-sky-200',
    hint: 'Enquiries, learners, schedule',
  },
  {
    role: 'INSTRUCTOR',
    email: 'instructor@firstgear.demo',
    password: 'Instructor@1234',
    badgeClass: 'bg-amber-50 text-amber-700 border border-amber-200',
    hint: 'Lessons, skill assessments',
  },
  {
    role: 'LEARNER',
    email: 'learner@firstgear.demo',
    password: 'Learner@1234',
    badgeClass: 'bg-brand-50 text-brand-700 border border-brand-200',
    hint: 'Bookings, progress, theory tests',
  },
];

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo = location.state?.from?.pathname || '/dashboard';

  const [form, setForm] = useState({ email: '', password: '' });
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const fillDemo = (account) => {
    setError(null);
    setForm({ email: account.email, password: account.password });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);

    if (!form.email.trim() || !form.password) {
      setError('Please enter both your email address and password.');
      return;
    }

    setSubmitting(true);
    try {
      await login({ email: form.email.trim(), password: form.password });
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setError(extractApiError(err, 'Unable to sign in. Please check your credentials.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      title="Sign in to FirstGear"
      subtitle="Enter your email and password to access your dashboard."
    >
      {error && (
        <div className="mb-4 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div>
          <label htmlFor="email" className="block text-sm font-medium text-navy-800">
            Email address
          </label>
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            required
            value={form.email}
            onChange={handleChange}
            placeholder="you@example.com"
            className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
          />
        </div>

        <div>
          <label htmlFor="password" className="block text-sm font-medium text-navy-800">
            Password
          </label>
          <div className="relative mt-1.5">
            <input
              id="password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              required
              value={form.password}
              onChange={handleChange}
              placeholder="••••••••"
              className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-3.5 pr-10 text-sm text-slate-900 placeholder:text-slate-400 focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute inset-y-0 right-0 flex items-center pr-3 text-slate-400 hover:text-slate-600"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
          <span>{submitting ? 'Signing in...' : 'Sign In'}</span>
        </button>
      </form>

      {/* Demo Credentials Showcase Panel */}
      <div className="mt-6 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
        <div className="flex items-center gap-1.5 text-xs font-semibold text-navy-900">
          <KeyRound className="h-3.5 w-3.5 text-brand-600" />
          <span>Demo Accounts (click to autofill)</span>
        </div>
        <div className="mt-2.5 space-y-2">
          {DEMO_ACCOUNTS.map((acc) => (
            <button
              key={acc.role}
              type="button"
              onClick={() => fillDemo(acc)}
              className="flex w-full items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-left transition-colors hover:border-brand-400 hover:bg-brand-50/40"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span
                    className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ${acc.badgeClass}`}
                  >
                    {acc.role}
                  </span>
                  <span className="truncate text-[11px] text-slate-500">{acc.hint}</span>
                </div>
                <p className="mt-1 truncate font-mono text-[11px] text-navy-900">
                  {acc.email} · <span className="text-slate-500">{acc.password}</span>
                </p>
              </div>
              <span className="shrink-0 text-[11px] font-medium text-brand-700">Use</span>
            </button>
          ))}
        </div>
      </div>

      <div className="mt-5 flex flex-col gap-2 border-t border-slate-100 pt-4 text-center text-sm text-slate-600 sm:flex-row sm:items-center sm:justify-between sm:text-left">
        <span>
          New learner?{' '}
          <Link to="/register" className="font-medium text-brand-700 hover:text-brand-800">
            Create an account
          </Link>
        </span>
        <Link to="/status" className="text-xs text-slate-500 hover:text-navy-900">
          System Status
        </Link>
      </div>
    </AuthLayout>
  );
}
