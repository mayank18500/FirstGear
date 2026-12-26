import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Plus,
  Search,
  X,
} from 'lucide-react';
import StatusCard from '../components/StatusCard';
import { courseApi, enquiryApi, extractApiError } from '../services/api';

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

const statusBadge = {
  NEW: 'bg-sky-50 text-sky-700',
  CONTACTED: 'bg-amber-50 text-amber-700',
  FOLLOW_UP: 'bg-violet-50 text-violet-700',
  CONVERTED: 'bg-brand-50 text-brand-700',
  LOST: 'bg-slate-200 text-slate-600',
};

export default function EnquiriesPage() {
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
          limit: 10,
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
  }, [page, search, statusFilter]);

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
      await loadData();
    } catch (err) {
      setFormError(extractApiError(err, 'Unable to create enquiry.'));
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (id, nextStatus) => {
    try {
      await enquiryApi.update(id, { status: nextStatus });
      await loadData();
    } catch (err) {
      setError(extractApiError(err, 'Unable to update status.'));
    }
  };

  const openConvert = (enquiry) => {
    setConverting(enquiry);
    setConvertForm({
      courseId: enquiry.interestedCourse?.id || courses[0]?.id || '',
      email: enquiry.email || '',
      pickupAddress: '',
      notes: enquiry.notes || '',
    });
    setFormError(null);
  };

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
      setConvertResult(res);
      await loadData();
    } catch (err) {
      setFormError(extractApiError(err, 'Conversion failed.'));
    } finally {
      setSaving(false);
    }
  };

  const counts = data.countsByStatus || {};

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold text-navy-900">Enquiry Management</h2>
          <p className="mt-1 text-sm text-slate-500">
            Track walk-ins, phone, and WhatsApp leads and convert them directly into enrollments.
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
          <span>New Enquiry</span>
        </button>
      </div>

      {convertResult && (
        <div className="flex items-start justify-between gap-4 rounded-xl border border-brand-200 bg-brand-50 p-4 text-sm text-brand-900">
          <div className="flex items-start gap-2.5">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-brand-600" />
            <div>
              <p className="font-semibold">
                Converted {convertResult.enquiry.fullName} to learner{' '}
                <Link
                  to={`/learners/${convertResult.learner.id}`}
                  className="underline hover:text-brand-700"
                >
                  {convertResult.learner.learnerCode}
                </Link>
              </p>
              <p className="mt-0.5 text-xs">
                Enrollment: <span className="font-mono">{convertResult.enrollment.enrollmentCode}</span>{' '}
                ({convertResult.enrollment.course.name})
              </p>
              {convertResult.tempPassword && (
                <p className="mt-1 rounded bg-white px-2 py-1 font-mono text-xs text-navy-900">
                  Temporary password (shown once): <strong>{convertResult.tempPassword}</strong>
                </p>
              )}
            </div>
          </div>
          <button
            type="button"
            onClick={() => setConvertResult(null)}
            className="rounded p-1 text-brand-700 hover:bg-brand-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatusCard title="New" value={counts.NEW ?? 0} tone="neutral" />
        <StatusCard title="Contacted" value={counts.CONTACTED ?? 0} tone="warning" />
        <StatusCard title="Follow Up" value={counts.FOLLOW_UP ?? 0} tone="neutral" />
        <StatusCard title="Converted" value={counts.CONVERTED ?? 0} tone="success" />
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
              placeholder="Search name, phone, email, or code..."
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
            <option value="NEW">New</option>
            <option value="CONTACTED">Contacted</option>
            <option value="FOLLOW_UP">Follow Up</option>
            <option value="CONVERTED">Converted</option>
            <option value="LOST">Lost</option>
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
                <th className="px-5 py-3 font-medium">Lead</th>
                <th className="px-5 py-3 font-medium">Contact</th>
                <th className="px-5 py-3 font-medium">Course Interest</th>
                <th className="px-5 py-3 font-medium">Source</th>
                <th className="px-5 py-3 font-medium">Status</th>
                <th className="px-5 py-3 text-right font-medium">Action</th>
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
                    No enquiries found. Click “New Enquiry” to add your first lead.
                  </td>
                </tr>
              ) : (
                data.items.map((enq) => (
                  <tr key={enq.id} className="hover:bg-slate-50/70">
                    <td className="px-5 py-3">
                      <p className="font-medium text-navy-900">{enq.fullName}</p>
                      <p className="font-mono text-[11px] text-slate-400">{enq.enquiryCode}</p>
                    </td>
                    <td className="px-5 py-3 text-xs text-slate-600">
                      <p>{enq.phone}</p>
                      <p className="text-slate-400">{enq.email || '—'}</p>
                    </td>
                    <td className="px-5 py-3 text-xs text-slate-700">
                      {enq.interestedCourse?.name || 'Undecided'}
                    </td>
                    <td className="px-5 py-3 text-xs text-slate-600">
                      {enq.source.replace('_', ' ')}
                    </td>
                    <td className="px-5 py-3">
                      {enq.status === 'CONVERTED' ? (
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${statusBadge.CONVERTED}`}
                        >
                          CONVERTED
                        </span>
                      ) : (
                        <select
                          value={enq.status}
                          onChange={(e) => handleStatusChange(enq.id, e.target.value)}
                          className={`rounded-full border-0 px-2.5 py-1 text-xs font-medium ${
                            statusBadge[enq.status] || 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          <option value="NEW">NEW</option>
                          <option value="CONTACTED">CONTACTED</option>
                          <option value="FOLLOW_UP">FOLLOW UP</option>
                          <option value="LOST">LOST</option>
                        </select>
                      )}
                    </td>
                    <td className="px-5 py-3 text-right">
                      {enq.status === 'CONVERTED' && enq.convertedLearner ? (
                        <Link
                          to={`/learners/${enq.convertedLearner.id}`}
                          className="inline-flex items-center gap-1 text-xs font-medium text-brand-700 hover:text-brand-800"
                        >
                          <span>View Learner</span>
                          <ArrowRight className="h-3.5 w-3.5" />
                        </Link>
                      ) : (
                        <button
                          type="button"
                          onClick={() => openConvert(enq)}
                          className="rounded-lg border border-brand-200 bg-brand-50 px-2.5 py-1 text-xs font-medium text-brand-700 hover:bg-brand-100"
                        >
                          Convert
                        </button>
                      )}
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

      {/* Create Enquiry Modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-900/40 p-4">
          <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h4 className="text-base font-semibold text-navy-900">New Learner Enquiry</h4>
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
            <form onSubmit={handleCreate} className="mt-4 space-y-3 text-sm">
              <input
                required
                placeholder="Full name"
                value={createForm.fullName}
                onChange={(e) => setCreateForm((f) => ({ ...f, fullName: e.target.value }))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
              <div className="grid grid-cols-2 gap-3">
                <input
                  required
                  placeholder="Phone number"
                  value={createForm.phone}
                  onChange={(e) => setCreateForm((f) => ({ ...f, phone: e.target.value }))}
                  className="rounded-lg border border-slate-300 px-3 py-2"
                />
                <input
                  type="email"
                  placeholder="Email (optional)"
                  value={createForm.email}
                  onChange={(e) => setCreateForm((f) => ({ ...f, email: e.target.value }))}
                  className="rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <select
                  value={createForm.source}
                  onChange={(e) => setCreateForm((f) => ({ ...f, source: e.target.value }))}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2"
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
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2"
                >
                  <option value="">Interested course (optional)</option>
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} (₹{c.feeInr})
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <label className="flex items-center gap-2 text-xs text-slate-700">
                  <input
                    type="checkbox"
                    checked={createForm.prefersHomePickup}
                    onChange={(e) =>
                      setCreateForm((f) => ({ ...f, prefersHomePickup: e.target.checked }))
                    }
                  />
                  <span>Prefers home pickup</span>
                </label>
                <label className="flex items-center gap-2 text-xs text-slate-700">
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
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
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
          <div className="w-full max-w-lg rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h4 className="text-base font-semibold text-navy-900">
                Convert to Enrollment: {converting.fullName}
              </h4>
              <button
                type="button"
                onClick={() => setConverting(null)}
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
            <form onSubmit={handleConvert} className="mt-4 space-y-3 text-sm">
              <div>
                <label className="block text-xs font-medium text-navy-800">Learner Email</label>
                <input
                  required
                  type="email"
                  value={convertForm.email}
                  onChange={(e) => setConvertForm((f) => ({ ...f, email: e.target.value }))}
                  placeholder="learner@example.com"
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-navy-800">Select Course</label>
                <select
                  required
                  value={convertForm.courseId}
                  onChange={(e) => setConvertForm((f) => ({ ...f, courseId: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
                >
                  {courses.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} — ₹{c.feeInr} ({c.totalLessons} lessons × {c.lessonDurationMinutes}m)
                    </option>
                  ))}
                </select>
              </div>
              <input
                placeholder="Pickup address (optional)"
                value={convertForm.pickupAddress}
                onChange={(e) => setConvertForm((f) => ({ ...f, pickupAddress: e.target.value }))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
              <textarea
                rows={2}
                placeholder="Enrollment notes..."
                value={convertForm.notes}
                onChange={(e) => setConvertForm((f) => ({ ...f, notes: e.target.value }))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2"
              />
              <p className="text-xs text-slate-500">
                A new learner account with a secure temporary password will be created (or linked
                if the email already belongs to a learner).
              </p>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setConverting(null)}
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
