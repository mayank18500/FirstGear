import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  Bell,
  CalendarClock,
  CheckCircle2,
  Loader2,
  Plus,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { enrollmentApi, extractApiError, lessonApi, progressApi } from '../services/api';

const statusBadge = {
  SCHEDULED: 'bg-sky-50 text-sky-700',
  RESCHEDULED: 'bg-amber-50 text-amber-700',
  COMPLETED: 'bg-brand-50 text-brand-700',
  CANCELLED: 'bg-slate-200 text-slate-600',
  NO_SHOW: 'bg-red-50 text-red-700',
};

const formatDateTime = (iso) => {
  const d = new Date(iso);
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
    timeZone: 'Asia/Kolkata',
  });
};

export default function SchedulePage() {
  const { role } = useAuth();
  const canBook = role === 'ADMIN' || role === 'STAFF' || role === 'LEARNER';
  const canComplete = role === 'ADMIN' || role === 'STAFF' || role === 'INSTRUCTOR';

  const [lessons, setLessons] = useState([]);
  const [reminders, setReminders] = useState([]);
  const [enrollments, setEnrollments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);
  const [dateFilter, setDateFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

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
        lessonApi.list({
          ...(dateFilter ? { date: dateFilter } : {}),
          ...(statusFilter ? { status: statusFilter } : {}),
          limit: 50,
        }),
        lessonApi.reminders(),
        canBook ? enrollmentApi.list({ status: 'ACTIVE', limit: 50 }) : Promise.resolve({ items: [] }),
      ]);
      setLessons(lessonRes.items);
      setReminders(remList);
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
  }, [dateFilter, statusFilter, canBook]);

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
    setSuccess(null);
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
      setSuccess('Lesson booked and reminders scheduled.');
      await loadData();
    } catch (err) {
      setFormError(extractApiError(err, 'Booking failed.'));
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = async (lesson) => {
    const hrsUntil = (new Date(lesson.scheduledStart).getTime() - Date.now()) / (1000 * 60 * 60);
    const msg =
      hrsUntil < 3
        ? `This lesson starts in less than 3 hours. Cancelling WILL still consume 1 lesson credit. Continue?`
        : `Cancel lesson ${lesson.lessonCode}? No credit will be consumed.`;
    if (!window.confirm(msg)) return;
    setError(null);
    setSuccess(null);
    try {
      const res = await lessonApi.cancel(lesson.id, 'Cancelled via schedule');
      setSuccess(res.message);
      await loadData();
    } catch (err) {
      setError(extractApiError(err, 'Unable to cancel lesson.'));
    }
  };

  const handleComplete = async (lessonId) => {
    setError(null);
    setSuccess(null);
    try {
      await lessonApi.complete(lessonId);
      setSuccess('Lesson marked completed and 1 credit counted.');
      await loadData();
    } catch (err) {
      setError(extractApiError(err, 'Unable to mark lesson complete.'));
    }
  };

  const handleSaveAssessment = async (e) => {
    e.preventDefault();
    if (!assessLesson) return;
    setFormError(null);
    setSaving(true);
    try {
      await progressApi.saveAssessment(assessLesson.id, assessForm);
      setAssessLesson(null);
      setSuccess('Skill assessment and feedback saved.');
      await loadData();
    } catch (err) {
      setFormError(extractApiError(err, 'Unable to save assessment.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold text-navy-900">Lesson Schedule</h2>
          <p className="mt-1 text-sm text-slate-500">
            Operating hours: 06:00 AM – 08:00 PM (IST) · Overlap-protected by PostgreSQL.
          </p>
        </div>

        {canBook && (
          <button
            type="button"
            onClick={() => {
              setFormError(null);
              setAvail(null);
              setShowBook(true);
            }}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-brand-700"
          >
            <Plus className="h-4 w-4" />
            <span>Book Lesson</span>
          </button>
        )}
      </div>

      {reminders.length > 0 && (
        <div className="rounded-xl border border-sky-200 bg-sky-50 p-4">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-sky-800">
            <Bell className="h-4 w-4" />
            <span>Upcoming Reminders ({reminders.length})</span>
          </div>
          <ul className="mt-2 space-y-1 text-xs text-sky-900">
            {reminders.slice(0, 3).map((r) => (
              <li key={r.id}>• {r.message}</li>
            ))}
          </ul>
        </div>
      )}

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm text-red-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      {success && (
        <div className="flex items-start gap-2 rounded-xl border border-brand-200 bg-brand-50 p-3.5 text-sm text-brand-800">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
          <span>{success}</span>
        </div>
      )}

      <section className="rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="flex flex-col gap-3 border-b border-slate-100 p-4 sm:flex-row">
          <input
            type="date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
          />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
          >
            <option value="">All statuses</option>
            <option value="SCHEDULED">Scheduled</option>
            <option value="RESCHEDULED">Rescheduled</option>
            <option value="COMPLETED">Completed</option>
            <option value="CANCELLED">Cancelled</option>
          </select>
          {(dateFilter || statusFilter) && (
            <button
              type="button"
              onClick={() => {
                setDateFilter('');
                setStatusFilter('');
              }}
              className="rounded-lg border border-slate-200 px-3 py-2 text-xs text-slate-600 hover:bg-slate-50"
            >
              Clear filters
            </button>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-5 py-3 font-medium">Lesson / Time</th>
                <th className="px-5 py-3 font-medium">Learner &amp; Course</th>
                <th className="px-5 py-3 font-medium">Instructor</th>
                <th className="px-5 py-3 font-medium">Vehicle</th>
                <th className="px-5 py-3 font-medium">Status</th>
                <th className="px-5 py-3 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center">
                    <Loader2 className="mx-auto h-5 w-5 animate-spin text-brand-600" />
                  </td>
                </tr>
              ) : lessons.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-slate-500">
                    <CalendarClock className="mx-auto mb-2 h-6 w-6 text-slate-300" />
                    No lessons scheduled yet.
                  </td>
                </tr>
              ) : (
                lessons.map((l) => {
                  const isUpcoming = l.status === 'SCHEDULED' || l.status === 'RESCHEDULED';
                  return (
                    <tr key={l.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3">
                        <p className="font-medium text-navy-900">{formatDateTime(l.scheduledStart)}</p>
                        <p className="font-mono text-[11px] text-slate-400">
                          {l.lessonCode} · {l.durationMinutes} min
                        </p>
                      </td>
                      <td className="px-5 py-3 text-xs">
                        <p className="font-medium text-navy-900">{l.learner?.fullName}</p>
                        <p className="text-slate-500">{l.enrollment?.course?.name}</p>
                      </td>
                      <td className="px-5 py-3 text-xs text-slate-700">{l.instructor?.fullName}</td>
                      <td className="px-5 py-3 text-xs text-slate-700">
                        <span className="font-mono">{l.vehicle?.vehicleCode}</span>
                        <span className="block text-[11px] text-slate-400">
                          {l.vehicle?.registrationNumber}
                        </span>
                      </td>
                      <td className="px-5 py-3">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${
                            statusBadge[l.status] || 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {l.status}
                        </span>
                        {l.creditConsumed && l.status === 'CANCELLED' && (
                          <span className="mt-1 block text-[10px] text-red-600">
                            Credit consumed (&lt;3h)
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-3 text-right">
                        <div className="flex justify-end gap-1.5">
                          {canComplete && l.status !== 'CANCELLED' && (
                            <button
                              type="button"
                              onClick={() => {
                                setFormError(null);
                                setAssessLesson(l);
                              }}
                              className="rounded-lg border border-navy-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-navy-800 hover:bg-slate-100"
                            >
                              Assess
                            </button>
                          )}
                          {isUpcoming && canComplete && (
                            <button
                              type="button"
                              onClick={() => handleComplete(l.id)}
                              className="rounded-lg border border-brand-200 bg-brand-50 px-2.5 py-1 text-xs font-medium text-brand-700 hover:bg-brand-100"
                            >
                              Complete
                            </button>
                          )}
                          {isUpcoming && canBook && (
                            <button
                              type="button"
                              onClick={() => handleCancel(l)}
                              className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-red-50 hover:text-red-600"
                            >
                              Cancel
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {assessLesson && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-900/40 p-4">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h4 className="text-base font-semibold text-navy-900">
                Assess {assessLesson.learner?.fullName} ({assessLesson.lessonCode})
              </h4>
              <button
                type="button"
                onClick={() => setAssessLesson(null)}
                className="rounded p-1 hover:bg-slate-100"
              >
                <X className="h-5 w-5 text-slate-400" />
              </button>
            </div>
            {formError && (
              <div className="mt-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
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
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                placeholder="Practice focus / homework (optional)"
                value={assessForm.homework}
                onChange={(e) => setAssessForm((f) => ({ ...f, homework: e.target.value }))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <label className="flex items-center gap-2 text-slate-700">
                <input
                  type="checkbox"
                  checked={assessForm.readyForTest}
                  onChange={(e) => setAssessForm((f) => ({ ...f, readyForTest: e.target.checked }))}
                />
                <span>Mark learner ready for RTO driving test</span>
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setAssessLesson(null)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-sm text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-60"
                >
                  {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>Save Assessment</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showBook && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-900/40 p-4">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h4 className="text-base font-semibold text-navy-900">Book Driving Lesson</h4>
              <button
                type="button"
                onClick={() => setShowBook(false)}
                className="rounded p-1 hover:bg-slate-100"
              >
                <X className="h-5 w-5 text-slate-400" />
              </button>
            </div>
            {formError && (
              <div className="mt-3 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                {formError}
              </div>
            )}
            <form onSubmit={handleBook} className="mt-4 space-y-3 text-sm">
              <div>
                <label className="block text-xs font-medium text-navy-800">Active Enrollment</label>
                <select
                  required
                  value={bookForm.enrollmentId}
                  onChange={(e) => {
                    setAvail(null);
                    setBookForm((f) => ({ ...f, enrollmentId: e.target.value }));
                  }}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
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
                  <label className="block text-xs font-medium text-navy-800">Date</label>
                  <input
                    required
                    type="date"
                    value={bookForm.date}
                    onChange={(e) => {
                      setAvail(null);
                      setBookForm((f) => ({ ...f, date: e.target.value }));
                    }}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-navy-800">Start Time (IST)</label>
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
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
                  />
                </div>
              </div>
              <div className="flex flex-wrap gap-4 text-xs text-slate-700">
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
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              )}

              <button
                type="button"
                onClick={checkAvailability}
                disabled={checkingAvail}
                className="w-full rounded-lg border border-navy-800 bg-slate-50 px-3 py-2 text-xs font-semibold text-navy-900 hover:bg-slate-100"
              >
                {checkingAvail ? 'Checking slot...' : 'Check Available Instructors & Vehicles'}
              </button>

              {avail && (
                <div className="grid grid-cols-2 gap-3 rounded-lg border border-brand-200 bg-brand-50/50 p-3 text-xs">
                  <div>
                    <label className="block font-medium text-navy-800">
                      Instructor ({avail.availableInstructors.length} free)
                    </label>
                    <select
                      value={bookForm.instructorId}
                      onChange={(e) => setBookForm((f) => ({ ...f, instructorId: e.target.value }))}
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5"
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
                      className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5"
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

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowBook(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-sm text-slate-600"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-60"
                >
                  {saving && <Loader2 className="h-4 w-4 animate-spin" />}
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
