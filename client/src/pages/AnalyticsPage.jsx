import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Award,
  CalendarClock,
  Car,
  Download,
  GraduationCap,
  IdCard,
  IndianRupee,
  Loader2,
  TrendingUp,
  Users,
} from 'lucide-react';
import StatusCard from '../components/StatusCard';
import PageHeader from '../components/ui/PageHeader';
import DataTable from '../components/ui/DataTable';
import StatusBadge from '../components/ui/StatusBadge';
import DetailDrawer, { DetailField, DetailSection } from '../components/ui/DetailDrawer';
import { analyticsApi, extractApiError } from '../services/api';
import { formatCurrency, formatEnum } from '../utils/formatters';

function BarList({ items, valueKey, labelKey, format = (v) => v, color = 'bg-brand-600' }) {
  const max = Math.max(1, ...items.map((i) => Number(i[valueKey] || 0)));
  if (!items.length) return <p className="py-6 text-center text-xs text-slate-400">No data yet.</p>;
  return (
    <div className="space-y-3">
      {items.map((item, idx) => {
        const val = Number(item[valueKey] || 0);
        return (
          <div key={idx}>
            <div className="flex justify-between gap-2 text-xs">
              <span className="truncate font-medium text-slate-700">{item[labelKey]}</span>
              <span className="shrink-0 font-mono font-semibold tabular-nums text-navy-900">
                {format(val)}
              </span>
            </div>
            <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100">
              <div
                className={`h-full rounded-full ${color}`}
                style={{ width: `${Math.max(val > 0 ? 3 : 0, (val / max) * 100)}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}

function RankBadge({ rank }) {
  const style =
    rank === 1
      ? 'border-navy-900 bg-navy-900 text-white'
      : rank === 2
        ? 'border-brand-200 bg-brand-50 text-brand-700'
        : rank === 3
          ? 'border-slate-300 bg-slate-100 text-slate-700'
          : 'border-slate-200 bg-white text-slate-500';
  return (
    <span
      className={`inline-flex h-6 min-w-[28px] items-center justify-center rounded-md border px-1.5 font-mono text-[11px] font-semibold tabular-nums ${style}`}
    >
      #{rank}
    </span>
  );
}

function LicenceFunnelCard({ summary }) {
  const total = Math.max(1, summary.totalLearners);
  const stages = [
    { label: 'Total Registered Learners', count: summary.totalLearners, color: 'bg-slate-400' },
    { label: "With Learner's Licence (LL)", count: summary.withLearnerLicence, color: 'bg-brand-400' },
    { label: 'Verified Learner Licence', count: summary.verifiedLearnerLicence, color: 'bg-brand-500' },
    { label: 'Appeared for RTO Driving Test', count: summary.appearedForTest, color: 'bg-brand-600' },
    { label: 'Got Permanent Driving Licence', count: summary.gotPermanentLicence, color: 'bg-navy-900' },
  ];

  return (
    <section className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-surface">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-2 border-b border-slate-100 pb-3">
        <div>
          <h3 className="text-sm font-semibold text-navy-900">Learner Licence Conversion Funnel</h3>
          <p className="mt-0.5 text-[11px] text-slate-500">
            Distinct learners progressing from registration to passing the RTO driving test.
          </p>
        </div>
        <div className="text-right">
          <p className="text-lg font-semibold tabular-nums text-navy-900">
            {summary.gotPermanentLicence}{' '}
            <span className="text-xs font-normal text-slate-400">/ {summary.totalLearners}</span>
          </p>
          <p className="text-[11px] font-medium text-brand-600">
            {summary.licenceConversionPercent}% licensed overall
          </p>
        </div>
      </div>

      <div className="space-y-3">
        {stages.map((stage) => {
          const pct = summary.totalLearners > 0 ? Math.round((stage.count / total) * 100) : 0;
          return (
            <div key={stage.label}>
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="truncate font-medium text-slate-700">{stage.label}</span>
                <span className="shrink-0 font-mono tabular-nums text-navy-900">
                  <strong>{stage.count}</strong>{' '}
                  <span className="text-slate-400">({pct}%)</span>
                </span>
              </div>
              <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${stage.color}`}
                  style={{ width: `${stage.count > 0 ? Math.max(3, pct) : 0}%` }}
                />
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2.5 border-t border-slate-100 pt-3.5 sm:grid-cols-4">
        <div className="rounded-lg border border-slate-100 bg-slate-50 px-3 py-2">
          <p className="text-[10px] font-medium uppercase tracking-wider text-slate-500">1st Attempt</p>
          <p className="mt-0.5 text-sm font-semibold tabular-nums text-navy-900">
            {summary.passedFirstAttempt}
          </p>
        </div>
        <div className="rounded-lg border border-slate-100 bg-slate-50 px-3 py-2">
          <p className="text-[10px] font-medium uppercase tracking-wider text-slate-500">Via Retest</p>
          <p className="mt-0.5 text-sm font-semibold tabular-nums text-navy-900">
            {summary.passedAfterRetest}
          </p>
        </div>
        <div className="rounded-lg border border-slate-100 bg-slate-50 px-3 py-2">
          <p className="text-[10px] font-medium uppercase tracking-wider text-slate-500">Scheduled</p>
          <p className="mt-0.5 text-sm font-semibold tabular-nums text-brand-700">
            {summary.scheduledTests}
          </p>
        </div>
        <div className="rounded-lg border border-slate-100 bg-slate-50 px-3 py-2">
          <p className="text-[10px] font-medium uppercase tracking-wider text-slate-500">Pending Retest</p>
          <p className="mt-0.5 text-sm font-semibold tabular-nums text-amber-700">
            {summary.failedPendingRetest}
          </p>
        </div>
      </div>
    </section>
  );
}

function TopPerformerCard({ ranked }) {
  const top = ranked?.[0] || null;
  const hasScore = top && top.performanceScore > 0;

  return (
    <section className="flex flex-col rounded-xl border border-slate-200/90 bg-white p-5 shadow-surface">
      <div className="mb-3 flex items-center justify-between border-b border-slate-100 pb-3">
        <div className="flex items-center gap-2">
          <Award className="h-4 w-4 text-brand-600" />
          <h3 className="text-sm font-semibold text-navy-900">Top Ranked Instructor</h3>
        </div>
        {top && <RankBadge rank={top.rank} />}
      </div>

      {!top || !hasScore ? (
        <div className="flex flex-1 flex-col items-center justify-center py-6 text-center">
          <Award className="mb-1.5 h-5 w-5 text-slate-300" />
          <p className="text-xs font-medium text-slate-600">No completed activity yet</p>
          <p className="mt-0.5 text-[11px] text-slate-400">
            Rankings update as lessons, assessments, and RTO results are recorded.
          </p>
        </div>
      ) : (
        <div className="flex flex-1 flex-col justify-between gap-4">
          <div>
            <p className="text-base font-semibold text-navy-900">{top.instructorName}</p>
            <p className="mt-0.5 font-mono text-xs text-slate-400">
              {top.employeeCode} · {formatEnum(top.vehicleCategory)}
            </p>

            <div className="mt-4">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-slate-600">Composite Score</span>
                <span className="font-mono font-semibold tabular-nums text-navy-900">
                  {top.performanceScore} / 100
                </span>
              </div>
              <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-brand-600"
                  style={{ width: `${Math.min(100, top.performanceScore)}%` }}
                />
              </div>
            </div>
          </div>

          <dl className="grid grid-cols-3 gap-2 border-t border-slate-100 pt-3 text-center">
            <div>
              <dt className="text-[10px] font-medium uppercase tracking-wider text-slate-400">
                Lessons
              </dt>
              <dd className="mt-0.5 text-sm font-semibold tabular-nums text-navy-900">
                {top.completedLessons}
              </dd>
            </div>
            <div>
              <dt className="text-[10px] font-medium uppercase tracking-wider text-slate-400">
                Avg Skill
              </dt>
              <dd className="mt-0.5 text-sm font-semibold tabular-nums text-navy-900">
                {top.avgSkillScore !== null ? `${top.avgSkillScore}/5` : '—'}
              </dd>
            </div>
            <div>
              <dt className="text-[10px] font-medium uppercase tracking-wider text-slate-400">
                Licensed
              </dt>
              <dd className="mt-0.5 text-sm font-semibold tabular-nums text-navy-900">
                {top.learnersPassed}
              </dd>
            </div>
          </dl>
        </div>
      )}
    </section>
  );
}

export default function AnalyticsPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedInstructor, setSelectedInstructor] = useState(null);

  useEffect(() => {
    analyticsApi
      .dashboard()
      .then(setData)
      .catch((err) => setError(extractApiError(err, 'Failed to load analytics.')))
      .finally(() => setLoading(false));
  }, []);

  const perfCols = useMemo(
    () => [
      {
        id: 'rank',
        label: 'Rank',
        accessor: 'rank',
        width: 80,
        hideable: false,
        render: (r) => <RankBadge rank={r.rank} />,
      },
      {
        id: 'instructorName',
        label: 'Instructor',
        accessor: 'instructorName',
        width: 210,
        hideable: false,
        render: (r) => (
          <div className="min-w-0">
            <p className="truncate font-medium text-navy-900">{r.instructorName}</p>
            <p className="truncate font-mono text-[11px] text-slate-400">
              {r.employeeCode} · {formatEnum(r.vehicleCategory)}
            </p>
          </div>
        ),
      },
      {
        id: 'completedLessons',
        label: 'Completed',
        accessor: 'completedLessons',
        width: 110,
        align: 'right',
        numeric: true,
      },
      {
        id: 'uniqueLearners',
        label: 'Learners',
        accessor: 'uniqueLearners',
        width: 100,
        align: 'right',
        numeric: true,
      },
      {
        id: 'avgSkillScore',
        label: 'Avg Skill',
        accessor: 'avgSkillScore',
        width: 105,
        align: 'right',
        numeric: true,
        render: (r, v) => (v !== null ? `${v} / 5` : '—'),
      },
      {
        id: 'learnersPassed',
        label: 'Licensed',
        accessor: 'learnersPassed',
        width: 110,
        align: 'right',
        numeric: true,
        render: (r) =>
          r.learnersTested > 0 ? (
            <span className="font-medium text-navy-900">
              {r.learnersPassed} / {r.learnersTested}
            </span>
          ) : (
            <span className="text-slate-400">—</span>
          ),
      },
      {
        id: 'passRate',
        label: 'Pass %',
        accessor: 'passRate',
        width: 100,
        align: 'right',
        numeric: true,
        render: (r, v) =>
          v !== null ? (
            <StatusBadge
              status={v >= 75 ? 'PASSED' : v >= 50 ? 'PENDING' : 'FAILED'}
              label={`${v}%`}
              dot={false}
            />
          ) : (
            '—'
          ),
      },
      {
        id: 'performanceScore',
        label: 'Score',
        accessor: 'performanceScore',
        width: 160,
        align: 'right',
        numeric: true,
        render: (r, v) => (
          <div className="flex items-center justify-end gap-2">
            <div className="hidden h-1.5 w-16 overflow-hidden rounded-full bg-slate-100 sm:block">
              <div
                className="h-full rounded-full bg-brand-600"
                style={{ width: `${Math.min(100, v || 0)}%` }}
              />
            </div>
            <span className="font-mono text-xs font-semibold tabular-nums text-navy-900">
              {v}
            </span>
          </div>
        ),
      },
    ],
    []
  );

  if (loading) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center">
        <Loader2 className="h-5 w-5 animate-spin text-brand-600" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-700">
        <AlertCircle className="h-4 w-4 shrink-0" />
        <span>{error}</span>
      </div>
    );
  }

  const {
    kpis,
    licenceSummary,
    revenue,
    courseWiseRevenue,
    vehicleRunningCosts,
    instructorPerformance,
  } = data;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Admin Analytics & Reports"
        subtitle="Worker performance ranking, learner licence conversions, revenue, and fleet metrics."
        actions={['revenue', 'learners', 'fleet', 'enquiries'].map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => analyticsApi.downloadCsv(t)}
            className="inline-flex items-center gap-1 rounded-[10px] border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium capitalize text-navy-900 hover:bg-slate-50"
          >
            <Download className="h-3.5 w-3.5 text-brand-600" />
            <span>{t} CSV</span>
          </button>
        ))}
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatusCard
          title="Learners Licensed"
          value={licenceSummary?.gotPermanentLicence ?? 0}
          subtitle={`of ${licenceSummary?.totalLearners ?? kpis.totalLearners} registered learners`}
          trend={{ label: `${licenceSummary?.licenceConversionPercent ?? 0}%`, tone: 'positive' }}
          icon={IdCard}
          tone="primary"
        />
        <StatusCard
          title="Test Success Rate"
          value={`${licenceSummary?.testSuccessPercent ?? 0}%`}
          subtitle={`${kpis.firstAttemptPassPercent}% passed on 1st attempt`}
          icon={GraduationCap}
          tone="success"
        />
        <StatusCard
          title="Active Enrollments"
          value={kpis.activeEnrollments}
          subtitle={`${kpis.enquiryConversionRate}% enquiry conversion`}
          icon={TrendingUp}
          tone="navy"
        />
        <StatusCard
          title="Outstanding Fees"
          value={formatCurrency(kpis.outstandingPaymentsTotal)}
          subtitle={`${kpis.availableVehicles} vehicles · ${kpis.todaysLessons} lessons today`}
          icon={IndianRupee}
          tone="warning"
        />
      </div>

      {/* Licence Funnel + Top Performer */}
      {licenceSummary && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
          <div className="lg:col-span-2">
            <LicenceFunnelCard summary={licenceSummary} />
          </div>
          <TopPerformerCard ranked={instructorPerformance} />
        </div>
      )}

      {/* Ranked Worker / Instructor Performance Hierarchy */}
      <section className="space-y-2">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 className="text-sm font-semibold text-navy-900">
            Worker Performance Hierarchy (Instructors)
          </h3>
          <p className="text-[11px] text-slate-400">
            Score = 35% completed lessons · 35% avg skill score · 30% student RTO pass rate
            (re-weighted when signals are missing)
          </p>
        </div>
        <DataTable
          tableId="analytics-instructor-ranking"
          columns={perfCols}
          data={instructorPerformance}
          rowKey="employeeCode"
          onRowClick={(row) => setSelectedInstructor(row)}
          searchPlaceholder="Search instructor name or code..."
          defaultPageSize={10}
          maxHeight="max-h-[420px]"
        />
      </section>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <section className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-surface">
          <h3 className="mb-4 border-b border-slate-100 pb-2.5 text-sm font-semibold text-navy-900">
            Revenue Summary (Excl. Govt Fees)
          </h3>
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
            format={formatCurrency}
            color="bg-brand-600"
          />
        </section>

        <section className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-surface">
          <h3 className="mb-4 border-b border-slate-100 pb-2.5 text-sm font-semibold text-navy-900">
            Course-Wise Revenue
          </h3>
          <BarList
            items={courseWiseRevenue}
            labelKey="courseName"
            valueKey="revenue"
            format={formatCurrency}
            color="bg-navy-900"
          />
        </section>

        <section className="rounded-xl border border-slate-200/90 bg-white p-5 shadow-surface">
          <h3 className="mb-4 border-b border-slate-100 pb-2.5 text-sm font-semibold text-navy-900">
            Vehicle Running Costs ({formatCurrency(vehicleRunningCosts.total)})
          </h3>
          <BarList
            items={[
              { label: 'Fuel', value: vehicleRunningCosts.fuel },
              { label: 'Service & Maintenance', value: vehicleRunningCosts.service },
              { label: 'Traffic Fines', value: vehicleRunningCosts.fines },
            ]}
            labelKey="label"
            valueKey="value"
            format={formatCurrency}
            color="bg-slate-600"
          />
        </section>
      </div>

      {/* Instructor Ranking Detail Drawer */}
      <DetailDrawer
        open={Boolean(selectedInstructor)}
        onClose={() => setSelectedInstructor(null)}
        title={selectedInstructor?.instructorName}
        subtitle={
          selectedInstructor
            ? `Rank #${selectedInstructor.rank} · ${selectedInstructor.employeeCode}`
            : ''
        }
      >
        {selectedInstructor && (
          <DetailSection title="Performance Breakdown">
            <dl className="grid grid-cols-2 gap-3">
              <DetailField label="Hierarchy Rank" value={`#${selectedInstructor.rank}`} mono />
              <DetailField
                label="Composite Score"
                value={`${selectedInstructor.performanceScore} / 100`}
                mono
              />
              <DetailField
                label="Category"
                value={formatEnum(selectedInstructor.vehicleCategory)}
              />
              <DetailField
                label="Unique Learners"
                value={selectedInstructor.uniqueLearners}
              />
              <DetailField
                label="Completed Lessons"
                value={selectedInstructor.completedLessons}
              />
              <DetailField
                label="Assessments Logged"
                value={selectedInstructor.assessedCount}
              />
              <DetailField
                label="Avg Skill Score"
                value={
                  selectedInstructor.avgSkillScore !== null
                    ? `${selectedInstructor.avgSkillScore} / 5`
                    : '—'
                }
              />
              <DetailField
                label="Learners Licensed"
                value={
                  selectedInstructor.learnersTested > 0
                    ? `${selectedInstructor.learnersPassed} of ${selectedInstructor.learnersTested} (${selectedInstructor.passRate}%)`
                    : 'No RTO results yet'
                }
              />
            </dl>
          </DetailSection>
        )}
      </DetailDrawer>
    </div>
  );
}

