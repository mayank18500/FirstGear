import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BarChart3,
  Bell,
  BookOpen,
  CalendarClock,
  Car,
  ClipboardList,
  FileQuestion,
  GraduationCap,
  IndianRupee,
  Loader2,
  LogOut,
  Plus,
  ShieldCheck,
  TrendingUp,
  UserCheck,
  Users,
  Wrench,
} from 'lucide-react';
import StatusCard from '../components/StatusCard';
import CoursesGrid from '../components/CoursesGrid';
import PageHeader from '../components/ui/PageHeader';
import DataTable from '../components/ui/DataTable';
import StatusBadge from '../components/ui/StatusBadge';
import Modal from '../components/ui/Modal';
import { useToast } from '../components/ui/Toast';
import DetailDrawer, {
  ActivityTimeline,
  DetailField,
  DetailSection,
} from '../components/ui/DetailDrawer';
import { useAuth } from '../context/AuthContext';
import { adminApi, analyticsApi, courseApi, extractApiError, lessonApi } from '../services/api';
import { formatCurrency, formatDateTime, formatEnum } from '../utils/formatters';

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

function QuickActions({ role }) {
  const actionsByRole = {
    ADMIN: [
      { label: 'Enquiries', to: '/enquiries', icon: ClipboardList, desc: 'Manage leads' },
      { label: 'Learners', to: '/learners', icon: Users, desc: 'View directory' },
      { label: 'Schedule', to: '/schedule', icon: CalendarClock, desc: 'Book lessons' },
      { label: 'Finance', to: '/finance', icon: IndianRupee, desc: 'Payments & GST' },
      { label: 'Analytics', to: '/analytics', icon: BarChart3, desc: 'Reports & CSV' },
    ],
    STAFF: [
      { label: 'Enquiries', to: '/enquiries', icon: ClipboardList, desc: 'Manage leads' },
      { label: 'Learners', to: '/learners', icon: Users, desc: 'Register & edit' },
      { label: 'Schedule', to: '/schedule', icon: CalendarClock, desc: 'Book lessons' },
      { label: 'Finance', to: '/finance', icon: IndianRupee, desc: 'Payments' },
    ],
    INSTRUCTOR: [
      { label: 'My Schedule', to: '/schedule', icon: CalendarClock, desc: 'Assess & complete' },
      { label: 'Fleet Ops', to: '/fleet', icon: Wrench, desc: 'Breakdowns & fuel' },
      { label: 'Courses', to: '/courses', icon: BookOpen, desc: 'Catalog' },
    ],
    LEARNER: [
      { label: 'Book Lesson', to: '/schedule', icon: CalendarClock, desc: 'Schedule slot' },
      { label: 'My Progress', to: '/progress', icon: TrendingUp, desc: 'Skill scores' },
      { label: 'Theory Test', to: '/theory', icon: FileQuestion, desc: 'Practice quiz' },
    ],
  };

  const items = actionsByRole[role] || [];
  if (!items.length) return null;

  return (
    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
      {items.map((item) => {
        const Icon = item.icon;
        return (
          <Link
            key={item.to}
            to={item.to}
            className="group flex items-center gap-3 rounded-xl border border-slate-200/90 bg-white px-3.5 py-2.5 shadow-surface transition-all duration-150 hover:border-brand-300 hover:shadow-elevated"
          >
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-slate-100 text-navy-900 transition-colors group-hover:bg-brand-50 group-hover:text-brand-600">
              <Icon className="h-4 w-4" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-navy-900">{item.label}</p>
              <p className="truncate text-[11px] text-slate-400">{item.desc}</p>
            </div>
            <ArrowRight className="h-3.5 w-3.5 shrink-0 text-slate-300 transition-transform group-hover:translate-x-0.5 group-hover:text-brand-600" />
          </Link>
        );
      })}
    </div>
  );
}

