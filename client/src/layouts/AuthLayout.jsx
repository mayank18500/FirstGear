import { Car } from 'lucide-react';

export default function AuthLayout({ title, subtitle, children }) {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#F8FAFC] px-4 py-12">
      <div className="w-full max-w-[420px]">
        {/* Brand mark */}
        <div className="mb-7 flex items-center justify-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-navy-900 text-white">
            <Car className="h-4 w-4" />
          </div>
          <span className="text-[17px] font-semibold tracking-tight text-navy-900">
            FirstGear
          </span>
        </div>

        {/* Main form card */}
        <div className="rounded-xl border border-slate-200 bg-white px-7 py-8 shadow-sm sm:px-8">
          <div className="mb-6">
            <h1 className="text-lg font-semibold tracking-tight text-navy-900">{title}</h1>
            {subtitle && <p className="mt-1 text-[13px] text-slate-500">{subtitle}</p>}
          </div>
          {children}
        </div>

        <p className="mt-6 text-center text-xs text-slate-400">
          FirstGear Driving School Management
        </p>
      </div>
    </div>
  );
}
