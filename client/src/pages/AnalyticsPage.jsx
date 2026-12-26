import { useEffect, useState } from 'react';
import {
  AlertCircle,
  CalendarClock,
  Car,
  Download,
  GraduationCap,
  IndianRupee,
  Loader2,
  TrendingUp,
  Users,
} from 'lucide-react';
import StatusCard from '../components/StatusCard';
import { analyticsApi, extractApiError } from '../services/api';

const fmtInr = (n) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n || 0);

function BarList({ items, valueKey, labelKey, format = (v) => v, color = 'bg-brand-600' }) {
  const max = Math.max(1, ...items.map((i) => Number(i[valueKey] || 0)));
  if (!items.length) return <p className="py-6 text-center text-xs text-slate-400">No data yet.</p>;
  return (
    <div className="space-y-3">
      {items.map((item, idx) => {
        const val = Number(item[valueKey] || 0);
        return (
          <div key={idx}>
            <div className="flex justify-between text-xs">
              <span className="font-medium text-slate-700">{item[labelKey]}</span>
              <span className="font-mono font-semibold text-navy-900">{format(val)}</span>
            </div>
            <div className="mt-1 h-2.5 overflow-hidden rounded-full bg-slate-100">
              <div className={`h-full rounded-full ${color}`} style={{ width: `${(val / max) * 100}%` }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}

export default function AnalyticsPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    analyticsApi
      .dashboard()
      .then(setData)
      .catch((err) => setError(extractApiError(err, 'Failed to load analytics.')))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="flex min-h-[40vh] items-center justify-center"><Loader2 className="h-6 w-6 animate-spin text-brand-600" /></div>;
  if (error || !data) return <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"><AlertCircle className="mt-0.5 h-4 w-4" />{error}</div>;

  const { kpis, revenue, courseWiseRevenue, vehicleRunningCosts, instructorPerformance } = data;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold text-navy-900">Admin Analytics &amp; Reports</h2>
          <p className="mt-1 text-sm text-slate-500">Live business metrics aggregated from Neon PostgreSQL.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {['revenue', 'learners', 'fleet', 'enquiries'].map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => analyticsApi.downloadCsv(t)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium capitalize text-navy-900 hover:bg-slate-50"
            >
              <Download className="h-3.5 w-3.5 text-brand-600" /> {t} CSV
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatusCard title="Total Learners" value={kpis.totalLearners} icon={GraduationCap} tone="success" />
        <StatusCard title="Active Enrollments" value={kpis.activeEnrollments} icon={TrendingUp} tone="success" />
        <StatusCard title="Active Instructors" value={kpis.totalInstructors} icon={Users} />
        <StatusCard title="Available Vehicles" value={kpis.availableVehicles} icon={Car} />
        <StatusCard title="Today's Lessons" value={kpis.todaysLessons} icon={CalendarClock} />
        <StatusCard title="Outstanding Fees" value={fmtInr(kpis.outstandingPaymentsTotal)} icon={IndianRupee} tone="warning" />
        <StatusCard title="1st-Attempt Pass %" value={`${kpis.firstAttemptPassPercent}%`} tone="success" />
        <StatusCard title="Enquiry Conversion" value={`${kpis.enquiryConversionRate}%`} />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h3 className="mb-4 border-b border-slate-100 pb-3 text-base font-semibold text-navy-900">Revenue Summary (Excl. Govt Fees)</h3>
          <BarList
            items={[
              { label: 'Today', value: revenue.daily },
              { label: 'Last 7 Days', value: revenue.weekly },
              { label: 'Last 30 Days', value: revenue.monthly },
              { label: 'All-Time School Revenue', value: revenue.totalSchoolRevenue },
              { label: 'Govt Pass-Through (Separate)', value: revenue.totalGovtPassThrough },
            ]}
            labelKey="label"
            valueKey="value"
            format={fmtInr}
          />
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h3 className="mb-4 border-b border-slate-100 pb-3 text-base font-semibold text-navy-900">Course-Wise Revenue</h3>
          <BarList items={courseWiseRevenue} labelKey="courseName" valueKey="revenue" format={fmtInr} color="bg-navy-900" />
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h3 className="mb-4 border-b border-slate-100 pb-3 text-base font-semibold text-navy-900">Vehicle Running Costs ({fmtInr(vehicleRunningCosts.total)})</h3>
          <BarList
            items={[
              { label: 'Fuel', value: vehicleRunningCosts.fuel },
              { label: 'Service & Maintenance', value: vehicleRunningCosts.service },
              { label: 'Traffic Fines', value: vehicleRunningCosts.fines },
            ]}
            labelKey="label"
            valueKey="value"
            format={fmtInr}
            color="bg-amber-500"
          />
        </section>

        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <h3 className="mb-4 border-b border-slate-100 pb-3 text-base font-semibold text-navy-900">Instructor Performance</h3>
          <div className="divide-y divide-slate-100 text-sm">
            {instructorPerformance.map((i) => (
              <div key={i.employeeCode} className="flex items-center justify-between py-2.5">
                <div>
                  <p className="font-medium text-navy-900">{i.instructorName}</p>
                  <p className="text-xs text-slate-400">{i.employeeCode} · {i.completedLessons} completed</p>
                </div>
                <span className="font-mono text-xs font-semibold text-brand-700">
                  {i.avgSkillScore !== null ? `${i.avgSkillScore} / 5` : '—'}
                </span>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
