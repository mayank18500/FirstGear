import { useEffect } from 'react';
import { Clock, X } from 'lucide-react';
import StatusBadge from './StatusBadge';
import { formatDateTime } from '../../utils/formatters';

export function DetailSection({ title, children, action = null }) {
  return (
    <section className="border-b border-slate-100 px-5 py-4 last:border-b-0">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h4 className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
          {title}
        </h4>
        {action}
      </div>
      {children}
    </section>
  );
}

export function DetailField({ label, value, mono = false, fullWidth = false }) {
  return (
    <div className={fullWidth ? 'col-span-2' : ''}>
      <dt className="text-[11px] font-medium text-slate-500">{label}</dt>
      <dd
        className={`mt-0.5 break-words text-sm text-navy-900 ${mono ? 'font-mono text-xs' : ''}`}
      >
        {value === null || value === undefined || value === '' ? '—' : value}
      </dd>
    </div>
  );
}

export function ActivityTimeline({ items = [] }) {
  if (!items.length) {
    return <p className="text-xs text-slate-400">No activity recorded yet.</p>;
  }
  return (
    <ol className="relative space-y-3 border-l border-slate-200 pl-4">
      {items.map((item, idx) => (
        <li key={item.id || idx} className="relative">
          <span className="absolute -left-[21px] top-1 h-2 w-2 rounded-full border-2 border-white bg-brand-600 ring-1 ring-slate-200" />
          <p className="text-xs font-medium text-navy-900">{item.label}</p>
          {item.detail && <p className="mt-0.5 text-xs text-slate-500">{item.detail}</p>}
          {item.timestamp && (
            <p className="mt-0.5 inline-flex items-center gap-1 text-[11px] text-slate-400">
              <Clock className="h-3 w-3" />
              <span>{formatDateTime(item.timestamp)}</span>
            </p>
          )}
        </li>
      ))}
    </ol>
  );
}

export default function DetailDrawer({
  open,
  onClose,
  title,
  subtitle = null,
  status = null,
  headerActions = null,
  footer = null,
  width = 'max-w-lg',
  children,
}) {
  useEffect(() => {
    if (!open) return undefined;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label={title || 'Record details'}
    >
      <div
        className="fixed inset-0 animate-fade-in bg-navy-950/30 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside
        className={`relative z-10 flex h-full w-full animate-slide-in-right flex-col border-l border-slate-200 bg-white shadow-drawer ${width}`}
      >
        <header className="flex shrink-0 items-start justify-between gap-3 border-b border-slate-200 bg-slate-50/70 px-5 py-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="truncate text-base font-semibold text-navy-900">{title}</h3>
              {status && <StatusBadge status={status} />}
            </div>
            {subtitle && (
              <p className="mt-0.5 truncate font-mono text-xs text-slate-500">{subtitle}</p>
            )}
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            {headerActions}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close detail drawer"
              className="rounded-md p-1.5 text-slate-400 transition-colors hover:bg-slate-200/70 hover:text-navy-900"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </header>

        <div className="enterprise-scroll flex-1 overflow-y-auto">{children}</div>

        {footer && (
          <footer className="flex shrink-0 items-center justify-end gap-2 border-t border-slate-200 bg-slate-50/70 px-5 py-3">
            {footer}
          </footer>
        )}
      </aside>
    </div>
  );
}

