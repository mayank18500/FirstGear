import { NavLink, useNavigate } from 'react-router-dom';
import {
  Activity,
  BarChart3,
  BookOpen,
  CalendarClock,
  Car,
  ClipboardList,
  IndianRupee,
  LayoutDashboard,
  LogOut,
  Menu,
  ShieldCheck,
  TrendingUp,
  User,
  UserCog,
  Users,
  Wrench,
  X,
  FileQuestion,
  IdCard,
} from 'lucide-react';
import { useAppContext } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';

const roleBadgeStyles = {
  ADMIN: 'bg-navy-900 text-white',
  STAFF: 'bg-sky-50 text-sky-700 border border-sky-200',
  INSTRUCTOR: 'bg-amber-50 text-amber-700 border border-amber-200',
  LEARNER: 'bg-brand-50 text-brand-700 border border-brand-200',
};

export default function MainLayout({ children }) {
  const { appName, currentPhase, sidebarOpen, setSidebarOpen, toggleSidebar } = useAppContext();
  const { user, role, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();

  const canManageOperations = role === 'ADMIN' || role === 'STAFF';

  const navigation = [
    ...(isAuthenticated
      ? [
          { name: 'Dashboard', to: '/dashboard', icon: LayoutDashboard },
          ...(role === 'ADMIN' ? [{ name: 'Analytics', to: '/analytics', icon: BarChart3 }] : []),
          { name: 'Schedule', to: '/schedule', icon: CalendarClock },
        ]
      : []),
    ...(canManageOperations
      ? [
          { name: 'Enquiries', to: '/enquiries', icon: ClipboardList },
          { name: 'Learners', to: '/learners', icon: Users },
          { name: 'Instructors', to: '/instructors', icon: UserCog },
          { name: 'Vehicles', to: '/vehicles', icon: Car },
          { name: 'Fleet Ops', to: '/fleet', icon: Wrench },
        ]
      : role === 'INSTRUCTOR'
        ? [{ name: 'Fleet Ops', to: '/fleet', icon: Wrench }]
        : []),
    ...(isAuthenticated
      ? [
          { name: 'Finance', to: '/finance', icon: IndianRupee },
          { name: 'Courses', to: '/courses', icon: BookOpen },
          { name: 'Licences & RTO', to: '/licences', icon: IdCard },
        ]
      : []),
    ...(role === 'LEARNER'
      ? [
          { name: 'My Progress', to: '/progress', icon: TrendingUp },
          { name: 'Theory Tests', to: '/theory', icon: FileQuestion },
          { name: 'My Profile', to: '/profile', icon: User },
        ]
      : []),
    { name: 'System Status', to: '/status', icon: Activity },
  ];

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      {sidebarOpen && (
        <button
          type="button"
          aria-label="Close navigation menu"
          className="fixed inset-0 z-20 bg-navy-900/40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-30 flex w-64 flex-col border-r border-slate-200 bg-white transition-transform duration-200 lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-slate-200 px-5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-600 text-white">
              <Car className="h-5 w-5" />
            </div>
            <div>
              <span className="block text-base font-bold leading-tight text-navy-900">{appName}</span>
              <span className="block text-[11px] font-medium text-slate-500">Driving School OS</span>
            </div>
          </div>
          <button
            type="button"
            aria-label="Close sidebar"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 lg:hidden"
            onClick={() => setSidebarOpen(false)}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 p-4">
          <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Workspace
          </p>
          {navigation.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-brand-50 text-brand-700'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-navy-900'
                  }`
                }
              >
                <Icon className="h-4 w-4" />
                <span>{item.name}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="space-y-3 border-t border-slate-200 p-4">
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-navy-800">
              <ShieldCheck className="h-4 w-4 text-brand-600" />
              <span>{currentPhase} Active</span>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-slate-500">
              Complete platform: finance, GST invoices, fleet &amp; analytics.
            </p>
          </div>

          {isAuthenticated && (
            <button
              type="button"
              onClick={handleLogout}
              className="flex w-full items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-100 hover:text-red-600"
            >
              <LogOut className="h-4 w-4" />
              <span>Sign Out</span>
            </button>
          )}
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-10 flex h-16 items-center justify-between border-b border-slate-200 bg-white px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              aria-label="Open navigation menu"
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              onClick={toggleSidebar}
            >
              <Menu className="h-5 w-5" />
            </button>
            <div>
              <h1 className="text-sm font-semibold text-navy-900 sm:text-base">
                Driving School Management System
              </h1>
              <p className="hidden text-xs text-slate-500 sm:block">
                Neon Serverless PostgreSQL · JWT RBAC
              </p>
            </div>
          </div>

          {isAuthenticated ? (
            <div className="flex items-center gap-3">
              <div className="hidden text-right sm:block">
                <p className="text-xs font-semibold text-navy-900">{user?.fullName}</p>
                <p className="text-[11px] text-slate-500">{user?.email}</p>
              </div>
              <span
                className={`inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                  roleBadgeStyles[role] || 'bg-slate-100 text-slate-700'
                }`}
              >
                {role}
              </span>
            </div>
          ) : (
            <NavLink
              to="/login"
              className="rounded-lg bg-brand-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-brand-700"
            >
              Sign In
            </NavLink>
          )}
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 p-4 sm:p-6">{children}</main>
      </div>
    </div>
  );
}
