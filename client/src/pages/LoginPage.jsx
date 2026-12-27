import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AlertCircle, Eye, EyeOff, Loader2 } from 'lucide-react';
import AuthLayout from '../layouts/AuthLayout';
import { useAuth } from '../context/AuthContext';
import { extractApiError } from '../services/api';

const DEMO_ACCOUNTS = [
  { role: 'Admin', email: 'admin@firstgear.demo', password: 'Admin@1234' },
  { role: 'Staff', email: 'staff@firstgear.demo', password: 'Staff@1234' },
  { role: 'Instructor', email: 'instructor@firstgear.demo', password: 'Instructor@1234' },
  { role: 'Learner', email: 'learner@firstgear.demo', password: 'Learner@1234' },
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
      setError('Enter both your email address and password.');
      return;
    }

    setSubmitting(true);
    try {
      await login({ email: form.email.trim(), password: form.password });
      navigate(redirectTo, { replace: true });
    } catch (err) {
      setError(extractApiError(err, 'Invalid email or password.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout title="Sign in" subtitle="Enter your credentials to access your account.">
      {error && (
        <div className="mb-4 flex items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs text-rose-700">
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div>
          <label htmlFor="email" className="mb-1.5 block text-[13px] font-medium text-slate-700">
            Email
          </label>
          <input
            id="email"
            name="email"
            type="email"
            autoComplete="email"
            autoFocus
            required
            value={form.email}
            onChange={handleChange}
            placeholder="you@firstgear.demo"
            className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-navy-900 placeholder:text-slate-400 transition-colors focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/15"
          />
        </div>

        <div>
          <label
            htmlFor="password"
            className="mb-1.5 block text-[13px] font-medium text-slate-700"
          >
            Password
          </label>
          <div className="relative">
            <input
              id="password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              required
              value={form.password}
              onChange={handleChange}
              placeholder="Enter password"
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-3 pr-9 text-sm text-navy-900 placeholder:text-slate-400 transition-colors focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/15"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute inset-y-0 right-0 flex items-center pr-2.5 text-slate-400 hover:text-slate-700"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-navy-900 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-navy-800 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
          <span>{submitting ? 'Signing in...' : 'Sign in'}</span>
        </button>
      </form>

      <div className="mt-6 border-t border-slate-100 pt-5">
        <p className="mb-2 text-xs font-medium text-slate-500">Quick fill demo account</p>
        <div className="divide-y divide-slate-100 overflow-hidden rounded-lg border border-slate-200">
          {DEMO_ACCOUNTS.map((acc) => {
            const selected = form.email === acc.email;
            return (
              <button
                key={acc.role}
                type="button"
                onClick={() => fillDemo(acc)}
                className={`flex w-full items-center justify-between px-3 py-2 text-left text-xs transition-colors ${
                  selected ? 'bg-brand-50 text-brand-700' : 'bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                <span className="font-medium">{acc.role}</span>
                <span className="font-mono text-[11px] text-slate-500">{acc.email}</span>
              </button>
            );
          })}
        </div>
      </div>

      <p className="mt-5 text-center text-[13px] text-slate-500">
        New learner?{' '}
        <Link to="/register" className="font-medium text-brand-600 hover:text-brand-700">
          Create account
        </Link>
      </p>
    </AuthLayout>
  );
}
