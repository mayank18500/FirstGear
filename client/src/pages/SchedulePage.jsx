import { useCallback, useEffect, useMemo, useState } from 'react';
import { Bell, Loader2, Plus, X } from 'lucide-react';
import PageHeader from '../components/ui/PageHeader';
import DataTable from '../components/ui/DataTable';
import StatusBadge from '../components/ui/StatusBadge';
import ConfirmDialog from '../components/ui/ConfirmDialog';
import { useToast } from '../components/ui/Toast';
import DetailDrawer, {
  ActivityTimeline,
  DetailField,
  DetailSection,
} from '../components/ui/DetailDrawer';
import { useAuth } from '../context/AuthContext';
import { enrollmentApi, extractApiError, lessonApi, progressApi } from '../services/api';
import { formatDateTime } from '../utils/formatters';

export default function SchedulePage() {
  const { role } = useAuth();
  const toast = useToast();
  const canBook = role === 'ADMIN' || role === 'STAFF' || role === 'LEARNER';
  const canComplete = role === 'ADMIN' || role === 'STAFF' || role === 'INSTRUCTOR';

  const [lessons, setLessons] = useState([]);
  const [reminders, setReminders] = useState([]);
  const [enrollments, setEnrollments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [cancelTarget, setCancelTarget] = useState(null);
  const [cancelling, setCancelling] = useState(false);

  const [selected, setSelected] = useState(null);
  const [showBook, setShowBook] = useState(false);
  const [bookForm, setBookForm] = useState({
    enrollmentId: '',
    date: '',
    time: '09:00',
    instructorId: '',
    vehicleId: '',
    homePickup: false,
    womanInstructorRequested: false,
    pickupAddress: '',
    notes: '',
  });
  const [avail, setAvail] = useState(null);
  const [checkingAvail, setCheckingAvail] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState(null);

  const [assessLesson, setAssessLesson] = useState(null);
  const [assessForm, setAssessForm] = useState({
    clutchControl: 3,
    steeringControl: 3,
    brakingSmoothness: 3,
    laneDiscipline: 3,
    parkingSkill: 3,
    trafficAwareness: 3,
    roadSignCompliance: 3,
    readyForTest: false,
    feedback: '',
    homework: '',
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [lessonRes, remList, enrRes] = await Promise.all([
        lessonApi.list({ limit: 100 }),
        lessonApi.reminders(),
        canBook ? enrollmentApi.list({ status: 'ACTIVE', limit: 50 }) : Promise.resolve({ items: [] }),
      ]);
      setLessons(lessonRes.items || []);
      setReminders(remList || []);
      setEnrollments(enrRes.items || []);
      setBookForm((f) => ({
        ...f,
        enrollmentId: f.enrollmentId || enrRes.items?.[0]?.id || '',
      }));
    } catch (err) {
      setError(extractApiError(err, 'Unable to load schedule.'));
    } finally {
      setLoading(false);
    }
  }, [canBook]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const checkAvailability = async () => {
    setFormError(null);
    if (!bookForm.enrollmentId || !bookForm.date || !bookForm.time) {
      setFormError('Select an enrollment, date, and start time first.');
      return;
    }
    setCheckingAvail(true);
    try {
      const isoStart = `${bookForm.date}T${bookForm.time}:00+05:30`;
      const result = await lessonApi.availability({
        enrollmentId: bookForm.enrollmentId,
        scheduledStart: isoStart,
        durationMinutes: 45,
        womanInstructorOnly: bookForm.womanInstructorRequested ? 'true' : 'false',
      });
      setAvail(result);
    } catch (err) {
      setAvail(null);
      setFormError(extractApiError(err, 'Unable to check slot availability.'));
    } finally {
      setCheckingAvail(false);
    }
  };

  const handleBook = async (e) => {
    e.preventDefault();
    setFormError(null);
    setSaving(true);
    try {
      const isoStart = `${bookForm.date}T${bookForm.time}:00+05:30`;
      await lessonApi.book({
        enrollmentId: bookForm.enrollmentId,
        scheduledStart: isoStart,
        ...(bookForm.instructorId ? { instructorId: bookForm.instructorId } : {}),
        ...(bookForm.vehicleId ? { vehicleId: bookForm.vehicleId } : {}),
        homePickup: bookForm.homePickup,
        womanInstructorRequested: bookForm.womanInstructorRequested,
        pickupAddress: bookForm.pickupAddress,
        notes: bookForm.notes,
      });
      setShowBook(false);
      setAvail(null);
      toast.success('Lesson booked and reminders scheduled.');
      await loadData();
    } catch (err) {
      setFormError(extractApiError(err, 'Booking failed.'));
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = useCallback((lesson) => {
    setCancelTarget(lesson);
  }, []);

  const confirmCancel = async () => {
    if (!cancelTarget) return;
    setCancelling(true);
    try {
      const res = await lessonApi.cancel(cancelTarget.id, 'Cancelled via schedule');
      toast.success(res.message || 'Lesson cancelled.');
      setCancelTarget(null);
      setSelected(null);
      await loadData();
    } catch (err) {
      toast.error(extractApiError(err, 'Unable to cancel lesson.'));
    } finally {
      setCancelling(false);
    }
  };

  const handleComplete = useCallback(
    async (lessonId) => {
      try {
        await lessonApi.complete(lessonId);
        toast.success('Lesson marked completed and 1 credit counted.');
        setSelected(null);
        await loadData();
      } catch (err) {
        toast.error(extractApiError(err, 'Unable to mark lesson complete.'));
      }
    },
    [loadData, toast]
  );

  const handleSaveAssessment = async (e) => {
    e.preventDefault();
    if (!assessLesson) return;
    setFormError(null);
    setSaving(true);
    try {
      await progressApi.saveAssessment(assessLesson.id, assessForm);
      setAssessLesson(null);
      toast.success('Skill assessment and feedback saved.');
      await loadData();
    } catch (err) {
      setFormError(extractApiError(err, 'Unable to save assessment.'));
    } finally {
      setSaving(false);
    }
  };

  const columns = useMemo(
    () => [
      {
        id: 'scheduledStart',
        label: 'Lesson / Time',
        accessor: 'scheduledStart',
        width: 210,
        hideable: false,
        filter: { type: 'date' },
        render: (l) => (
          <div className="min-w-0">
            <p className="truncate font-medium text-navy-900">{formatDateTime(l.scheduledStart)}</p>
            <p className="truncate font-mono text-[11px] text-slate-400">
              {l.lessonCode} · {l.durationMinutes} min
            </p>
          </div>
        ),
      },
      {
        id: 'learner',
        label: 'Learner',
        accessor: (l) => l.learner?.fullName || '',
        width: 170,
      },
      {
        id: 'course',
        label: 'Course',
        accessor: (l) => l.enrollment?.course?.name || '',
        width: 150,
      },
      {
        id: 'instructor',
        label: 'Instructor',
        accessor: (l) => l.instructor?.fullName || '',
        width: 160,
      },
      {
        id: 'vehicle',
        label: 'Vehicle',
        accessor: (l) => l.vehicle?.vehicleCode || '',
        width: 140,
        mono: true,
        render: (l) => (
          <div>
            <p className="font-mono text-xs text-navy-900">{l.vehicle?.vehicleCode}</p>
            <p className="font-mono text-[10px] text-slate-400">
              {l.vehicle?.registrationNumber}
            </p>
          </div>
        ),
      },
      {
        id: 'status',
        label: 'Status',
        accessor: 'status',
        width: 130,
        filter: {
          type: 'select',
          options: [
            { value: 'SCHEDULED', label: 'Scheduled' },
            { value: 'RESCHEDULED', label: 'Rescheduled' },
            { value: 'COMPLETED', label: 'Completed' },
            { value: 'CANCELLED', label: 'Cancelled' },
          ],
        },
        render: (l) => <StatusBadge status={l.status} />,
      },
      {
        id: 'actions',
        label: 'Actions',
        sortable: false,
        searchable: false,
        align: 'right',
        width: 210,
        render: (l) => {
          const isUpcoming = l.status === 'SCHEDULED' || l.status === 'RESCHEDULED';
          return (
            <div className="flex justify-end gap-1">
              {canComplete && l.status !== 'CANCELLED' && (
                <button
                  type="button"
                  onClick={() => {
                    setFormError(null);
                    setAssessLesson(l);
                  }}
                  className="rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-navy-900 hover:bg-slate-50"
                >
                  Assess
                </button>
              )}
              {isUpcoming && canComplete && (
                <button
                  type="button"
                  onClick={() => handleComplete(l.id)}
                  className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-1 text-[11px] font-medium text-emerald-700 hover:bg-emerald-100"
                >
                  Complete
                </button>
              )}
              {isUpcoming && canBook && (
                <button
                  type="button"
                  onClick={() => handleCancel(l)}
                  className="rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-600 hover:bg-rose-50 hover:text-rose-700"
                >
                  Cancel
                </button>
              )}
            </div>
          );
        },
      },
    ],
    [canBook, canComplete, handleCancel, handleComplete]
  );

  return (
    <div className="space-y-4">
      <PageHeader
        title="Lesson Schedule"
        subtitle="Operating hours: 06:00 AM – 08:00 PM (IST) · Overlap-protected by PostgreSQL."
        actions={
          canBook && (
            <button
              type="button"
              onClick={() => {
                setFormError(null);
                setAvail(null);
                setShowBook(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-md bg-brand-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-brand-700"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Book Lesson</span>
            </button>
          )
        }
      />

      {reminders.length > 0 && (
        <div className="rounded-lg border border-brand-200 bg-brand-50/70 px-4 py-2.5">
          <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-brand-700">
            <Bell className="h-3.5 w-3.5" />
            <span>Upcoming Reminders ({reminders.length})</span>
          </div>
          <ul className="mt-1 space-y-0.5 text-xs text-navy-800">
            {reminders.slice(0, 3).map((r) => (
              <li key={r.id}>• {r.message}</li>
            ))}
          </ul>
        </div>
      )}

      <DataTable
        tableId="schedule-lessons"
        columns={columns}
        data={lessons}
        loading={loading}
        error={error}
        onRetry={loadData}
        onRowClick={(row) => setSelected(row)}
        searchPlaceholder="Search lesson code, learner, instructor, or vehicle..."
        emptyTitle="No lessons scheduled"
        emptyDescription="Booked driving lessons will appear here."
      />

      <DetailDrawer
        open={Boolean(selected)}
        onClose={() => setSelected(null)}
        title={selected?.learner?.fullName || 'Lesson Details'}
        subtitle={selected?.lessonCode}
        status={selected?.status}
        footer={
          selected && (
            <>
              {canComplete && selected.status !== 'CANCELLED' && (
                <button
                  type="button"
                  onClick={() => {
                    setFormError(null);
                    setAssessLesson(selected);
                  }}
                  className="rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-navy-900 hover:bg-slate-50"
                >
                  Assess Skills
                </button>
              )}
              {(selected.status === 'SCHEDULED' || selected.status === 'RESCHEDULED') &&
                canComplete && (
                  <button
                    type="button"
                    onClick={() => handleComplete(selected.id)}
                    className="rounded-md bg-brand-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-brand-700"
                  >
                    Mark Complete
                  </button>
                )}
            </>
          )
        }
      >
        {selected && (
          <>
            <DetailSection title="Lesson Info">
              <dl className="grid grid-cols-2 gap-3">
                <DetailField label="Scheduled" value={formatDateTime(selected.scheduledStart)} fullWidth />
                <DetailField label="Duration" value={`${selected.durationMinutes} min`} />
                <DetailField label="Course" value={selected.enrollment?.course?.name} />
                <DetailField label="Instructor" value={selected.instructor?.fullName} />
                <DetailField
                  label="Vehicle"
                  value={`${selected.vehicle?.vehicleCode} (${selected.vehicle?.registrationNumber})`}
                  mono
                />
                <DetailField label="Home Pickup" value={selected.homePickup ? 'Yes' : 'No'} />
                <DetailField
                  label="Credit Consumed"
                  value={selected.creditConsumed ? 'Yes' : 'No'}
                />
                <DetailField label="Pickup Address" value={selected.pickupAddress} fullWidth />
                <DetailField label="Notes" value={selected.notes} fullWidth />
              </dl>
            </DetailSection>
            <DetailSection title="Activity History">
              <ActivityTimeline
                items={[
                  selected.completedAt && {
                    label: 'Lesson completed',
                    timestamp: selected.completedAt,
                  },
                  selected.cancelledAt && {
                    label: 'Lesson cancelled',
                    detail: selected.cancelReason || undefined,
                    timestamp: selected.cancelledAt,
                  },
                  {
                    label: 'Lesson booked',
                    detail: `${selected.lessonCode} scheduled`,
                    timestamp: selected.createdAt,
                  },
                ].filter(Boolean)}
              />
            </DetailSection>
          </>
        )}
      </DetailDrawer>

      <ConfirmDialog
        open={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        onConfirm={confirmCancel}
        loading={cancelling}
        title={`Cancel lesson ${cancelTarget?.lessonCode || ''}?`}
        confirmLabel="Cancel Lesson"
        tone="danger"
        description={
          cancelTarget &&
          (new Date(cancelTarget.scheduledStart).getTime() - Date.now()) / (1000 * 60 * 60) < 3
            ? 'This lesson starts in less than 3 hours. Cancelling WILL still consume 1 lesson credit.'
            : 'This will remove the booking from the schedule. No lesson credit will be consumed.'
        }
      />

      {assessLesson && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-900/40 p-4">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-lg border border-slate-200 bg-white p-5 shadow-popover">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h4 className="text-sm font-semibold text-navy-900">
                Assess {assessLesson.learner?.fullName} ({assessLesson.lessonCode})
              </h4>
              <button
                type="button"
                onClick={() => setAssessLesson(null)}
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
            <form onSubmit={handleSaveAssessment} className="mt-4 space-y-3 text-xs">
              <div className="grid grid-cols-2 gap-3">
                {[
                  ['clutchControl', 'Clutch & Gear'],
                  ['steeringControl', 'Steering'],
                  ['brakingSmoothness', 'Braking'],
                  ['laneDiscipline', 'Lane Discipline'],
                  ['parkingSkill', 'Parking'],
                  ['trafficAwareness', 'Traffic Awareness'],
                  ['roadSignCompliance', 'Road Signs'],
                ].map(([k, label]) => (
                  <label key={k} className="block">
                    <span className="font-medium text-navy-800">
                      {label}: {assessForm[k]}/5
                    </span>
                    <input
                      type="range"
                      min="1"
                      max="5"
                      value={assessForm[k]}
                      onChange={(e) =>
                        setAssessForm((f) => ({ ...f, [k]: Number(e.target.value) }))
                      }
                      className="mt-1 w-full accent-brand-600"
                    />
                  </label>
                ))}
              </div>
              <textarea
                rows={2}
                placeholder="Instructor feedback..."
                value={assessForm.feedback}
                onChange={(e) => setAssessForm((f) => ({ ...f, feedback: e.target.value }))}
                className="w-full rounded-md border border-slate-200 px-3 py-2"
              />
              <input
                placeholder="Practice focus / homework (optional)"
                value={assessForm.homework}
                onChange={(e) => setAssessForm((f) => ({ ...f, homework: e.target.value }))}
                className="w-full rounded-md border border-slate-200 px-3 py-2"
              />
              <label className="flex items-center gap-2 text-slate-700">
                <input
                  type="checkbox"
                  checked={assessForm.readyForTest}
                  onChange={(e) => setAssessForm((f) => ({ ...f, readyForTest: e.target.checked }))}
                />
                <span>Mark learner ready for RTO driving test</span>
              </label>
              <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
                <button
                  type="button"
                  onClick={() => setAssessLesson(null)}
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
                  <span>Save Assessment</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showBook && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-900/40 p-4">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-lg border border-slate-200 bg-white p-5 shadow-popover">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h4 className="text-sm font-semibold text-navy-900">Book Driving Lesson</h4>
              <button
                type="button"
                onClick={() => setShowBook(false)}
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
            <form onSubmit={handleBook} className="mt-4 space-y-3 text-xs">
              <div>
                <label className="block font-medium text-slate-600">Active Enrollment</label>
                <select
                  required
                  value={bookForm.enrollmentId}
                  onChange={(e) => {
                    setAvail(null);
                    setBookForm((f) => ({ ...f, enrollmentId: e.target.value }));
                  }}
                  className="mt-1 w-full rounded-md border border-slate-200 bg-white px-3 py-2"
                >
                  <option value="">Select enrollment...</option>
                  {enrollments.map((enr) => (
                    <option key={enr.id} value={enr.id}>
                      {enr.learner?.fullName} — {enr.course?.name} ({enr.lessonsUsed}/
                      {enr.lessonsTotal})
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-600">Date</label>
                  <input
                    required
                    type="date"
                    value={bookForm.date}
                    onChange={(e) => {
                      setAvail(null);
                      setBookForm((f) => ({ ...f, date: e.target.value }));
                    }}
                    className="mt-1 w-full rounded-md border border-slate-200 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-600">Start Time (IST)</label>
                  <input
                    required
                    type="time"
                    min="06:00"
                    max="19:30"
                    value={bookForm.time}
                    onChange={(e) => {
                      setAvail(null);
                      setBookForm((f) => ({ ...f, time: e.target.value }));
                    }}
                    className="mt-1 w-full rounded-md border border-slate-200 px-3 py-2"
                  />
                </div>
              </div>
              <div className="flex flex-wrap gap-4 text-slate-700">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={bookForm.womanInstructorRequested}
                    onChange={(e) => {
                      setAvail(null);
                      setBookForm((f) => ({ ...f, womanInstructorRequested: e.target.checked }));
                    }}
                  />
                  <span>Woman instructor</span>
                </label>
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={bookForm.homePickup}
                    onChange={(e) => setBookForm((f) => ({ ...f, homePickup: e.target.checked }))}
                  />
                  <span>Home pickup</span>
                </label>
              </div>
              {bookForm.homePickup && (
                <input
                  placeholder="Pickup address"
                  value={bookForm.pickupAddress}
                  onChange={(e) => setBookForm((f) => ({ ...f, pickupAddress: e.target.value }))}
                  className="w-full rounded-md border border-slate-200 px-3 py-2"
                />
              )}

              <button
                type="button"
                onClick={checkAvailability}
                disabled={checkingAvail}
                className="w-full rounded-md border border-slate-300 bg-slate-50 px-3 py-2 font-medium text-navy-900 hover:bg-slate-100"
              >
                {checkingAvail ? 'Checking slot...' : 'Check Available Instructors & Vehicles'}
              </button>

              {avail && (
                <div className="grid grid-cols-2 gap-3 rounded-md border border-brand-200 bg-brand-50/50 p-3">
                  <div>
                    <label className="block font-medium text-navy-800">
                      Instructor ({avail.availableInstructors.length} free)
                    </label>
                    <select
                      value={bookForm.instructorId}
                      onChange={(e) => setBookForm((f) => ({ ...f, instructorId: e.target.value }))}
                      className="mt-1 w-full rounded-md border border-slate-200 bg-white px-2 py-1.5"
                    >
                      <option value="">Auto-assign</option>
                      {avail.availableInstructors.map((i) => (
                        <option key={i.id} value={i.id}>
                          {i.fullName} ({i.shiftStart}–{i.shiftEnd})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block font-medium text-navy-800">
                      Vehicle ({avail.availableVehicles.length} free)
                    </label>
                    <select
                      value={bookForm.vehicleId}
                      onChange={(e) => setBookForm((f) => ({ ...f, vehicleId: e.target.value }))}
                      className="mt-1 w-full rounded-md border border-slate-200 bg-white px-2 py-1.5"
                    >
                      <option value="">Auto-assign</option>
                      {avail.availableVehicles.map((v) => (
                        <option key={v.id} value={v.id}>
                          {v.vehicleCode} — {v.make} {v.model}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
                <button
                  type="button"
                  onClick={() => setShowBook(false)}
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
                  <span>Confirm Booking</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