function RemindersPanel() {
  const [reminders, setReminders] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    lessonApi
      .reminders()
      .then((res) => setReminders(res || []))
      .catch(() => setReminders([]))
      .finally(() => setLoading(false));
  }, []);

  return (
    <section className="flex h-full flex-col rounded-xl border border-slate-200/90 bg-white p-4 shadow-surface">
      <div className="mb-3 flex items-center justify-between border-b border-slate-100 pb-2.5">
        <div className="flex items-center gap-2">
          <Bell className="h-4 w-4 text-brand-600" />
          <h3 className="text-sm font-semibold text-navy-900">Upcoming Reminders</h3>
        </div>
        <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold tabular-nums text-slate-600">
          {reminders.length}
        </span>
      </div>

      {loading ? (
        <div className="space-y-2.5">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-10 animate-pulse rounded-lg bg-slate-100" />
          ))}
        </div>
      ) : reminders.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center py-6 text-center">
          <Bell className="mb-1.5 h-5 w-5 text-slate-300" />
          <p className="text-xs font-medium text-slate-600">You&apos;re all caught up</p>
          <p className="mt-0.5 text-[11px] text-slate-400">No upcoming lesson reminders.</p>
        </div>
      ) : (
        <ul className="divide-y divide-slate-100">
          {reminders.slice(0, 5).map((r) => (
            <li key={r.id} className="flex items-start gap-2.5 py-2.5 first:pt-0 last:pb-0">
              <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-600" />
              <div className="min-w-0">
                <p className="text-xs leading-snug text-slate-700">{r.message}</p>
                {r.scheduledFor && (
                  <p className="mt-0.5 text-[11px] text-slate-400">
                    {formatDateTime(r.scheduledFor)}
                  </p>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function RevenueOverviewCard({ analytics }) {
  if (!analytics) return null;
  const rows = [
    { label: 'Today', value: analytics.revenue?.daily || 0, color: 'bg-brand-500' },
    { label: 'Last 7 Days', value: analytics.revenue?.weekly || 0, color: 'bg-brand-600' },
    { label: 'Last 30 Days', value: analytics.revenue?.monthly || 0, color: 'bg-navy-900' },
    {
      label: 'All-Time School Revenue',
      value: analytics.revenue?.totalSchoolRevenue || 0,
      color: 'bg-brand-700',
    },
  ];
  const max = Math.max(1, ...rows.map((r) => Number(r.value || 0)));

  return (
    <section className="rounded-xl border border-slate-200/90 bg-white p-4 shadow-surface">
      <div className="mb-3 flex items-center justify-between border-b border-slate-100 pb-2.5">
        <div>
          <h3 className="text-sm font-semibold text-navy-900">Revenue Snapshot</h3>
          <p className="text-[11px] text-slate-400">School fees collected (excl. govt pass-through)</p>
        </div>
        <Link
          to="/analytics"
          className="inline-flex items-center gap-1 text-xs font-medium text-brand-600 hover:text-brand-700"
        >
          <span>Full Report</span>
          <ArrowRight className="h-3 w-3" />
        </Link>
      </div>

      <div className="space-y-3">
        {rows.map((r) => (
          <div key={r.label}>
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-slate-600">{r.label}</span>
              <span className="font-mono font-semibold tabular-nums text-navy-900">
                {formatCurrency(r.value)}
              </span>
            </div>
            <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100">
              <div
                className={`h-full rounded-full transition-all duration-300 ${r.color}`}
                style={{ width: `${Math.max(r.value > 0 ? 4 : 0, (r.value / max) * 100)}%` }}
              />
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function AdminDashboardSection() {
  const toast = useToast();
  const [data, setData] = useState({
    items: [],
    pagination: { page: 1, totalPages: 1, total: 0, limit: 25 },
    countsByRole: {},
  });
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(25);

  const [selectedUser, setSelectedUser] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [form, setForm] = useState(EMPTY_CREATE_FORM);
  const [creating, setCreating] = useState(false);
  const [formError, setFormError] = useState(null);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [result, dash] = await Promise.all([
        adminApi.listUsers({
          page,
          limit,
          ...(search.trim() ? { search: search.trim() } : {}),
          ...(roleFilter ? { role: roleFilter } : {}),
        }),
        analyticsApi.dashboard().catch(() => null),
      ]);
      setData(result);
      if (dash) setAnalytics(dash);
    } catch (err) {
      setError(extractApiError(err, 'Failed to load users.'));
    } finally {
      setLoading(false);
    }
  }, [page, limit, search, roleFilter]);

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
      toast.success('User account created successfully.');
      await loadUsers();
    } catch (err) {
      setFormError(extractApiError(err, 'Unable to create user.'));
    } finally {
      setCreating(false);
    }
  };

  const columns = useMemo(
    () => [
      {
        id: 'fullName',
        label: 'User',
        accessor: 'fullName',
        width: 220,
        hideable: false,
        render: (u) => (
          <div className="min-w-0">
            <p className="truncate font-medium text-navy-900">{u.fullName}</p>
            <p className="truncate text-[11px] text-slate-400">{u.email}</p>
          </div>
        ),
      },
      {
        id: 'role',
        label: 'Role',
        accessor: 'role',
        width: 130,
        filter: {
          type: 'select',
          options: [
            { value: 'ADMIN', label: 'Admin' },
            { value: 'STAFF', label: 'Staff' },
            { value: 'INSTRUCTOR', label: 'Instructor' },
            { value: 'LEARNER', label: 'Learner' },
          ],
        },
        render: (u) => <StatusBadge status={u.role} dot={false} />,
      },
      {
        id: 'code',
        label: 'ID Code',
        accessor: (u) => u.profile?.learnerCode || u.profile?.employeeCode || '',
        width: 140,
        mono: true,
        render: (u, val) => val || '—',
      },
      {
        id: 'phone',
        label: 'Phone',
        accessor: 'phone',
        width: 150,
        mono: true,
        render: (u, val) => val || '—',
      },
      {
        id: 'isActive',
        label: 'Status',
        accessor: (u) => (u.isActive ? 'ACTIVE' : 'INACTIVE'),
        width: 110,
        render: (u) => <StatusBadge status={u.isActive ? 'ACTIVE' : 'INACTIVE'} />,
      },
      {
        id: 'lastLoginAt',
        label: 'Last Sign In',
        accessor: 'lastLoginAt',
        width: 180,
        defaultHidden: true,
        render: (u, val) => (val ? formatDateTime(val) : 'Never'),
      },
    ],
    []
  );

  const counts = data.countsByRole || {};
  const kpis = analytics?.kpis;

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatusCard
          title="Total Learners"
          value={kpis?.totalLearners ?? counts.LEARNER ?? 0}
          subtitle={kpis ? `${kpis.activeEnrollments} active enrollments` : 'Registered accounts'}
          trend={
            kpis ? { label: `${kpis.enquiryConversionRate}% conv.`, tone: 'positive' } : null
          }
          icon={GraduationCap}
          tone="primary"
        />
        <StatusCard
          title="Active Staff & Team"
          value={(kpis?.totalInstructors ?? counts.INSTRUCTOR ?? 0) + (counts.STAFF ?? 0)}
          subtitle={`${kpis?.totalInstructors ?? counts.INSTRUCTOR ?? 0} instructors · ${counts.STAFF ?? 0} staff`}
          icon={Users}
          tone="navy"
        />
        <StatusCard
          title="Today's Lessons"
          value={kpis?.todaysLessons ?? '—'}
          subtitle={kpis ? `${kpis.availableVehicles} vehicles available` : 'Live schedule'}
          trend={
            kpis ? { label: `${kpis.firstAttemptPassPercent}% pass`, tone: 'positive' } : null
          }
          icon={CalendarClock}
          tone="success"
        />
        <StatusCard
          title="Outstanding Fees"
          value={kpis ? formatCurrency(kpis.outstandingPaymentsTotal) : '—'}
          subtitle="Pending school fee balances"
          icon={ShieldCheck}
          tone="warning"
        />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <RevenueOverviewCard analytics={analytics} />
        </div>
        <RemindersPanel />
      </div>

      <DataTable
        tableId="admin-users"
        columns={columns}
        data={data.items}
        loading={loading}
        error={error}
        onRetry={loadUsers}
        onRowClick={(row) => setSelectedUser(row)}
        searchPlaceholder="Search name, email, or phone..."
        serverSide
        searchValue={search}
        onSearchChange={(v) => {
          setSearch(v);
          setPage(1);
        }}
        serverFilters={{ role: roleFilter }}
        onServerFilterChange={(colId, val) => {
          if (colId === 'role') {
            setRoleFilter(val);
            setPage(1);
          }
        }}
        serverPagination={{
          page: data.pagination.page,
          totalPages: data.pagination.totalPages,
          total: data.pagination.total,
          limit,
          onPageChange: setPage,
          onLimitChange: setLimit,
        }}
        toolbarExtra={
          <button
            type="button"
            onClick={() => {
              setFormError(null);
              setShowModal(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-[10px] bg-brand-600 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-brand-700"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add User</span>
          </button>
        }
      />

      <DetailDrawer
        open={Boolean(selectedUser)}
        onClose={() => setSelectedUser(null)}
        title={selectedUser?.fullName}
        subtitle={selectedUser?.email}
        status={selectedUser?.isActive ? 'ACTIVE' : 'INACTIVE'}
      >
        {selectedUser && (
          <>
            <DetailSection title="Account Details">
              <dl className="grid grid-cols-2 gap-3">
                <DetailField
                  label="Role"
                  value={<StatusBadge status={selectedUser.role} dot={false} />}
                />
                <DetailField
                  label="ID Code"
                  value={selectedUser.profile?.learnerCode || selectedUser.profile?.employeeCode}
                  mono
                />
                <DetailField label="Phone" value={selectedUser.phone} mono />
                <DetailField label="Account ID" value={selectedUser.id?.slice(0, 8)} mono />
                <DetailField
                  label="Last Sign In"
                  value={
                    selectedUser.lastLoginAt ? formatDateTime(selectedUser.lastLoginAt) : 'Never'
                  }
                  fullWidth
                />
              </dl>
            </DetailSection>
            <DetailSection title="Activity">
              <ActivityTimeline
                items={[
                  selectedUser.lastLoginAt && {
                    label: 'Most recent sign-in',
                    timestamp: selectedUser.lastLoginAt,
                  },
                  {
                    label: 'Account created',
                    detail: `Provisioned as ${formatEnum(selectedUser.role)}`,
                    timestamp: selectedUser.createdAt,
                  },
                ].filter(Boolean)}
              />
            </DetailSection>
          </>
        )}
      </DetailDrawer>

      <Modal
        open={showModal}
        onClose={() => setShowModal(false)}
        title="Create User Account"
        subtitle="Provision a new team member or learner account."
      >
        {formError && (
          <div className="mb-3 rounded-[10px] border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
            {formError}
          </div>
        )}
        <form onSubmit={handleCreateUser} className="space-y-3 text-xs">
          <div>
            <label className="mb-1 block font-medium text-slate-600">Role</label>
            <select
              value={form.role}
              onChange={(e) => setForm((f) => ({ ...f, role: e.target.value }))}
              className="w-full rounded-[10px] border border-slate-200 bg-white px-3 py-2"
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
              className="rounded-[10px] border border-slate-200 px-3 py-2"
            />
            <input
              required
              placeholder="Last name"
              value={form.lastName}
              onChange={(e) => setForm((f) => ({ ...f, lastName: e.target.value }))}
              className="rounded-[10px] border border-slate-200 px-3 py-2"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <input
              required
              type="email"
              placeholder="Email"
              value={form.email}
              onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
              className="rounded-[10px] border border-slate-200 px-3 py-2"
            />
            <input
              placeholder="Phone (optional)"
              value={form.phone}
              onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
              className="rounded-[10px] border border-slate-200 px-3 py-2"
            />
          </div>
          <input
            required
            type="password"
            placeholder="Temp password (8+ chars, A-Z, a-z, 0-9)"
            value={form.password}
            onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
            className="w-full rounded-[10px] border border-slate-200 px-3 py-2"
          />
          {form.role === 'INSTRUCTOR' && (
            <div className="grid grid-cols-3 gap-3">
              <select
                value={form.vehicleCategory}
                onChange={(e) => setForm((f) => ({ ...f, vehicleCategory: e.target.value }))}
                className="rounded-[10px] border border-slate-200 bg-white px-2 py-2"
              >
                <option value="FOUR_WHEELER">Car</option>
                <option value="TWO_WHEELER">Scooter</option>
                <option value="BOTH">Both</option>
              </select>
              <input
                type="time"
                value={form.shiftStart}
                onChange={(e) => setForm((f) => ({ ...f, shiftStart: e.target.value }))}
                className="rounded-[10px] border border-slate-200 px-2 py-2"
              />
              <input
                type="time"
                value={form.shiftEnd}
                onChange={(e) => setForm((f) => ({ ...f, shiftEnd: e.target.value }))}
                className="rounded-[10px] border border-slate-200 px-2 py-2"
              />
            </div>
          )}
          {form.role === 'STAFF' && (
            <input
              placeholder="Designation"
              value={form.designation}
              onChange={(e) => setForm((f) => ({ ...f, designation: e.target.value }))}
              className="w-full rounded-[10px] border border-slate-200 px-3 py-2"
            />
          )}
          <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
            <button
              type="button"
              onClick={() => setShowModal(false)}
              className="rounded-[10px] border border-slate-200 px-3.5 py-2 font-medium text-slate-600 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={creating}
              className="inline-flex items-center gap-1.5 rounded-[10px] bg-brand-600 px-3.5 py-2 font-medium text-white hover:bg-brand-700 disabled:opacity-60"
            >
              {creating && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>Create User</span>
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

function UpcomingLessonsCard() {
  const [lessons, setLessons] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    lessonApi
      .list({ limit: 8 })
      .then((res) => setLessons(res.items || []))
      .catch(() => setLessons([]))
      .finally(() => setLoading(false));
  }, []);

  const columns = useMemo(
    () => [
      {
        id: 'lessonCode',
        label: 'Lesson',
        accessor: 'lessonCode',
        width: 140,
        mono: true,
        render: (l) => (
          <div>
            <p className="font-mono text-xs font-medium text-navy-900">{l.lessonCode}</p>
            <p className="font-sans text-[11px] text-slate-400">{l.durationMinutes} min</p>
          </div>
        ),
      },
      {
        id: 'scheduledStart',
        label: 'Date & Time',
        accessor: 'scheduledStart',
        width: 170,
        render: (l, val) => formatDateTime(val),
      },
      {
        id: 'learner',
        label: 'Learner',
        accessor: (l) => l.learner?.fullName || '',
        width: 160,
      },
      {
        id: 'vehicle',
        label: 'Vehicle',
        accessor: (l) => l.vehicle?.vehicleCode || '',
        width: 110,
        mono: true,
      },
      {
        id: 'status',
        label: 'Status',
        accessor: 'status',
        width: 120,
        render: (l) => <StatusBadge status={l.status} />,
      },
    ],
    []
  );

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-navy-900">Recent &amp; Upcoming Lessons</h3>
        <Link
          to="/schedule"
          className="inline-flex items-center gap-1 text-xs font-medium text-brand-600 hover:text-brand-700"
        >
          <span>Open Schedule</span>
          <ArrowRight className="h-3 w-3" />
        </Link>
      </div>
      <DataTable
        tableId="dashboard-lessons"
        columns={columns}
        data={lessons}
        loading={loading}
        defaultPageSize={10}
        maxHeight="max-h-[360px]"
        searchPlaceholder="Filter lessons..."
        emptyTitle="No lessons scheduled"
        emptyDescription="Assigned lessons will appear here once booked."
      />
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
    user?.profile?.learnerCode || user?.profile?.employeeCode || formatEnum(role);

  return (
    <div className="space-y-4">
      <PageHeader
        title={`Welcome back, ${user?.firstName}`}
        subtitle={`${user?.email} · ${codeLabel}`}
        meta={<StatusBadge status={role} dot={false} />}
        actions={
          <button
            type="button"
            onClick={logoutAll}
            className="inline-flex items-center gap-1.5 rounded-[10px] border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-rose-700"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Sign Out All Devices</span>
          </button>
        }
      />

      <QuickActions role={role} />

      {role === 'ADMIN' && <AdminDashboardSection />}

      {role === 'STAFF' && (
        <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <StatusCard
              title="Employee Code"
              value={user?.profile?.employeeCode || '—'}
              subtitle={user?.profile?.designation || 'Operations Staff'}
              icon={Users}
              tone="primary"
            />
            <StatusCard
              title="Department"
              value={user?.profile?.department || 'Operations'}
              subtitle="Enquiries, learners & scheduling"
              icon={UserCheck}
              tone="navy"
            />
            <StatusCard
              title="Active Courses"
              value={coursesLoading ? '...' : courses.length}
              subtitle="Live course catalog"
              icon={BookOpen}
              tone="success"
            />
          </div>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <div className="lg:col-span-2">
              <UpcomingLessonsCard />
            </div>
            <RemindersPanel />
          </div>
        </>
      )}

      {role === 'INSTRUCTOR' && (
        <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <StatusCard
              title="Employee Code"
              value={user?.profile?.employeeCode || '—'}
              subtitle="Instructor profile active"
              icon={Car}
              tone="primary"
            />
            <StatusCard
              title="Shift Hours"
              value={
                user?.profile?.shiftStart && user?.profile?.shiftEnd
                  ? `${user.profile.shiftStart} – ${user.profile.shiftEnd}`
                  : 'Not assigned'
              }
              subtitle="Daily teaching window (IST)"
              icon={CalendarClock}
              tone="navy"
            />
            <StatusCard
              title="Category"
              value={formatEnum(user?.profile?.vehicleCategory || 'FOUR_WHEELER')}
              subtitle="Assigned lesson vehicle class"
              icon={GraduationCap}
              tone="success"
            />
          </div>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <div className="lg:col-span-2">
              <UpcomingLessonsCard />
            </div>
            <RemindersPanel />
          </div>
        </>
      )}

      {role === 'LEARNER' && (
        <>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <StatusCard
              title="Learner Code"
              value={user?.profile?.learnerCode || '—'}
              subtitle={`Status: ${formatEnum(user?.profile?.status || 'ACTIVE')}`}
              icon={GraduationCap}
              tone="primary"
            />
            <StatusCard
              title="Home Pickup"
              value={user?.profile?.prefersHomePickup ? 'Preferred' : 'Not requested'}
              subtitle={user?.profile?.pickupAddress || 'No address added'}
              icon={Car}
              tone="navy"
            />
            <StatusCard
              title="Woman Instructor"
              value={user?.profile?.prefersWomanInstructor ? 'Preferred' : 'No preference'}
              subtitle="Booking preference"
              icon={Users}
            />
          </div>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            <div className="lg:col-span-2">
              <UpcomingLessonsCard />
            </div>
            <RemindersPanel />
          </div>
        </>
      )}

      {role !== 'ADMIN' && (
        <section className="space-y-2.5">
          <h3 className="text-sm font-semibold text-navy-900">Available Courses</h3>
          <CoursesGrid courses={courses} loading={coursesLoading} error={coursesError} />
        </section>
      )}
    </div>
  );
}
