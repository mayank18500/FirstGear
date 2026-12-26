import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  Car,
  ChevronLeft,
  ChevronRight,
  GraduationCap,
  Loader2,
  LogOut,
  Plus,
  Search,
  ShieldCheck,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import StatusCard from '../components/StatusCard';
import CoursesGrid from '../components/CoursesGrid';
import { useAuth } from '../context/AuthContext';
import { adminApi, courseApi, extractApiError } from '../services/api';

const EMPTY_CREATE_FORM = {
  role: 'STAFF',
  firstName: '',
  lastName: '',
  email: '',
  phone: '',
  password: '',
  designation: 'Front Desk Coordinator',
  vehicleCategory: 'FOUR_WHEELER',
  shiftStart: '06:00',
  shiftEnd: '14:00',
};

function AdminUsersSection() {
  const [data, setData] = useState({ items: [], pagination: { page: 1, totalPages: 1, total: 0 }, countsByRole: {} });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [page, setPage] = useState(1);

  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState(EMPTY_CREATE_FORM);
  const [creating, setCreating] = useState(false);
  const [formError, setFormError] = useState(null);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await adminApi.listUsers({
        page,
        limit: 8,
        ...(search.trim() ? { search: search.trim() } : {}),
        ...(roleFilter ? { role: roleFilter } : {}),
      });
      setData(result);
    } catch (err) {
      setError(extractApiError(err, 'Failed to load users.'));
    } finally {
      setLoading(false);
    }
  }, [page, search, roleFilter]);

  useEffect(() => {
    loadUsers();
  }, [loadUsers]);

  const handleCreateUser = async (e) => {
    e.preventDefault();
    setFormError(null);
    setCreating(true);
    try {
      await adminApi.createUser({
        role: form.role,
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        password: form.password,
        ...(form.role === 'STAFF' ? { designation: form.designation } : {}),
        ...(form.role === 'INSTRUCTOR'
          ? {
              vehicleCategory: form.vehicleCategory,
              shiftStart: form.shiftStart,
              shiftEnd: form.shiftEnd,
            }
          : {}),
      });
      setForm(EMPTY_CREATE_FORM);
      setShowModal(false);
      await loadUsers();
    } catch (err) {
      setFormError(extractApiError(err, 'Unable to create user.'));
    } finally {
      setCreating(false);
    }
  };

  const counts = data.countsByRole || {};

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatusCard title="Total Admins" value={counts.ADMIN ?? 0} icon={ShieldCheck} tone="neutral" />
        <StatusCard title="Staff Members" value={counts.STAFF ?? 0} icon={UserCheck} tone="neutral" />
        <StatusCard title="Instructors" value={counts.INSTRUCTOR ?? 0} icon={Car} tone="success" />
        <StatusCard title="Learners" value={counts.LEARNER ?? 0} icon={GraduationCap} tone="success" />
      </div>

      <section className="rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="text-base font-semibold text-navy-900">Users &amp; Role Management</h3>
            <p className="text-xs text-slate-500">
              Protected by RBAC (<code className="font-mono">ADMIN</code> only)
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setFormError(null);
              setShowModal(true);
            }}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-brand-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-brand-700"
          >
            <Plus className="h-4 w-4" />
            <span>Add User</span>
          </button>
        </div>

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
              placeholder="Search name, email, or phone..."
              className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
            />
          </div>
          <select
            value={roleFilter}
            onChange={(e) => {
              setRoleFilter(e.target.value);
              setPage(1);
            }}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
          >
            <option value="">All roles</option>
            <option value="ADMIN">ADMIN</option>
            <option value="STAFF">STAFF</option>
            <option value="INSTRUCTOR">INSTRUCTOR</option>
            <option value="LEARNER">LEARNER</option>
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
                <th className="px-5 py-3 font-medium">Name</th>
                <th className="px-5 py-3 font-medium">Email</th>
                <th className="px-5 py-3 font-medium">Role</th>
                <th className="px-5 py-3 font-medium">Code</th>
                <th className="px-5 py-3 font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-5 py-8 text-center text-slate-500">
                    <Loader2 className="mx-auto h-5 w-5 animate-spin text-brand-600" />
                  </td>
                </tr>
              ) : data.items.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-8 text-center text-slate-500">
                    No matching users found.
                  </td>
                </tr>
              ) : (
                data.items.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3 font-medium text-navy-900">{u.fullName}</td>
                    <td className="px-5 py-3 text-slate-600">{u.email}</td>
                    <td className="px-5 py-3">
                      <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                        {u.role}
                      </span>
                    </td>
                    <td className="px-5 py-3 font-mono text-xs text-slate-500">
                      {u.profile?.learnerCode || u.profile?.employeeCode || '—'}
                    </td>
                    <td className="px-5 py-3">
                      <span
                        className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${
                          u.isActive ? 'bg-brand-50 text-brand-700' : 'bg-red-50 text-red-700'
                        }`}
                      >
                        {u.isActive ? 'Active' : 'Disabled'}
                      </span>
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

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-900/40 p-4">
          <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h4 className="text-base font-semibold text-navy-900">Create User Account</h4>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {formError && (
              <div className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                {formError}
              </div>
            )}

            <form onSubmit={handleCreateUser} className="mt-4 space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-navy-800">Role</label>
                <select
                  value={form.role}
                  onChange={(e) => setForm((f) => ({ ...f, role: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                >
                  <option value="STAFF">STAFF</option>
                  <option value="INSTRUCTOR">INSTRUCTOR</option>
                  <option value="LEARNER">LEARNER</option>
                  <option value="ADMIN">ADMIN</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input
                  required
                  placeholder="First name"
                  value={form.firstName}
                  onChange={(e) => setForm((f) => ({ ...f, firstName: e.target.value }))}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <input
                  required
                  placeholder="Last name"
                  value={form.lastName}
                  onChange={(e) => setForm((f) => ({ ...f, lastName: e.target.value }))}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input
                  required
                  type="email"
                  placeholder="Email"
                  value={form.email}
                  onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <input
                  placeholder="Phone (optional)"
                  value={form.phone}
                  onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <input
                required
                type="password"
                placeholder="Temp password (8+ chars, A-Z, a-z, 0-9)"
                value={form.password}
                onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              {form.role === 'INSTRUCTOR' && (
                <div className="grid grid-cols-3 gap-3">
                  <select
                    value={form.vehicleCategory}
                    onChange={(e) => setForm((f) => ({ ...f, vehicleCategory: e.target.value }))}
                    className="rounded-lg border border-slate-300 bg-white px-2 py-2 text-sm"
                  >
                    <option value="FOUR_WHEELER">Car</option>
                    <option value="TWO_WHEELER">Scooter</option>
                    <option value="BOTH">Both</option>
                  </select>
                  <input
                    type="time"
                    value={form.shiftStart}
                    onChange={(e) => setForm((f) => ({ ...f, shiftStart: e.target.value }))}
                    className="rounded-lg border border-slate-300 px-2 py-2 text-sm"
                  />
                  <input
                    type="time"
                    value={form.shiftEnd}
                    onChange={(e) => setForm((f) => ({ ...f, shiftEnd: e.target.value }))}
                    className="rounded-lg border border-slate-300 px-2 py-2 text-sm"
                  />
                </div>
              )}
              {form.role === 'STAFF' && (
                <input
                  placeholder="Designation"
                  value={form.designation}
                  onChange={(e) => setForm((f) => ({ ...f, designation: e.target.value }))}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
              )}

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-60"
                >
                  {creating && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>Create User</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default function DashboardPage() {
  const { user, role, logoutAll } = useAuth();
  const [courses, setCourses] = useState([]);
  const [coursesLoading, setCoursesLoading] = useState(true);
  const [coursesError, setCoursesError] = useState(null);

  useEffect(() => {
    let active = true;
    courseApi
      .list()
      .then((list) => {
        if (active) setCourses(list);
      })
      .catch((err) => {
        if (active) setCoursesError(extractApiError(err, 'Unable to load courses.'));
      })
      .finally(() => {
        if (active) setCoursesLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const codeLabel =
    user?.profile?.learnerCode || user?.profile?.employeeCode || `Role: ${role}`;

  return (
    <div className="space-y-6">
      {/* Welcome Banner */}
      <div className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-brand-700">
            {role} Dashboard
          </p>
          <h2 className="mt-1 text-xl font-semibold text-navy-900">
            Welcome back, {user?.firstName}
          </h2>
          <p className="mt-1 text-sm text-slate-500">
            {user?.email} · <span className="font-mono text-xs">{codeLabel}</span>
          </p>
        </div>

        <button
          type="button"
          onClick={logoutAll}
          className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-red-600"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span>Sign Out All Devices</span>
        </button>
      </div>

      {/* Role-Specific Overview */}
      {role === 'ADMIN' && <AdminUsersSection />}

      {role === 'STAFF' && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <StatusCard
            title="Employee Code"
            value={user?.profile?.employeeCode || '—'}
            subtitle={user?.profile?.designation || 'Operations Staff'}
            icon={Users}
          />
          <StatusCard
            title="Department"
            value={user?.profile?.department || 'Operations'}
            subtitle="Enquiry & learner management coming in Phase 3"
            icon={UserCheck}
          />
          <StatusCard
            title="Active Courses"
            value={coursesLoading ? '...' : courses.length}
            subtitle="Loaded live from Neon PostgreSQL"
            icon={BookOpen}
            tone="success"
          />
        </div>
      )}

      {role === 'INSTRUCTOR' && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <StatusCard
            title="Employee Code"
            value={user?.profile?.employeeCode || '—'}
            subtitle="Instructor profile verified"
            icon={Car}
            tone="success"
          />
          <StatusCard
            title="Shift Hours"
            value={
              user?.profile?.shiftStart && user?.profile?.shiftEnd
                ? `${user.profile.shiftStart} – ${user.profile.shiftEnd}`
                : 'Not assigned'
            }
            subtitle="Scheduling module coming in Phase 4"
            icon={Users}
          />
          <StatusCard
            title="Category"
            value={user?.profile?.vehicleCategory || 'FOUR_WHEELER'}
            subtitle="Lesson assessments coming in Phase 5"
            icon={GraduationCap}
          />
        </div>
      )}

      {role === 'LEARNER' && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <StatusCard
            title="Learner Code"
            value={user?.profile?.learnerCode || '—'}
            subtitle={`Status: ${user?.profile?.status || 'ACTIVE'}`}
            icon={GraduationCap}
            tone="success"
          />
          <StatusCard
            title="Home Pickup"
            value={user?.profile?.prefersHomePickup ? 'Preferred' : 'Not requested'}
            subtitle={user?.profile?.pickupAddress || 'Update address in Phase 3'}
            icon={Car}
          />
          <StatusCard
            title="Woman Instructor"
            value={user?.profile?.prefersWomanInstructor ? 'Preferred' : 'No preference'}
            subtitle="Course enrollment & bookings start Phase 3–4"
            icon={Users}
          />
        </div>
      )}

      {/* Course Catalog (live from Neon PostgreSQL) */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-base font-semibold text-navy-900">Available Courses</h3>
            <p className="text-xs text-slate-500">
              Fetched live from <code className="font-mono">GET /api/courses</code>
            </p>
          </div>
        </div>
        <CoursesGrid courses={courses} loading={coursesLoading} error={coursesError} />
      </section>
    </div>
  );
}
