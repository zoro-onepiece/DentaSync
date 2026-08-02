import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useState } from 'react';
import {
  LayoutDashboard, Calendar, Users, Receipt, Building2, Settings,
  Stethoscope, LogOut, Menu, X, Activity, CalendarRange, Inbox,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';
import { ROLES, ROLE_LABELS } from '../lib/roles.js';

// Role → nav items. Drives the sidebar so each role sees only its own tools.
const ADMIN_NAV = [
  { to: '/dashboard/overview', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/dashboard/branches', label: 'Branches', icon: Building2 },
  { to: '/dashboard/staff', label: 'Staff', icon: Users },
  { to: '/dashboard/billing', label: 'Billing', icon: Receipt },
  { to: '/dashboard/settings', label: 'Settings', icon: Settings },
];

// Super Admin owns the platform, not a clinic — a single system-wide view.
const SUPERADMIN_NAV = [
  { to: '/superadmin-dashboard', label: 'System', icon: LayoutDashboard, end: true },
];

const NAV_BY_ROLE = {
  [ROLES.SUPER_ADMIN]: SUPERADMIN_NAV,
  [ROLES.CLINIC_ADMIN]: ADMIN_NAV,
  [ROLES.DOCTOR]: [
    { to: '/dashboard', label: 'Schedule', icon: Calendar, end: true },
    { to: '/dashboard/queue', label: 'Patient Queue', icon: Activity },
    { to: '/dashboard/availability', label: 'Availability', icon: CalendarRange },
  ],
  [ROLES.RECEPTIONIST]: [
    { to: '/dashboard', label: 'Queue', icon: Activity, end: true },
    { to: '/dashboard/requests', label: 'Requests', icon: Inbox },
    { to: '/dashboard/register', label: 'Walk-in', icon: Users },
    { to: '/dashboard/billing', label: 'Billing', icon: Receipt },
  ],
  [ROLES.PATIENT]: [
    { to: '/my-care', label: 'My Care', icon: Stethoscope, end: true },
    { to: '/my-appointments', label: 'Appointments', icon: Calendar },
    { to: '/my-invoices', label: 'Invoices', icon: Receipt },
  ],
};

export default function DashboardLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const items = NAV_BY_ROLE[user?.role] || [];

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="min-h-screen flex flex-col md:flex-row">
      {/* Mobile top bar */}
      <header className="md:hidden flex items-center justify-between bg-brand-primary text-white px-4 py-3">
        <span className="font-bold">DentaSync</span>
        <button onClick={() => setOpen((o) => !o)} aria-label="Toggle menu">
          {open ? <X size={22} /> : <Menu size={22} />}
        </button>
      </header>

      {/* Sidebar — hidden on mobile unless toggled (mobile-first) */}
      <aside
        className={`${open ? 'block' : 'hidden'} md:block bg-white border-r border-slate-200 w-full md:w-64 shrink-0`}
      >
        <div className="hidden md:flex items-center gap-2 px-6 py-5 text-brand-primary font-bold text-xl">
          <Stethoscope /> DentaSync
        </div>
        <nav className="px-3 py-2 space-y-1">
          {items.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              onClick={() => setOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                  isActive ? 'bg-brand-primary text-white' : 'text-slate-600 hover:bg-slate-100'
                }`
              }
            >
              <Icon size={18} /> {label}
            </NavLink>
          ))}
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-100"
          >
            <LogOut size={18} /> Logout
          </button>
        </nav>
      </aside>

      {/* Content */}
      <main className="flex-1 min-w-0">
        <div className="hidden md:flex items-center justify-between border-b border-slate-200 bg-white px-6 py-3">
          <h1 className="text-sm text-slate-500">{ROLE_LABELS[user?.role] || 'Staff'} dashboard</h1>
          <span className="text-sm font-medium">{user?.fullName}</span>
        </div>
        <div className="p-4 md:p-6 max-w-6xl mx-auto">
          <Outlet />
        </div>
      </main>
    </div>
  );
}
