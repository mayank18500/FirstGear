import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Plus,
  Search,
  X,
} from 'lucide-react';
import StatusCard from '../components/StatusCard';
import { courseApi, extractApiError, learnerApi } from '../services/api';

const EMPTY_LEARNER = {
  firstName: '',
  lastName: '',
  email: '',
  phone: '',
  password: '',
  courseId: '',
  prefersHomePickup: false,
  prefersWomanInstructor: false,
  pickupAddress: '',
};

const statusBadge = {
  ACTIVE: 'bg-brand-50 text-brand-700',
  INACTIVE: 'bg-slate-200 text-slate-600',
  COMPLETED: 'bg-sky-50 text-sky-700',
  DROPPED: 'bg-red-50 text-red-700',
};

export default function LearnersPage() {
  const [data, setData] = useState({
    items: [],
    pagination: { page: 1, totalPages: 1, total: 0 },
    countsByStatus: {},
  });
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);

  const [showCreate, setShowCreate] = useState(false);
  const [form, setForm] = useState(EMPTY_LEARNER);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [learnerRes, courseList] = await Promise.all([
        learnerApi.list({
          page,
          limit: 10,
          ...(search.trim() ? { search: search.trim() } : {}),
          ...(statusFilter ? { status: statusFilter } : {}),
        }),
        courseApi.list(),
      ]);
      setData(learnerRes);
      setCourses(courseList);
    } catch (err) {
      setError(extractApiError(err, 'Failed to load learners.'));
    } finally {
      setLoading(false);
    }
  }, [page, search, statusFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleRegister = async (e) => {
    e.preventDefault();
    setFormError(null);
    setSaving(true);
    try {
      await learnerApi.create({
        ...form,
        courseId: form.courseId || '',
      });
      setForm(EMPTY_LEARNER);
      setShowCreate(false);
      await loadData();
    } catch (err) {
      setFormError(extractApiError(err, 'Unable to register learner.'));
    } finally {
      setSaving(false);
    }
  };

  const counts = data.countsByStatus || {};

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold text-navy-900">Learners Directory</h2>
          <p className="mt-1 text-sm text-slate-500">
            Register learners, assign courses, verify uploaded documents, and track status.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setFormError(null);
            setShowCreate(true);
          }}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-brand-700"
        >
          <Plus className="h-4 w-4" />
          <span>Register Learner</span>
        </button>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatusCard title="Active" value={counts.ACTIVE ?? 0} tone="success" />
        <StatusCard title="Completed" value={counts.COMPLETED ?? 0} tone="neutral" />
        <StatusCard title="Inactive" value={counts.INACTIVE ?? 0} tone="warning" />
        <StatusCard title="Dropped" value={counts.DROPPED ?? 0} tone="danger" />
      </div>

      <section className="rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search name, code, email, or phone..."
              className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="">All statuses</option>
            <option value="ACTIVE">Active</option>
            <option value="COMPLETED">Completed</option>
            <option value="INACTIVE">Inactive</option>
            <option value="DROPPED">Dropped</option>
          </select>
        </div>

        {error && (
          <div className="m-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-5 py-3 font-medium">Learner</th>
                <th className="px-5 py-3 font-medium">Contact</th>
                <th className="px-5 py-3 font-medium">Enrollments</th>
                <th className="px-5 py-3 font-medium">Documents</th>
                <th className="px-5 py-3 font-medium">Status</th>
                <th className="px-5 py-3 text-right font-medium">Profile</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center">
                    <Loader2 className="mx-auto h-5 w-5 animate-spin text-brand-600" />
                  </td>
                </tr>
              ) : data.items.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-slate-500">
                    No learners found.
                  </td>
                </tr>
              ) : (
                data.items.map((learner) => (
                  <tr key={learner.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3">
                      <p className="font-medium text-navy-900">{learner.user?.fullName}</p>
                      <p className="font-mono text-[11px] text-slate-400">{learner.learnerCode}</p>
                    </td>
                    <td className="px-5 py-3 text-xs text-slate-600">
                      <p>{learner.user?.email}</p>
                      <p className="text-slate-400">{learner.user?.phone || '—'}</p>
                    </td>
                    <td className="px-5 py-3 text-xs text-slate-700">
                      {learner.enrollmentCount}
                    </td>
                    <td className="px-5 py-3 text-xs text-slate-700">{learner.documentCount}</td>
                    <td className="px-5 py-3">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${
                          statusBadge[learner.status] || 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {learner.status}
                      </span>
                    </td>
                    <td className="px-5 py-3 text-right">
                      <Link
                        to={`/learners/${learner.id}`}
                        className="inline-flex items-center gap-1 text-xs font-medium text-brand-700 hover:text-brand-800"
                      >
                        <span>Manage</span>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="flex items-center justify-between border-t border-slate-100 px-5 py-3 text-xs text-slate-500">
          <span>
            Page {data.pagination.page} of {data.pagination.totalPages} ({data.pagination.total}{' '}
            total)
          </span>
          <div className="flex gap-1.5">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="rounded-md border border-slate-200 p-1.5 hover:bg-slate-50 disabled:opacity-40"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              disabled={page >= data.pagination.totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="rounded-md border border-slate-200 p-1.5 hover:bg-slate-50 disabled:opacity-40"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </section>

      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-900/40 p-4">
          <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h4 className="text-base font-semibold text-navy-900">Register New Learner</h4>
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {formError && (
              <div className="mt-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                {formError}
              </div>
            )}
            <form onSubmit={handleRegister} className="mt-4 space-y-3 text-sm">
              <div className="grid grid-cols-2 gap-3">
                <input
                  required
                  placeholder="First name"
                  value={form.firstName}
                  onChange={(e) => setForm((f) => ({ ...f, firstName: e.target.value }))}
                  className="rounded-lg border border-slate-300 px-3 py-2"
                />
                <input
                  required
                  placeholder="Last name"
                  value={form.lastName}
                  onChange={(e) => setForm((f) => ({ ...f, lastName: e.target.value }))}
                  className="rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input
                  required
                  type="email"
                  placeholder="Email address"
                  value={form.email}
                  onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                  className="rounded-lg border border-slate-300 px-3 py-2"
                />
                <input
                  placeholder="Phone (optional)"
                  value={form.phone}
                  onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                  className="rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>
              <input
                required
                type="password"
                placeholder="Initial password (8+ chars, A-Z, a-z, 0-9)"
                value={form.password}
                onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
              <select
                value={form.courseId}
                onChange={(e) => setForm((f) => ({ ...f, courseId: e.target.value }))}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
              >
                <option value="">Assign course now (optional)</option>
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} — ₹{c.feeInr}
                  </option>
                ))}
              </select>
              <div className="grid grid-cols-2 gap-3 text-xs text-slate-700">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={form.prefersHomePickup}
                    onChange={(e) => setForm((f) => ({ ...f, prefersHomePickup: e.target.checked }))}
                  />
                  <span>Home pickup</span>
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={form.prefersWomanInstructor}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, prefersWomanInstructor: e.target.checked }))
                    }
                  />
                  <span>Woman instructor</span>
                </label>
              </div>
              {form.prefersHomePickup && (
                <input
                  placeholder="Pickup address"
                  value={form.pickupAddress}
                  onChange={(e) => setForm((f) => ({ ...f, pickupAddress: e.target.value }))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-sm text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-60"
                >
                  {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>Register Learner</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
