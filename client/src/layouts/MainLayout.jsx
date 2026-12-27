import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  BarChart3,
  BookOpen,
  CalendarClock,
  Car,
  ClipboardList,
  FileQuestion,
  IdCard,
  IndianRupee,
  LayoutDashboard,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  TrendingUp,
  User,
  UserCog,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import { useAppContext } from '../context/AppContext';
import { useAuth } from '../context/AuthContext';
import StatusBadge from '../components/ui/StatusBadge';

const ROUTE_META = {
  '/dashboard': { group: 'Overview', title: 'Dashboard' },
  '/analytics': { group: 'Overview', title: 'Analytics & Reports' },
  '/schedule': { group: 'Overview', title: 'Lesson Schedule' },
  '/enquiries': { group: 'Operations', title: 'Enquiries' },
  '/learners': { group: 'Operations', title: 'Learners' },
  '/instructors': { group: 'Operations', title: 'Instructors' },
  '/vehicles': { group: 'Fleet', title: 'Vehicles' },
  '/fleet': { group: 'Fleet', title: 'Fleet Operations' },
  '/finance': { group: 'Catalog & Billing', title: 'Finance & Billing' },
  '/courses': { group: 'Catalog', title: 'Courses' },
  '/licences': { group: 'Catalog & Billing', title: 'Licences & RTO' },
  '/progress': { group: 'My Learning', title: 'My Progress' },
  '/theory': { group: 'My Learning', title: 'Theory Tests' },
  '/profile': { group: 'My Learning', title: 'My Profile' },
};

