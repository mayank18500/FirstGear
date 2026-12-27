import { BookOpen, CheckCircle2, Clock } from 'lucide-react';

const formatInr = (amount) =>
  new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(amount);

export default function CoursesGrid({ courses = [], loading = false, error = null }) {
  if (loading) {
    return (
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {[1, 2, 3, 4].map((n) => (
          <div key={n} className="h-36 animate-pulse rounded-xl border border-slate-200 bg-slate-100" />
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
        {error}
      </div>
    );
  }

  if (!courses.length) {
    return (
      <div className="rounded-xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-500">
        No courses found yet. Run the database migration and seed script to populate the 4 courses.
      </div>
    );
  }

  return (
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
            className="flex flex-col justify-between rounded-xl border border-slate-200/90 bg-white p-4 shadow-surface transition-all duration-150 hover:border-slate-300 hover:shadow-elevated"
          >
            <div>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <span className="inline-flex items-center rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                    {course.vehicleCategory === 'TWO_WHEELER' ? 'Two-Wheeler' : 'Four-Wheeler'}
                  </span>
                  <h4 className="mt-2 text-base font-semibold text-navy-900">{course.name}</h4>
                </div>
                <div className="text-right">
                  <p className="text-lg font-bold text-brand-700">{formatInr(course.feeInr)}</p>
                  {course.isPerLesson && <p className="text-[11px] text-slate-500">per lesson</p>}
                </div>
              </div>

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
  );
}
