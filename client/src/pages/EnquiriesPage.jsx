import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Loader2, Plus, X } from 'lucide-react';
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
import { courseApi, enquiryApi, extractApiError } from '../services/api';
import { formatCurrency, formatDate, formatEnum } from '../utils/formatters';

const EMPTY_ENQUIRY = {
  fullName: '',
  email: '',
  phone: '',
  source: 'WALK_IN',
  interestedCourseId: '',
  prefersHomePickup: false,
  prefersWomanInstructor: false,
  followUpDate: '',
  notes: '',
};

export default function EnquiriesPage() {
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
  const [createForm, setCreateForm] = useState(EMPTY_ENQUIRY);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState(null);

  const [converting, setConverting] = useState(null);
  const [convertForm, setConvertForm] = useState({
    courseId: '',
    email: '',
    pickupAddress: '',
    notes: '',
  });
  const [convertResult, setConvertResult] = useState(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [enquiryRes, courseList] = await Promise.all([
        enquiryApi.list({
          page,
          limit,
          ...(search.trim() ? { search: search.trim() } : {}),
          ...(statusFilter ? { status: statusFilter } : {}),
        }),
        courseApi.list(),
      ]);
      setData(enquiryRes);
      setCourses(courseList);
    } catch (err) {
      setError(extractApiError(err, 'Failed to load enquiries.'));
    } finally {
      setLoading(false);
    }
  }, [page, limit, search, statusFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreate = async (e) => {
    e.preventDefault();
    setFormError(null);
    setSaving(true);
    try {
      await enquiryApi.create({
        ...createForm,
        interestedCourseId: createForm.interestedCourseId || '',
      });
      setCreateForm(EMPTY_ENQUIRY);
      setShowCreate(false);
      toast.success('New enquiry added.');
      await loadData();
    } catch (err) {
      setFormError(extractApiError(err, 'Unable to create enquiry.'));
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = useCallback(
    async (id, nextStatus) => {
      try {
        await enquiryApi.update(id, { status: nextStatus });
        setSelected((prev) => (prev?.id === id ? { ...prev, status: nextStatus } : prev));
        toast.success(`Enquiry status updated to ${formatEnum(nextStatus)}.`);
        await loadData();
      } catch (err) {
        toast.error(extractApiError(err, 'Unable to update status.'));
      }
    },
    [loadData, toast]
  );

  const handleBulkStatus = async (rows, nextStatus, clearSelection) => {
    const updatable = rows.filter((r) => r.status !== 'CONVERTED');
    if (!updatable.length) return;
    try {
      await Promise.all(updatable.map((r) => enquiryApi.update(r.id, { status: nextStatus })));
      toast.success(`Updated ${updatable.length} enquiry record(s) to ${formatEnum(nextStatus)}.`);
      clearSelection();
      await loadData();
    } catch (err) {
      toast.error(extractApiError(err, 'Bulk status update failed.'));
    }
  };

  const openConvert = useCallback(
    (enquiry) => {
      setConverting(enquiry);
      setConvertForm({
        courseId: enquiry.interestedCourse?.id || courses[0]?.id || '',
        email: enquiry.email || '',
        pickupAddress: '',
        notes: enquiry.notes || '',
      });
      setFormError(null);
    },
    [courses]
  );

  const handleConvert = async (e) => {
    e.preventDefault();
    setFormError(null);
    setSaving(true);
    try {
      const res = await enquiryApi.convert(converting.id, {
        courseId: convertForm.courseId,
        email: convertForm.email.trim(),
        pickupAddress: convertForm.pickupAddress.trim(),
        notes: convertForm.notes.trim(),
      });
      setConverting(null);
      setSelected(null);
      setConvertResult(res);
      await loadData();
    } catch (err) {
      setFormError(extractApiError(err, 'Conversion failed.'));
    } finally {
      setSaving(false);
    }
  };

  const columns = useMemo(
    () => [
      {
        id: 'fullName',
        label: 'Lead',
        accessor: 'fullName',
        width: 210,
        hideable: false,
        render: (enq) => (
          <div className="min-w-0">
            <p className="truncate font-medium text-navy-900">{enq.fullName}</p>
            <p className="truncate font-mono text-[11px] text-slate-400">{enq.enquiryCode}</p>
          </div>
        ),
      },
      {
        id: 'phone',
        label: 'Phone',
        accessor: 'phone',
        width: 140,
        mono: true,
      },
      {
        id: 'email',
        label: 'Email',
        accessor: 'email',
        width: 200,
        render: (enq, val) => val || '—',
      },
      {
        id: 'course',
        label: 'Course Interest',
        accessor: (enq) => enq.interestedCourse?.name || 'Undecided',
        width: 160,
      },
      {
        id: 'source',
        label: 'Source',
        accessor: 'source',
        width: 120,
        render: (enq, val) => formatEnum(val),
      },
      {
        id: 'status',
        label: 'Status',
        accessor: 'status',
        width: 150,
        filter: {
          type: 'select',
          options: [
            { value: 'NEW', label: 'New' },
            { value: 'CONTACTED', label: 'Contacted' },
            { value: 'FOLLOW_UP', label: 'Follow Up' },
            { value: 'CONVERTED', label: 'Converted' },
            { value: 'LOST', label: 'Lost' },
          ],
        },
        render: (enq) =>
          enq.status === 'CONVERTED' ? (
            <StatusBadge status="CONVERTED" />
          ) : (
            <select
              value={enq.status}
              onChange={(e) => handleStatusChange(enq.id, e.target.value)}
              className="rounded-md border border-slate-200 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700"
            >
              <option value="NEW">New</option>
              <option value="CONTACTED">Contacted</option>
              <option value="FOLLOW_UP">Follow Up</option>
              <option value="LOST">Lost</option>
            </select>
          ),
      },
      {
        id: 'createdAt',
        label: 'Created',
        accessor: 'createdAt',
        width: 120,
        defaultHidden: true,
        render: (enq, val) => formatDate(val),
      },
      {
        id: 'action',
        label: 'Action',
        sortable: false,
        searchable: false,
        align: 'right',
        width: 120,
        render: (enq) =>
          enq.status === 'CONVERTED' && enq.convertedLearner ? (
            <Link
              to={`/learners/${enq.convertedLearner.id}`}
              className="inline-flex items-center gap-1 text-xs font-medium text-brand-600 hover:text-brand-800"
            >
              <span>View Learner</span>
              <ArrowRight className="h-3 w-3" />
            </Link>
          ) : (
            <button
              type="button"
              onClick={() => openConvert(enq)}
              className="rounded-md border border-brand-200 bg-brand-50 px-2.5 py-1 text-[11px] font-medium text-brand-700 hover:bg-brand-100"
            >
              Convert
            </button>
          ),
      },
    ],
    [handleStatusChange, openConvert]
  );

  const counts = data.countsByStatus || {};

  return (
    <div className="space-y-4">
      <PageHeader
        title="Enquiry Management"
        subtitle="Track walk-ins, phone, and WhatsApp leads and convert them into enrollments."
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
            <span>New Enquiry</span>
          </button>
        }
      />

      {convertResult && (
        <div className="flex items-start justify-between gap-4 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-900">
          <div className="flex items-start gap-2">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
            <div>
              <p className="font-semibold">
                Converted {convertResult.enquiry.fullName} to learner{' '}
                <Link
                  to={`/learners/${convertResult.learner.id}`}
                  className="underline hover:text-emerald-700"
                >
                  {convertResult.learner.learnerCode}
                </Link>
              </p>
              <p className="mt-0.5">
                Enrollment: <span className="font-mono">{convertResult.enrollment.enrollmentCode}</span>{' '}
                ({convertResult.enrollment.course.name})
              </p>
              {convertResult.tempPassword && (
                <p className="mt-1 inline-block rounded border border-emerald-200 bg-white px-2 py-0.5 font-mono text-navy-900">
                  Temporary password (shown once): <strong>{convertResult.tempPassword}</strong>
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setConvertResult(null)}
            className="rounded p-1 text-emerald-700 hover:bg-emerald-100"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatusCard title="New" value={counts.NEW ?? 0} tone="primary" />
        <StatusCard title="Contacted" value={counts.CONTACTED ?? 0} tone="warning" />
        <StatusCard title="Follow Up" value={counts.FOLLOW_UP ?? 0} tone="neutral" />
        <StatusCard title="Converted" value={counts.CONVERTED ?? 0} tone="success" />
      </div>

      <DataTable
        tableId="enquiries"
        columns={columns}
        data={data.items}
        loading={loading}
        error={error}
        onRetry={loadData}
        selectable
        bulkActions={(rows, clear) => (
          <>
            <button
              type="button"
              onClick={() => handleBulkStatus(rows, 'CONTACTED', clear)}
              className="rounded-md border border-brand-200 bg-white px-2.5 py-1 text-xs font-medium text-brand-700 hover:bg-brand-100"
            >
              Mark Contacted
            </button>
            <button
              type="button"
              onClick={() => handleBulkStatus(rows, 'FOLLOW_UP', clear)}
              className="rounded-md border border-brand-200 bg-white px-2.5 py-1 text-xs font-medium text-brand-700 hover:bg-brand-100"
            >
              Mark Follow Up
            </button>
          </>
        )}
        onRowClick={(row) => setSelected(row)}
        searchPlaceholder="Search name, phone, email, or code..."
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
        emptyTitle="No enquiries found"
        emptyDescription="Click “New Enquiry” to add your first lead."
      />

      <DetailDrawer
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected?.fullName}
        subtitle={selected?.enquiryCode}
        status={selected?.status}
        footer={
          selected &&
          (selected.status === 'CONVERTED' && selected.convertedLearner ? (
            <Link
              to={`/learners/${selected.convertedLearner.id}`}
              className="inline-flex items-center gap-1.5 rounded-md bg-brand-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-brand-700"
            >
              <span>Open Learner Profile</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          ) : (
            <button
              type="button"
              onClick={() => openConvert(selected)}
              className="rounded-md bg-brand-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-brand-700"
            >
              Convert to Enrollment
            </button>
          ))
        }
      >
        {selected && (
          <>
            <DetailSection title="Contact & Lead Info">
              <dl className="grid grid-cols-2 gap-3">
                <DetailField label="Phone" value={selected.phone} mono />
                <DetailField label="Email" value={selected.email} />
                <DetailField label="Source" value={formatEnum(selected.source)} />
                <DetailField
                  label="Course Interest"
                  value={selected.interestedCourse?.name || 'Undecided'}
                />
                <DetailField
                  label="Home Pickup"
                  value={selected.prefersHomePickup ? 'Yes' : 'No'}
                />
                <DetailField
                  label="Woman Instructor"
                  value={selected.prefersWomanInstructor ? 'Yes' : 'No'}
                />
                <DetailField label="Notes" value={selected.notes} fullWidth />
              </dl>
            </DetailSection>
            {selected.status !== 'CONVERTED' && (
              <DetailSection title="Quick Status Update">
                <select
                  value={selected.status}
                  onChange={(e) => handleStatusChange(selected.id, e.target.value)}
                  className="w-full rounded-md border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-navy-900"
                >
                  <option value="NEW">New</option>
                  <option value="CONTACTED">Contacted</option>
                  <option value="FOLLOW_UP">Follow Up</option>
                  <option value="LOST">Lost</option>
                </select>
              </DetailSection>
            )}
            <DetailSection title="Activity History">
              <ActivityTimeline
                items={[
                  selected.followUpDate && {
                    label: 'Follow-up scheduled',
                    timestamp: selected.followUpDate,
                  },
                  {
                    label: `Status: ${formatEnum(selected.status)}`,
                    timestamp: selected.updatedAt || selected.createdAt,
                  },
                  {
                    label: 'Enquiry logged',
                    detail: `Source: ${formatEnum(selected.source)}`,
                    timestamp: selected.createdAt,
                  },
                ].filter(Boolean)}
              />
            </DetailSection>
          </>
        )}
      </DetailDrawer>

      {/* Create Enquiry Modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-900/40 p-4">
          <div className="w-full max-w-lg rounded-lg border border-slate-200 bg-white p-5 shadow-popover">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h4 className="text-sm font-semibold text-navy-900">New Learner Enquiry</h4>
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
            <form onSubmit={handleCreate} className="mt-4 space-y-3 text-xs">
              <input
                required
                placeholder="Full name"
                value={createForm.fullName}
                onChange={(e) => setCreateForm((f) => ({ ...f, fullName: e.target.value }))}
                className="w-full rounded-md border border-slate-200 px-3 py-2"
              />
              <div className="grid grid-cols-2 gap-3">
                <input
                  required
                  placeholder="Phone number"
                  value={createForm.phone}
                  onChange={(e) => setCreateForm((f) => ({ ...f, phone: e.target.value }))}
                  className="rounded-md border border-slate-200 px-3 py-2"
                />
                <input
                  type="email"
                  placeholder="Email (optional)"
                  value={createForm.email}
                  onChange={(e) => setCreateForm((f) => ({ ...f, email: e.target.value }))}
                  className="rounded-md border border-slate-200 px-3 py-2"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <select
                  value={createForm.source}
                  onChange={(e) => setCreateForm((f) => ({ ...f, source: e.target.value }))}
                  className="rounded-md border border-slate-200 bg-white px-3 py-2"
                >
                  <option value="WALK_IN">Walk-in</option>
                  <option value="PHONE">Phone</option>
                  <option value="WHATSAPP">WhatsApp</option>
                  <option value="WEBSITE">Website</option>
                  <option value="REFERRAL">Referral</option>
                  <option value="OTHER">Other</option>
                </select>
                <select
                  value={createForm.interestedCourseId}
                  onChange={(e) =>
                    setCreateForm((f) => ({ ...f, interestedCourseId: e.target.value }))
                  }
                  className="rounded-md border border-slate-200 bg-white px-3 py-2"
                >
                  <option value="">Interested course (optional)</option>
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({formatCurrency(c.feeInr)})
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <label className="flex items-center gap-2 text-slate-700">
                  <input
                    type="checkbox"
                    checked={createForm.prefersHomePickup}
                    onChange={(e) =>
                      setCreateForm((f) => ({ ...f, prefersHomePickup: e.target.checked }))
                    }
                  />
                  <span>Prefers home pickup</span>
                </label>
                <label className="flex items-center gap-2 text-slate-700">
                  <input
                    type="checkbox"
                    checked={createForm.prefersWomanInstructor}
                    onChange={(e) =>
                      setCreateForm((f) => ({ ...f, prefersWomanInstructor: e.target.checked }))
                    }
                  />
                  <span>Woman instructor</span>
                </label>
              </div>
              <textarea
                rows={2}
                placeholder="Notes or preferred timings..."
                value={createForm.notes}
                onChange={(e) => setCreateForm((f) => ({ ...f, notes: e.target.value }))}
                className="w-full rounded-md border border-slate-200 px-3 py-2"
              />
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
                  <span>Save Enquiry</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Convert Enquiry Modal */}
      {converting && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-900/40 p-4">
          <div className="w-full max-w-lg rounded-lg border border-slate-200 bg-white p-5 shadow-popover">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h4 className="text-sm font-semibold text-navy-900">
                Convert to Enrollment: {converting.fullName}
              </h4>
              <button
                type="button"
                onClick={() => setConverting(null)}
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
            <form onSubmit={handleConvert} className="mt-4 space-y-3 text-xs">
              <div>
                <label className="block font-medium text-slate-600">Learner Email</label>
                <input
                  required
                  type="email"
                  value={convertForm.email}
                  onChange={(e) => setConvertForm((f) => ({ ...f, email: e.target.value }))}
                  placeholder="learner@example.com"
                  className="mt-1 w-full rounded-md border border-slate-200 px-3 py-2"
                />
              </div>
              <div>
                <label className="block font-medium text-slate-600">Select Course</label>
                <select
                  required
                  value={convertForm.courseId}
                  onChange={(e) => setConvertForm((f) => ({ ...f, courseId: e.target.value }))}
                  className="mt-1 w-full rounded-md border border-slate-200 bg-white px-3 py-2"
                >
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} — {formatCurrency(c.feeInr)} ({c.totalLessons} lessons ×{' '}
                      {c.lessonDurationMinutes}m)
                    </option>
                  ))}
                </select>
              </div>
              <input
                placeholder="Pickup address (optional)"
                value={convertForm.pickupAddress}
                onChange={(e) => setConvertForm((f) => ({ ...f, pickupAddress: e.target.value }))}
                className="w-full rounded-md border border-slate-200 px-3 py-2"
              />
              <textarea
                rows={2}
                placeholder="Enrollment notes..."
                value={convertForm.notes}
                onChange={(e) => setConvertForm((f) => ({ ...f, notes: e.target.value }))}
                className="w-full rounded-md border border-slate-200 px-3 py-2"
              />
              <p className="text-[11px] text-slate-500">
                Creates a learner account with a temporary password (or links if email exists).
              </p>
              <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
                <button
                  type="button"
                  onClick={() => setConverting(null)}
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
                  <span>Convert &amp; Enroll</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
