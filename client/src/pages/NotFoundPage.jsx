import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';

export default function NotFoundPage() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center rounded-xl border border-slate-200 bg-white p-8 text-center shadow-sm">
      <p className="text-sm font-semibold uppercase tracking-wider text-brand-600">404</p>
      <h2 className="mt-2 text-2xl font-semibold text-navy-900">Page not found</h2>
      <p className="mt-2 max-w-md text-sm text-slate-500">
        The route you requested does not exist yet in Phase 1.
      </p>
      <Link
        to="/"
        className="mt-6 inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2 text-sm font-medium text-white hover:bg-brand-700"
      >
        <ArrowLeft className="h-4 w-4" />
        <span>Back to System Status</span>
      </Link>
    </div>
  );
}
