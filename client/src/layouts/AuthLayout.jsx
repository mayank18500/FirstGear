import { Car, Check } from 'lucide-react';

export default function AuthLayout({ title, subtitle, children }) {
  return (
    <div className="flex min-h-screen flex-col justify-center bg-slate-50 px-4 py-10 sm:px-6 lg:px-8">
      <div className="mx-auto grid w-full max-w-4xl grid-cols-1 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm md:grid-cols-5">
        {/* Brand Panel */}
        <div className="flex flex-col justify-between bg-navy-900 p-8 text-white md:col-span-2">
          <div>
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-600 text-white">
                <Car className="h-5 w-5" />
              </div>
              <div>
                <span className="block text-base font-bold leading-tight">FirstGear</span>
                <span className="block text-[11px] text-slate-400">Driving School OS</span>
              </div>
            </div>

            <h2 className="mt-8 text-xl font-semibold leading-snug">
              Centralized Driving School Operations
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-300">
              Manage learners, lessons, instructors, fleet maintenance, licences, and billing in one
              secure platform.
            </p>
          </div>

          <ul className="mt-8 space-y-2.5 text-xs text-slate-300">
            {[
              'Role-based access for Admin, Staff, Instructor & Learner',
              'Encrypted bcrypt passwords & JWT refresh rotation',
              'Cloud-hosted Neon Serverless PostgreSQL',
            ].map((item) => (
              <li key={item} className="flex items-start gap-2">
                <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-500" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>

        {/* Form Panel */}
        <div className="p-8 md:col-span-3">
          <div className="mb-6">
            <h1 className="text-xl font-semibold text-navy-900">{title}</h1>
            <p className="mt-1 text-sm text-slate-500">{subtitle}</p>
          </div>
          {children}
        </div>
      </div>
    </div>
  );
}