export default function MainLayout({ children }) {
  const {
    appName,
    sidebarOpen,
    setSidebarOpen,
    toggleSidebar,
    sidebarCollapsed,
    toggleSidebarCollapsed,
  } = useAppContext();
  const { user, role, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const canManageOperations = role === 'ADMIN' || role === 'STAFF';
  const canAccessFinanceAndLicences = role === 'ADMIN' || role === 'STAFF' || role === 'LEARNER';
  const canAccessFleet = role === 'ADMIN' || role === 'STAFF' || role === 'INSTRUCTOR';

  const navGroups = [
    ...(isAuthenticated
      ? [
          {
            label: 'Overview',
            items: [
              { name: 'Dashboard', to: '/dashboard', icon: LayoutDashboard },
              ...(role === 'ADMIN'
                ? [{ name: 'Analytics', to: '/analytics', icon: BarChart3 }]
                : []),
              { name: 'Schedule', to: '/schedule', icon: CalendarClock },
            ],
          },
        ]
      : []),
    ...(canManageOperations
      ? [
          {
            label: 'Operations',
            items: [
              { name: 'Enquiries', to: '/enquiries', icon: ClipboardList },
              { name: 'Learners', to: '/learners', icon: Users },
              { name: 'Instructors', to: '/instructors', icon: UserCog },
            ],
          },
        ]
      : []),
    ...(canAccessFleet
      ? [
          {
            label: 'Fleet',
            items: [
              ...(canManageOperations
                ? [{ name: 'Vehicles', to: '/vehicles', icon: Car }]
                : []),
              { name: 'Fleet Ops', to: '/fleet', icon: Wrench },
            ],
          },
        ]
      : []),
    ...(isAuthenticated
      ? [
          {
            label: canAccessFinanceAndLicences ? 'Catalog & Billing' : 'Catalog',
            items: [
              { name: 'Courses', to: '/courses', icon: BookOpen },
              ...(canAccessFinanceAndLicences
                ? [
                    { name: 'Finance', to: '/finance', icon: IndianRupee },
                    { name: 'Licences & RTO', to: '/licences', icon: IdCard },
                  ]
                : []),
            ],
          },
        ]
      : []),
    ...(role === 'LEARNER'
      ? [
          {
            label: 'My Learning',
            items: [
              { name: 'My Progress', to: '/progress', icon: TrendingUp },
              { name: 'Theory Tests', to: '/theory', icon: FileQuestion },
              { name: 'My Profile', to: '/profile', icon: User },
            ],
          },
        ]
      : []),
  ].filter((g) => g.items.length > 0);

  const routeMeta =
    ROUTE_META[location.pathname] ||
    (location.pathname.startsWith('/learners/')
      ? { group: 'Operations', title: 'Learner Profile' }
      : location.pathname.startsWith('/progress/')
        ? { group: 'My Learning', title: 'Learner Progress' }
        : location.pathname.startsWith('/parent/')
          ? { group: 'Shared', title: 'Parent Progress View' }
          : { group: appName, title: appName });

  const initials = (user?.fullName || user?.email || 'FG')
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="flex min-h-screen bg-[#F8FAFC] text-slate-900">
      {/* Mobile backdrop */}
      {sidebarOpen && (
        <button
          type="button"
          aria-label="Close navigation menu"
          className="fixed inset-0 z-30 bg-navy-900/40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Fixed collapsible sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex flex-col border-r border-slate-200 bg-white transition-all duration-200 ${
          sidebarCollapsed ? 'lg:w-[68px]' : 'lg:w-60'
        } w-60 ${sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}
      >
        {/* Brand header */}
        <div
          className={`flex h-14 shrink-0 items-center border-b border-slate-200 ${
            sidebarCollapsed ? 'lg:justify-center lg:px-2 px-4' : 'justify-between px-4'
          }`}
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-navy-900 text-white">
              <Car className="h-4 w-4" />
            </div>
            <div className={`min-w-0 ${sidebarCollapsed ? 'lg:hidden' : ''}`}>
              <span className="block truncate text-sm font-semibold leading-tight text-navy-900">
                {appName}
              </span>
              <span className="block truncate text-[11px] text-slate-500">
                Driving School OS
              </span>
            </div>
          </div>

          <button
            type="button"
            aria-label="Close sidebar"
            className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-navy-900 lg:hidden"
            onClick={() => setSidebarOpen(false)}
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Grouped Navigation */}
        <nav className="enterprise-scroll flex-1 space-y-5 overflow-y-auto p-3">
          {navGroups.map((group) => (
            <div key={group.label}>
              <p
                className={`mb-1.5 px-2.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400 ${
                  sidebarCollapsed ? 'lg:hidden' : ''
                }`}
              >
                {group.label}
              </p>
              <div className="space-y-0.5">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      title={sidebarCollapsed ? item.name : undefined}
                      onClick={() => setSidebarOpen(false)}
                      className={({ isActive }) =>
                        `relative flex items-center rounded-md text-[13px] font-medium transition-colors ${
                          sidebarCollapsed
                            ? 'lg:justify-center lg:px-0 lg:py-2 gap-2.5 px-2.5 py-2'
                            : 'gap-2.5 px-2.5 py-1.5'
                        } ${
                          isActive
                            ? 'bg-brand-50 text-brand-700'
                            : 'text-slate-600 hover:bg-slate-100 hover:text-navy-900'
                        }`
                      }
                    >
                      {({ isActive }) => (
                        <>
                          {isActive && (
                            <span
                              aria-hidden="true"
                              className="absolute inset-y-1.5 left-0 w-0.5 rounded-r bg-brand-600"
                            />
                          )}
                          <Icon
                            className={`h-4 w-4 shrink-0 ${
                              isActive ? 'text-brand-600' : 'text-slate-400'
                            }`}
                          />
                          <span className={`truncate ${sidebarCollapsed ? 'lg:hidden' : ''}`}>
                            {item.name}
                          </span>
                        </>
                      )}
                    </NavLink>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        {/* Footer controls */}
        <div className="shrink-0 space-y-1 border-t border-slate-200 p-2.5">
          <button
            type="button"
            onClick={toggleSidebarCollapsed}
            title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className={`hidden w-full items-center rounded-md px-2.5 py-1.5 text-xs font-medium text-slate-500 transition-colors hover:bg-slate-100 hover:text-navy-900 lg:flex ${
              sidebarCollapsed ? 'justify-center px-0' : 'gap-2'
            }`}
          >
            {sidebarCollapsed ? (
              <PanelLeftOpen className="h-4 w-4" />
            ) : (
              <>
                <PanelLeftClose className="h-4 w-4" />
                <span>Collapse</span>
              </>
            )}
          </button>

          {isAuthenticated && (
            <button
              type="button"
              onClick={handleLogout}
              title={sidebarCollapsed ? 'Sign Out' : undefined}
              className={`flex w-full items-center rounded-md px-2.5 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-rose-50 hover:text-rose-700 ${
                sidebarCollapsed ? 'lg:justify-center lg:px-0 gap-2' : 'gap-2'
              }`}
            >
              <LogOut className="h-4 w-4 shrink-0" />
              <span className={sidebarCollapsed ? 'lg:hidden' : ''}>Sign Out</span>
            </button>
          )}
        </div>
      </aside>

      {/* Main Content Area shifted by sidebar width on desktop */}
      <div
        className={`flex min-h-screen min-w-0 flex-1 flex-col transition-all duration-200 ${
          sidebarCollapsed ? 'lg:pl-[68px]' : 'lg:pl-60'
        }`}
      >
        {/* Top Bar */}
        <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              aria-label="Open navigation menu"
              className="rounded-md p-1.5 text-slate-600 hover:bg-slate-100 lg:hidden"
              onClick={toggleSidebar}
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <span className="hidden font-medium text-slate-400 md:inline">{appName}</span>
              <span className="hidden text-slate-300 md:inline">/</span>
              <span className="hidden font-medium text-slate-500 sm:inline">{routeMeta.group}</span>
              <span className="hidden text-slate-300 sm:inline">/</span>
              <h1 className="truncate text-sm font-semibold text-navy-900">{routeMeta.title}</h1>
            </div>
          </div>

          {isAuthenticated ? (
            <div className="flex shrink-0 items-center gap-3">
              <StatusBadge status={role} dot={false} />
              <div className="hidden h-5 w-px bg-slate-200 sm:block" />
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-navy-900 text-[11px] font-semibold text-white">
                  {initials}
                </div>
                <div className="hidden text-left sm:block">
                  <p className="text-xs font-medium leading-tight text-navy-900">
                    {user?.fullName}
                  </p>
                  <p className="text-[11px] leading-tight text-slate-400">{user?.email}</p>
                </div>
              </div>
            </div>
          ) : (
            <NavLink
              to="/login"
              className="rounded-md bg-brand-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-brand-700"
            >
              Sign In
            </NavLink>
          )}
        </header>

        <main className="mx-auto w-full max-w-[1440px] flex-1 p-4 sm:p-5">{children}</main>
      </div>
    </div>
  );
}
