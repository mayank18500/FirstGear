import { formatEnum } from '../../utils/formatters';

const STATUS_MAP = {
  // Positive
  ACTIVE: 'bg-emerald-50 text-emerald-700 border-emerald-200 dot-emerald-500',
  AVAILABLE: 'bg-emerald-50 text-emerald-700 border-emerald-200 dot-emerald-500',
  COMPLETED: 'bg-emerald-50 text-emerald-700 border-emerald-200 dot-emerald-500',
  CONVERTED: 'bg-emerald-50 text-emerald-700 border-emerald-200 dot-emerald-500',
  VERIFIED: 'bg-emerald-50 text-emerald-700 border-emerald-200 dot-emerald-500',
  VALID: 'bg-emerald-50 text-emerald-700 border-emerald-200 dot-emerald-500',
  PASSED: 'bg-emerald-50 text-emerald-700 border-emerald-200 dot-emerald-500',
  PAID: 'bg-emerald-50 text-emerald-700 border-emerald-200 dot-emerald-500',
  RESOLVED: 'bg-emerald-50 text-emerald-700 border-emerald-200 dot-emerald-500',
  ELIGIBLE: 'bg-emerald-50 text-emerald-700 border-emerald-200 dot-emerald-500',

  // Info / primary navy-blue
  NEW: 'bg-brand-50 text-brand-700 border-brand-200 dot-brand-600',
  SCHEDULED: 'bg-brand-50 text-brand-700 border-brand-200 dot-brand-600',
  OPEN: 'bg-brand-50 text-brand-700 border-brand-200 dot-brand-600',
  ADMIN: 'bg-navy-900 text-white border-navy-900 dot-brand-300',
  STAFF: 'bg-brand-50 text-brand-700 border-brand-200 dot-brand-600',

  // Warning
  CONTACTED: 'bg-amber-50 text-amber-800 border-amber-200 dot-amber-500',
  FOLLOW_UP: 'bg-amber-50 text-amber-800 border-amber-200 dot-amber-500',
  RESCHEDULED: 'bg-amber-50 text-amber-800 border-amber-200 dot-amber-500',
  MAINTENANCE: 'bg-amber-50 text-amber-800 border-amber-200 dot-amber-500',
  PENDING: 'bg-amber-50 text-amber-800 border-amber-200 dot-amber-500',
  EXPIRING_SOON: 'bg-amber-50 text-amber-800 border-amber-200 dot-amber-500',
  ABSENT: 'bg-amber-50 text-amber-800 border-amber-200 dot-amber-500',
  UNPAID: 'bg-amber-50 text-amber-800 border-amber-200 dot-amber-500',
  MEDIUM: 'bg-amber-50 text-amber-800 border-amber-200 dot-amber-500',
  INSTRUCTOR: 'bg-amber-50 text-amber-800 border-amber-200 dot-amber-500',
  ON_HOLD: 'bg-amber-50 text-amber-800 border-amber-200 dot-amber-500',

  // Danger
  DROPPED: 'bg-rose-50 text-rose-700 border-rose-200 dot-rose-500',
  BREAKDOWN: 'bg-rose-50 text-rose-700 border-rose-200 dot-rose-500',
  REJECTED: 'bg-rose-50 text-rose-700 border-rose-200 dot-rose-500',
  EXPIRED: 'bg-rose-50 text-rose-700 border-rose-200 dot-rose-500',
  FAILED: 'bg-rose-50 text-rose-700 border-rose-200 dot-rose-500',
  NO_SHOW: 'bg-rose-50 text-rose-700 border-rose-200 dot-rose-500',
  HIGH: 'bg-rose-50 text-rose-700 border-rose-200 dot-rose-500',
  CRITICAL: 'bg-rose-100 text-rose-800 border-rose-300 dot-rose-600',

  // Neutral
  INACTIVE: 'bg-slate-100 text-slate-600 border-slate-200 dot-slate-400',
  CANCELLED: 'bg-slate-100 text-slate-600 border-slate-200 dot-slate-400',
  LOST: 'bg-slate-100 text-slate-600 border-slate-200 dot-slate-400',
  RETIRED: 'bg-slate-100 text-slate-600 border-slate-200 dot-slate-400',
  LOW: 'bg-slate-100 text-slate-600 border-slate-200 dot-slate-400',
  LEARNER: 'bg-slate-100 text-slate-700 border-slate-200 dot-slate-500',
};

const DOT_COLORS = {
  'dot-emerald-500': 'bg-emerald-500',
  'dot-brand-600': 'bg-brand-600',
  'dot-brand-300': 'bg-brand-300',
  'dot-amber-500': 'bg-amber-500',
  'dot-rose-500': 'bg-rose-500',
  'dot-rose-600': 'bg-rose-600',
  'dot-slate-400': 'bg-slate-400',
  'dot-slate-500': 'bg-slate-500',
};

export default function StatusBadge({ status, label = null, dot = true, className = '' }) {
  const key = String(status || '').toUpperCase();
  const raw = STATUS_MAP[key] || 'bg-slate-100 text-slate-700 border-slate-200 dot-slate-400';
  const parts = raw.split(' ');
  const dotToken = parts.find((p) => p.startsWith('dot-'));
  const badgeClasses = parts.filter((p) => !p.startsWith('dot-')).join(' ');
  const dotColor = DOT_COLORS[dotToken] || 'bg-slate-400';

  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border px-2 py-0.5 text-[11px] font-medium leading-4 ${badgeClasses} ${className}`}
    >
      {dot && <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${dotColor}`} />}
      <span>{label ?? formatEnum(status)}</span>
    </span>
  );
}

