import { useCallback, useEffect, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  Clock,
  Loader2,
  Pencil,
  Plus,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { courseApi, extractApiError } from '../services/api';

const EMPTY_COURSE_FORM = {
  code: '',
  name: '',
  description: '',
  vehicleCategory: 'FOUR_WHEELER',
  feeInr: '',
  isPerLesson: false,
  totalLessons: 20,
  lessonDurationMinutes: 45,
  includesHomePickup: false,
  includesTheory: true,
  simulatorSessions: 0,
  includesLicenceAssistance: false,
  includesRtoBooking: false,
  includesTestVehicle: false,
  isActive: true,
};

const formatInr = (amount) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);

export default function CoursesPage() {
  const { role } = useAuth();
  const isAdmin = role === 'ADMIN';

  const [courses, setCourses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingCourse, setEditingCourse] = useState(null);
  const [form, setForm] = useState(EMPTY_COURSE_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState(null);

  const loadCourses = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await courseApi.list(isAdmin ? { includeInactive: true } : undefined);
      setCourses(list);
    } catch (err) {
      setError(extractApiError(err, 'Unable to load courses.'));
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    loadCourses();
  }, [loadCourses]);

  const openCreateModal = () => {
    setEditingCourse(null);
    setForm(EMPTY_COURSE_FORM);
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (course) => {
    setEditingCourse(course);
    setForm({
      code: course.code,
      name: course.name,
      description: course.description || '',
      vehicleCategory: course.vehicleCategory,
      feeInr: course.feeInr,
      isPerLesson: course.isPerLesson,
      totalLessons: course.totalLessons,
      lessonDurationMinutes: course.lessonDurationMinutes,
      includesHomePickup: course.includesHomePickup,
      includesTheory: course.includesTheory,
      simulatorSessions: course.simulatorSessions,
      includesLicenceAssistance: course.includesLicenceAssistance,
      includesRtoBooking: course.includesRtoBooking,
      includesTestVehicle: course.includesTestVehicle,
      isActive: course.isActive,
    });
    setFormError(null);
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setFormError(null);
    setSaving(true);
    try {
      const payload = {
        ...form,
        feeInr: Number(form.feeInr),
        totalLessons: Number(form.totalLessons),
        lessonDurationMinutes: Number(form.lessonDurationMinutes),
        simulatorSessions: Number(form.simulatorSessions),
      };

      if (editingCourse) {
        delete payload.code;
        await courseApi.update(editingCourse.id, payload);
      } else {
        await courseApi.create(payload);
      }

      setModalOpen(false);
      await loadCourses();
    } catch (err) {
      setFormError(extractApiError(err, 'Unable to save course.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold text-navy-900">Course Catalog</h2>
          <p className="mt-1 text-sm text-slate-500">
            {isAdmin
              ? 'Manage pricing, lesson counts, simulator sessions, and course availability.'
              : 'Explore active driving school courses and included services.'}
          </p>
        </div>

        {isAdmin && (
          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-brand-700"
          >
            <Plus className="h-4 w-4" />
            <span>Add Course</span>
          </button>
        )}
      </div>

      {error && (
        <div className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-44 animate-pulse rounded-xl border border-slate-200 bg-slate-100" />
          ))}
        </div>
      ) : courses.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
          No courses available.
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {courses.map((course) => {
            const perks = [
              course.includesHomePickup && 'Home pickup',
              course.includesTheory && 'Theory classes',
              course.simulatorSessions > 0 && `${course.simulatorSessions} simulator sessions`,
              course.includesLicenceAssistance && 'Licence assistance',
              course.includesRtoBooking && 'RTO test booking',
              course.includesTestVehicle && 'School car for test',
            ].filter(Boolean);

            return (
              <div
                key={course.id}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                        {course.vehicleCategory === 'TWO_WHEELER'
                          ? 'Two-Wheeler'
                          : course.vehicleCategory === 'BOTH'
                            ? 'Both'
                            : 'Four-Wheeler'}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-medium ${
                          course.isActive
                            ? 'bg-brand-50 text-brand-700'
                            : 'bg-slate-200 text-slate-600'
                        }`}
                      >
                        {course.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <div className="text-right">
                        <p className="text-lg font-bold text-brand-700">{formatInr(course.feeInr)}</p>
                        {course.isPerLesson && (
                          <p className="text-[11px] text-slate-500">per lesson</p>
                        )}
                      </div>
                      {isAdmin && (
                        <button
                          type="button"
                          onClick={() => openEditModal(course)}
                          aria-label={`Edit ${course.name}`}
                          className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:bg-slate-50 hover:text-navy-900"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>

                  <h3 className="mt-2.5 text-base font-semibold text-navy-900">{course.name}</h3>
                  <p className="mt-0.5 font-mono text-[11px] text-slate-400">{course.code}</p>
                  <p className="mt-2 text-xs leading-relaxed text-slate-600">{course.description}</p>

                  <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
                    <span className="inline-flex items-center gap-1">
                      <BookOpen className="h-3.5 w-3.5 text-slate-400" />
                      {course.totalLessons} {course.totalLessons === 1 ? 'lesson' : 'lessons'}
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3.5 w-3.5 text-slate-400" />
                      {course.lessonDurationMinutes} min each
                    </span>
                    <span className="text-slate-400">
                      {course.enrollmentCount ?? 0} enrolled
                    </span>
                  </div>
                </div>

                {perks.length > 0 && (
                  <div className="mt-4 flex flex-wrap gap-1.5 border-t border-slate-100 pt-3">
                    {perks.map((perk) => (
                      <span
                        key={perk}
                        className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-2 py-0.5 text-[11px] font-medium text-brand-700"
                      >
                        <CheckCircle2 className="h-3 w-3" />
                        {perk}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy-900/40 p-4">
          <div className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h4 className="text-base font-semibold text-navy-900">
                {editingCourse ? `Edit Course: ${editingCourse.name}` : 'Create New Course'}
              </h4>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {formError && (
              <div className="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
                {formError}
              </div>
            )}

            <form onSubmit={handleSave} className="mt-4 space-y-3.5 text-sm">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-navy-800">Code</label>
                  <input
                    required
                    disabled={Boolean(editingCourse)}
                    value={form.code}
                    onChange={(e) => setForm((f) => ({ ...f, code: e.target.value.toUpperCase() }))}
                    placeholder="ADVANCED_CAR"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs disabled:bg-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-navy-800">Course Name</label>
                  <input
                    required
                    value={form.name}
                    onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                    placeholder="Highway Mastery"
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-navy-800">Description</label>
                <textarea
                  rows={2}
                  value={form.description}
                  onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
                />
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="col-span-2">
                  <label className="block text-xs font-medium text-navy-800">Category</label>
                  <select
                    value={form.vehicleCategory}
                    onChange={(e) => setForm((f) => ({ ...f, vehicleCategory: e.target.value }))}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2"
                  >
                    <option value="TWO_WHEELER">Two-Wheeler</option>
                    <option value="FOUR_WHEELER">Four-Wheeler</option>
                    <option value="BOTH">Both</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-navy-800">Fee (₹)</label>
                  <input
                    required
                    type="number"
                    min="1"
                    value={form.feeInr}
                    onChange={(e) => setForm((f) => ({ ...f, feeInr: e.target.value }))}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-navy-800">Sim Sessions</label>
                  <input
                    type="number"
                    min="0"
                    value={form.simulatorSessions}
                    onChange={(e) => setForm((f) => ({ ...f, simulatorSessions: e.target.value }))}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-navy-800">Total Lessons</label>
                  <input
                    required
                    type="number"
                    min="1"
                    value={form.totalLessons}
                    onChange={(e) => setForm((f) => ({ ...f, totalLessons: e.target.value }))}
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-navy-800">Duration (mins)</label>
                  <input
                    required
                    type="number"
                    min="15"
                    value={form.lessonDurationMinutes}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, lessonDurationMinutes: e.target.value }))
                    }
                    className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
                {[
                  ['isPerLesson', 'Billed per lesson'],
                  ['includesHomePickup', 'Home pickup'],
                  ['includesTheory', 'Theory classes'],
                  ['includesLicenceAssistance', 'Licence assistance'],
                  ['includesRtoBooking', 'RTO test booking'],
                  ['includesTestVehicle', 'School car for test'],
                  ['isActive', 'Active (visible to learners)'],
                ].map(([key, label]) => (
                  <label key={key} className="flex items-center gap-2 text-slate-700">
                    <input
                      type="checkbox"
                      checked={Boolean(form[key])}
                      onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.checked }))}
                      className="h-4 w-4 rounded border-slate-300 text-brand-600"
                    />
                    <span>{label}</span>
                  </label>
                ))}
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700 disabled:opacity-60"
                >
                  {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>{editingCourse ? 'Save Changes' : 'Create Course'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
