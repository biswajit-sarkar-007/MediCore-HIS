import { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  Activity,
  BarChart3,
  Calendar,
  ClipboardList,
  FlaskConical,
  LayoutDashboard,
  LogOut,
  Menu,
  ShieldCheck,
  Stethoscope,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

const NAV_ITEMS = [
  { label: 'Dashboard', to: '/dashboard', icon: LayoutDashboard, roles: ['ADMIN'] },
  {
    label: 'Patients',
    to: '/patients',
    icon: Users,
    roles: ['ADMIN', 'RECEPTIONIST', 'DOCTOR', 'LAB_TECH'],
  },
  {
    label: 'Doctors & Schedules',
    to: '/doctors',
    icon: Stethoscope,
    roles: ['ADMIN', 'RECEPTIONIST', 'DOCTOR'],
  },
  {
    label: 'Appointments',
    to: '/appointments',
    icon: Calendar,
    roles: ['ADMIN', 'RECEPTIONIST', 'DOCTOR'],
  },
  {
    label: 'Laboratory (LIS)',
    to: '/laboratory',
    icon: FlaskConical,
    roles: ['DOCTOR', 'LAB_TECH'],
  },
  { label: 'Reports', to: '/reports', icon: BarChart3, roles: ['ADMIN'] },
  { label: 'Audit Logs', to: '/audit-logs', icon: ShieldCheck, roles: ['ADMIN'] },
  {
    label: 'Settings & Users',
    to: '/settings',
    icon: ClipboardList,
    roles: ['ADMIN', 'DOCTOR', 'RECEPTIONIST', 'LAB_TECH'],
  },
];

export function AppLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const visibleNav = NAV_ITEMS.filter((item) => item.roles.includes(user?.role));

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen flex bg-slate-50">
      {/* Mobile backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/50 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-navy-900 text-white flex flex-col transition-transform duration-200 lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between h-16 px-5 border-b border-navy-700">
          <Link to="/" className="flex items-center gap-2.5 font-semibold tracking-tight">
            <div className="p-1.5 rounded-lg bg-teal-500 text-white">
              <Activity className="w-5 h-5" />
            </div>
            <span className="text-lg">MediCore HIS</span>
          </Link>
          <button
            type="button"
            className="lg:hidden text-slate-300 hover:text-white"
            onClick={() => setSidebarOpen(false)}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {visibleNav.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-navy-500 text-white'
                      : 'text-slate-300 hover:bg-navy-700/70 hover:text-white'
                  }`
                }
              >
                <Icon className="w-4 h-4 shrink-0" />
                {item.label}
              </NavLink>
            );
          })}
        </nav>

        <div className="p-4 border-t border-navy-700 text-xs text-slate-300">
          <div className="font-medium text-white truncate">{user?.fullName}</div>
          <div className="text-teal-500 font-semibold mt-0.5">{user?.role}</div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-white border-b border-slate-200 px-4 lg:px-6 flex items-center justify-between sticky top-0 z-20">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100"
              aria-label="Open navigation"
            >
              <Menu className="w-5 h-5" />
            </button>
            <span className="text-sm font-medium text-slate-500 hidden sm:inline">
              Hospital Information Management System
            </span>
          </div>
          <div className="flex items-center gap-4">
            <div className="text-right hidden sm:block">
              <div className="text-sm font-medium text-slate-900">{user?.fullName}</div>
              <div className="text-xs text-slate-500">{user?.email}</div>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg"
            >
              <LogOut className="w-4 h-4" />
              Logout
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 lg:p-6 max-w-7xl w-full mx-auto">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
