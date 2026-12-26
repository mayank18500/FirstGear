export default function StatusCard({ title, value, subtitle, icon: Icon, tone = 'neutral' }) {
  const toneStyles = {
    success: {
      badge: 'bg-brand-50 text-brand-700 border-brand-200',
      iconWrap: 'bg-brand-50 text-brand-600',
    },
    warning: {
      badge: 'bg-amber-50 text-amber-700 border-amber-200',
      iconWrap: 'bg-amber-50 text-amber-600',
    },
    danger: {
      badge: 'bg-red-50 text-red-700 border-red-200',
      iconWrap: 'bg-red-50 text-red-600',
    },
    neutral: {
      badge: 'bg-slate-100 text-slate-700 border-slate-200',
      iconWrap: 'bg-slate-100 text-slate-600',
    },
  };

  const styles = toneStyles[tone] || toneStyles.neutral;

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500">{title}</p>
          <p className="mt-2 truncate text-2xl font-semibold text-navy-900">{value}</p>
        </div>
        {Icon && (
          <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${styles.iconWrap}`}>
            <Icon className="h-5 w-5" />
          </div>
        )}
      </div>
      {subtitle && <p className="mt-3 text-sm text-slate-500">{subtitle}</p>}
    </div>
  );
}
