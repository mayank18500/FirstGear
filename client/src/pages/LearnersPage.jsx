import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Loader2, Plus, X } from 'lucide-react';
import StatusCard from '../components/StatusCard';
import PageHeader from '../components/ui/PageHeader';
import DataTable from '../components/ui/DataTable';
import StatusBadge from '../components/ui/StatusBadge';
import DetailDrawer, {
  ActivityTimeline,
  DetailField,
  DetailSection,
} from '../components/ui/DetailDrawer';
import { useToast } from '../components/ui/Toast';
import { courseApi, extractApiError, learnerApi } from '../services/api';
import { formatCurrency, formatDate } from '../utils/formatters';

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

export default function LearnersPage() {
  const toast = useToast();
  const [data, setData] = useState({
    items: [],
    pagination: { page: 1, totalPages: 1, total: 0, limit: 25 },
    countsByStatus: {},
  });
  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(25);

  const [selected, setSelected] = useState(null);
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
          limit,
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
  }, [page, limit, search, statusFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleRegister = async (e) => {
    e.preventDefault();
    setFormError(null);
    setSaving(true);
    try {
      await learnerApi.create({ ...form, courseId: form.courseId || '' });
      setForm(EMPTY_LEARNER);
      setShowCreate(false);
      toast.success('Learner registered successfully.');
      await loadData();
    } catch (err) {
      setFormError(extractApiError(err, 'Unable to register learner.'));
    } finally {
      setSaving(false);
    }
  };

  const columns = useMemo(
    () => [
      {
        id: 'learner',
        label: 'Learner',
        accessor: (l) => l.user?.fullName || '',
        width: 220,
        hideable: false,
        render: (l) => (
          <div className="min-w-0">
            <p className="truncate font-medium text-navy-900">{l.user?.fullName}</p>
            <p className="truncate font-mono text-[11px] text-slate-400">{l.learnerCode}</p>
          </div>
        ),
      },
      {
        id: 'email',
        label: 'Email',
        accessor: (l) => l.user?.email || '',
        width: 210,
      },
      {
        id: 'phone',
        label: 'Phone',
        accessor: (l) => l.user?.phone || '',
        width: 140,
        mono: true,
        render: (l, val) => val || '—',
      },
      {
        id: 'enrollmentCount',
        label: 'Enrollments',
        accessor: 'enrollmentCount',
        width: 110,
        align: 'right',
        numeric: true,
      },
      {
        id: 'documentCount',
        label: 'Documents',
        accessor: 'documentCount',
        width: 110,
        align: 'right',
        numeric: true,
      },
      {
        id: 'status',
        label: 'Status',
        accessor: 'status',
        width: 120,
        filter: {
          type: 'select',
          options: [
            { value: 'ACTIVE', label: 'Active' },
            { value: 'COMPLETED', label: 'Completed' },
            { value: 'INACTIVE', label: 'Inactive' },
            { value: 'DROPPED', label: 'Dropped' },
          ],
        },
        render: (l) => <StatusBadge status={l.status} />,
      },
      {
        id: 'createdAt',
        label: 'Joined',
        accessor: 'createdAt',
        width: 120,
        defaultHidden: true,
        render: (l, val) => formatDate(val),
      },
      {
        id: 'profile',
        label: 'Profile',
        sortable: false,
        searchable: false,
        align: 'right',
        width: 100,
        render: (l) => (
          <Link
            to={`/learners/${l.id}`}
            className="inline-flex items-center gap-1 text-xs font-medium text-brand-600 hover:text-brand-800"
          >
            <span>Manage</span>
            <ArrowRight className="h-3 w-3" />
          </Link>
        ),
      },
    ],
    []
  );

  const counts = data.countsByStatus || {};

  return (
    <div className="space-y-4">
      <PageHeader
        title="Learners Directory"
        subtitle="Register learners, assign courses, verify documents, and track enrollment status."
        actions={
          <button
            type="button"
            onClick={() => {
              setFormError(null);
              setShowCreate(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-md bg-brand-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-brand-700"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Register Learner</span>
          </button>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatusCard title="Active" value={counts.ACTIVE ?? 0} tone="success" />
        <StatusCard title="Completed" value={counts.COMPLETED ?? 0} tone="primary" />
        <StatusCard title="Inactive" value={counts.INACTIVE ?? 0} tone="warning" />
        <StatusCard title="Dropped" value={counts.DROPPED ?? 0} tone="danger" />
      </div>

      <DataTable
        tableId="learners"
        columns={columns}
        data={data.items}
        loading={loading}
        error={error}
        onRetry={loadData}
        onRowClick={(row) => setSelected(row)}
        searchPlaceholder="Search name, code, email, or phone..."
        serverSide
        searchValue={search}
        onSearchChange={(v) => {
          setSearch(v);
          setPage(1);
        }}
        serverFilters={{ status: statusFilter }}
        onServerFilterChange={(colId, val) => {
          if (colId === 'status') {
            setStatusFilter(val);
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
      />

      <DetailDrawer
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected?.user?.fullName}
        subtitle={selected?.learnerCode}
        status={selected?.status}
        footer={
          selected && (
            <Link
              to={`/learners/${selected.id}`}
              className="inline-flex items-center gap-1.5 rounded-md bg-brand-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-brand-700"
            >
              <span>Open Full Profile</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          )
        }
      >
        {selected && (
          <>
            <DetailSection title="Learner Details">
              <dl className="grid grid-cols-2 gap-3">
                <DetailField label="Email" value={selected.user?.email} />
                <DetailField label="Phone" value={selected.user?.phone} mono />
                <DetailField label="Enrollments" value={selected.enrollmentCount} />
                <DetailField label="Documents" value={selected.documentCount} />
                <DetailField
                  label="Home Pickup"
                  value={selected.prefersHomePickup ? 'Preferred' : 'No'}
                />
                <DetailField
                  label="Woman Instructor"
                  value={selected.prefersWomanInstructor ? 'Preferred' : 'No preference'}
                />
                <DetailField label="Pickup Address" value={selected.pickupAddress} fullWidth />
              </dl>
            </DetailSection>
            <DetailSection title="Activity History">
              <ActivityTimeline
                items={[
                  {
                    label: `Current status: ${selected.status}`,
                    timestamp: selected.updatedAt || selected.createdAt,
                  },
                  {
                    label: 'Learner registered',
                    detail: `Code: ${selected.learnerCode}`,
                    timestamp: selected.createdAt,
                  },
                ]}
              />
            </DetailSection>
          </>
        )}
      </DetailDrawer>

      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-900/40 p-4">
          <div className="w-full max-w-lg rounded-lg border border-slate-200 bg-white p-5 shadow-popover">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h4 className="text-sm font-semibold text-navy-900">Register New Learner</h4>
              <button
                type="button"
                onClick={() => setShowCreate(false)}
                className="rounded-md p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {formError && (
              <div className="mt-3 rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                {formError}
              </div>
            )}
            <form onSubmit={handleRegister} className="mt-4 space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <input
                  required
                  placeholder="First name"
                  value={form.firstName}
                  onChange={(e) => setForm((f) => ({ ...f, firstName: e.target.value }))}
                  className="rounded-md border border-slate-200 px-3 py-2"
                />
                <input
                  required
                  placeholder="Last name"
                  value={form.lastName}
                  onChange={(e) => setForm((f) => ({ ...f, lastName: e.target.value }))}
                  className="rounded-md border border-slate-200 px-3 py-2"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <input
                  required
                  type="email"
                  placeholder="Email address"
                  value={form.email}
                  onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                  className="rounded-md border border-slate-200 px-3 py-2"
                />
                <input
                  placeholder="Phone (optional)"
                  value={form.phone}
                  onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                  className="rounded-md border border-slate-200 px-3 py-2"
                />
              </div>
              <input
                required
                type="password"
                placeholder="Initial password (8+ chars, A-Z, a-z, 0-9)"
                value={form.password}
                onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
                className="w-full rounded-md border border-slate-200 px-3 py-2"
              />
              <select
                value={form.courseId}
                onChange={(e) => setForm((f) => ({ ...f, courseId: e.target.value }))}
                className="w-full rounded-md border border-slate-200 bg-white px-3 py-2"
              >
                <option value="">Assign course now (optional)</option>
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} — {formatCurrency(c.feeInr)}
                  </option>
                ))}
              </select>
              <div className="grid grid-cols-2 gap-3 text-slate-700">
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
                  className="w-full rounded-md border border-slate-200 px-3 py-2"
                />
              )}

              <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="rounded-md border border-slate-200 px-3.5 py-1.5 font-medium text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 rounded-md bg-brand-600 px-3.5 py-1.5 font-medium text-white hover:bg-brand-700 disabled:opacity-60"
                >
                  {saving && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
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
