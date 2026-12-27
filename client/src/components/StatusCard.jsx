export default function StatusCard({
  title,
  value,
  subtitle,
  icon: Icon,
  tone = 'neutral',
  trend = null, // { label: string, tone?: 'positive' | 'negative' | 'neutral' }
}) {
  const toneStyles = {
    primary: 'bg-brand-50 text-brand-600 border-brand-100',
    navy: 'bg-navy-900/5 text-navy-900 border-navy-900/10',
    success: 'bg-emerald-50 text-emerald-700 border-emerald-100',
    warning: 'bg-amber-50 text-amber-700 border-amber-100',
    danger: 'bg-rose-50 text-rose-700 border-rose-100',
    neutral: 'bg-slate-100 text-slate-600 border-slate-200/80',
  };

  const trendStyles = {
    positive: 'bg-emerald-50 text-emerald-700 border-emerald-200/80',
    negative: 'bg-rose-50 text-rose-700 border-rose-200/80',
    neutral: 'bg-slate-100 text-slate-600 border-slate-200/80',
  };

  const iconClass = toneStyles[tone] || toneStyles.neutral;

  return (
    <div className="group rounded-xl border border-slate-200/90 bg-white px-4 py-3.5 shadow-surface transition-all duration-150 hover:border-slate-300 hover:shadow-elevated">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="truncate text-[11px] font-medium uppercase tracking-wider text-slate-500">
            {title}
          </p>
          <div className="mt-1.5 flex flex-wrap items-baseline gap-2">
            <p className="truncate text-[22px] font-semibold leading-tight tabular-nums tracking-tight text-navy-900">
              {value}
            </p>
            {trend?.label && (
              <span
                className={`inline-flex items-center rounded-md border px-1.5 py-0.5 text-[10px] font-semibold leading-none ${
                  trendStyles[trend.tone || 'neutral']
                }`}
              >
                {trend.label}
              </span>
            )}
          </div>
        </div>
        {Icon && (
          <div
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-[10px] border transition-colors ${iconClass}`}
          >
            <Icon className="h-4 w-4" />
          </div>
        )}
      </div>
      {subtitle && (
        <p className="mt-2 truncate text-xs text-slate-500" title={subtitle}>
          {subtitle}
        </p>
      )}
    </div>
  );
}
