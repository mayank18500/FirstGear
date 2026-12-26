import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Database,
  Layers,
  RefreshCw,
  Server,
} from 'lucide-react';
import StatusCard from '../components/StatusCard';
import { useHealthCheck } from '../hooks/useHealthCheck';
import { formatTimestamp, formatUptime } from '../utils/formatters';

const phaseChecklist = [
  { phase: 'Phase 1', title: 'Project Setup & Architecture', status: 'Done' },
  { phase: 'Phase 2', title: 'Database Schema, Auth & RBAC', status: 'Done' },
  { phase: 'Phase 3', title: 'Learner, Enquiry & Course Management', status: 'Done' },
  { phase: 'Phase 4', title: 'Instructor, Vehicle & Lesson Scheduling', status: 'Done' },
  { phase: 'Phase 5', title: 'Learning Progress & Theory Tests', status: 'Upcoming' },
  { phase: 'Phase 6', title: 'Licence & RTO Management', status: 'Upcoming' },
  { phase: 'Phase 7', title: 'Finance & Fleet Management', status: 'Upcoming' },
  { phase: 'Phase 8', title: 'Admin Dashboard & Analytics', status: 'Upcoming' },
];

export default function SystemStatusPage() {
  const { health, httpStatus, timestamp, loading, error, refresh } = useHealthCheck();

  const apiConnected = Boolean(health);
  const dbConnected = health?.database?.status === 'connected';
  const dbError = health?.database?.error || null;

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="flex flex-col gap-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold text-navy-900">Phase 1 System Verification</h2>
          <p className="mt-1 text-sm text-slate-600">
            Live connectivity check between the React (Vite) frontend, Express API, and Neon
            Serverless PostgreSQL via Prisma.
          </p>
        </div>

        <button
          type="button"
          onClick={refresh}
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          <span>{loading ? 'Checking...' : 'Re-check Status'}</span>
        </button>
      </div>

      {/* Error / Warning Alert */}
      {!loading && error && (
        <div className="flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
          <div>
            <p className="font-semibold">Attention Required</p>
            <p className="mt-0.5 text-amber-800">{error}</p>
            {dbError && <p className="mt-1 text-xs text-amber-800">Database detail: {dbError}</p>}
          </div>
        </div>
      )}

      {/* Healthy Alert */}
      {!loading && apiConnected && dbConnected && (
        <div className="flex items-start gap-3 rounded-xl border border-brand-200 bg-brand-50 p-4 text-sm text-brand-800">
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-brand-600" />
          <div>
            <p className="font-semibold">All Phase 1 services are connected</p>
            <p className="mt-0.5">
              Frontend requests are proxied cleanly to Express, and Prisma executed{' '}
              <code className="rounded bg-brand-100 px-1.5 py-0.5 text-xs font-mono">SELECT 1</code>{' '}
              against Neon PostgreSQL successfully.
            </p>
          </div>
        </div>
      )}

      {/* Status Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatusCard
          title="Express API"
          value={loading ? 'Checking...' : apiConnected ? 'Online' : 'Offline'}
          subtitle={httpStatus ? `HTTP ${httpStatus} via /api/health` : 'Awaiting API response'}
          icon={Server}
          tone={loading ? 'neutral' : apiConnected ? 'success' : 'danger'}
        />
        <StatusCard
          title="Neon PostgreSQL"
          value={loading ? 'Checking...' : dbConnected ? 'Connected' : 'Disconnected'}
          subtitle={
            dbConnected
              ? `Query latency: ${health.database.latencyMs} ms`
              : dbError || 'Verify Neon URLs in server/.env'
          }
          icon={Database}
          tone={loading ? 'neutral' : dbConnected ? 'success' : 'warning'}
        />
        <StatusCard
          title="API Uptime"
          value={loading ? '...' : formatUptime(health?.uptimeSeconds)}
          subtitle={health?.environment ? `Environment: ${health.environment}` : 'Environment unknown'}
          icon={Clock}
          tone="neutral"
        />
        <StatusCard
          title="API Version"
          value={loading ? '...' : health?.version ? `v${health.version}` : '—'}
          subtitle={health?.service || 'firstgear-api'}
          icon={Layers}
          tone="neutral"
        />
      </div>

      {/* Details & Roadmap */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-5">
        {/* Raw Endpoint Inspection */}
        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-3">
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <h3 className="text-base font-semibold text-navy-900">Health Check Details</h3>
            <span className="text-xs text-slate-500">
              Last checked: {timestamp ? formatTimestamp(timestamp) : '—'}
            </span>
          </div>

          <dl className="mt-4 divide-y divide-slate-100 text-sm">
            <div className="flex items-center justify-between py-2.5">
              <dt className="text-slate-500">Endpoint</dt>
              <dd className="font-mono text-xs text-navy-900">GET /api/health</dd>
            </div>
            <div className="flex items-center justify-between py-2.5">
              <dt className="text-slate-500">Service Name</dt>
              <dd className="font-medium text-navy-900">{health?.service || '—'}</dd>
            </div>
            <div className="flex items-center justify-between py-2.5">
              <dt className="text-slate-500">Active Phase</dt>
              <dd className="font-medium text-navy-900">{health?.phase || 'Phase 1'}</dd>
            </div>
            <div className="flex items-center justify-between py-2.5">
              <dt className="text-slate-500">Overall Status</dt>
              <dd>
                <span
                  className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
                    dbConnected && apiConnected
                      ? 'bg-brand-50 text-brand-700'
                      : apiConnected
                        ? 'bg-amber-50 text-amber-700'
                        : 'bg-red-50 text-red-700'
                  }`}
                >
                  {loading ? 'checking' : health?.status || 'unreachable'}
                </span>
              </dd>
            </div>
            <div className="flex items-center justify-between py-2.5">
              <dt className="text-slate-500">Database Latency</dt>
              <dd className="font-medium text-navy-900">
                {typeof health?.database?.latencyMs === 'number'
                  ? `${health.database.latencyMs} ms`
                  : '—'}
              </dd>
            </div>
            <div className="flex items-center justify-between py-2.5">
              <dt className="text-slate-500">Pooled Runtime URL</dt>
              <dd className="font-medium text-navy-900">
                {loading
                  ? '—'
                  : health?.database?.pooledRuntimeConfigured
                    ? 'Configured'
                    : 'Not configured'}
              </dd>
            </div>
            <div className="flex items-center justify-between py-2.5">
              <dt className="text-slate-500">Direct Migration URL</dt>
              <dd className="font-medium text-navy-900">
                {loading
                  ? '—'
                  : health?.database?.directMigrationConfigured
                    ? 'Configured'
                    : 'Not configured'}
              </dd>
            </div>
            <div className="flex items-center justify-between py-2.5">
              <dt className="text-slate-500">SSL Mode Required</dt>
              <dd className="font-medium text-navy-900">
                {loading
                  ? '—'
                  : health?.database?.sslRequired
                    ? 'Yes'
                    : 'No / Missing'}
              </dd>
            </div>
          </dl>
        </section>

        {/* Roadmap Table */}
        <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-2">
          <h3 className="border-b border-slate-100 pb-4 text-base font-semibold text-navy-900">
            Development Roadmap
          </h3>
          <ul className="mt-3 space-y-2.5">
            {phaseChecklist.map((item) => (
              <li
                key={item.phase}
                className="flex items-center justify-between gap-2 rounded-lg border border-slate-100 bg-slate-50/70 px-3 py-2 text-xs"
              >
                <div className="min-w-0">
                  <span className="font-semibold text-navy-900">{item.phase}</span>
                  <span className="mx-1.5 text-slate-300">·</span>
                  <span className="text-slate-600">{item.title}</span>
                </div>
                <span
                  className={`shrink-0 rounded-full px-2 py-0.5 font-medium ${
                    item.status === 'Done'
                      ? 'bg-brand-50 text-brand-700'
                      : item.status === 'In Progress'
                        ? 'bg-sky-50 text-sky-700'
                        : 'bg-slate-200/70 text-slate-600'
                  }`}
                >
                  {item.status}
                </span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
