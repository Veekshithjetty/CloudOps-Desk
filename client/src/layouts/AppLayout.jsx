import { Suspense, useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Cloud, LayoutDashboard, List, LogOut, Menu, PlusCircle, UserCircle, UserCheck, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Spinner } from '../components/Feedback';

const NAV = [
  { to: '/dashboard', label: 'Dashboard', Icon: LayoutDashboard },
  { to: '/incidents', label: 'All incidents', Icon: List, end: true },
  { to: '/my-incidents', label: 'My incidents', Icon: UserCheck },
  { to: '/incidents/new', label: 'Report incident', Icon: PlusCircle },
  { to: '/profile', label: 'Account', Icon: UserCircle },
];

function Sidebar({ onNavigate }) {
  return (
    <div className="flex h-full flex-col bg-navy-900 text-slate-300">
      <Link
        to="/dashboard"
        onClick={onNavigate}
        className="flex items-center gap-2.5 px-5 py-5 text-lg font-semibold text-white"
      >
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600">
          <Cloud className="h-4 w-4" aria-hidden="true" />
        </span>
        CloudOps Desk
      </Link>
      <nav aria-label="Main" className="mt-2 flex-1 space-y-1 px-3">
        {NAV.map(({ to, label, Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            onClick={onNavigate}
            className={({ isActive }) =>
              `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                isActive ? 'bg-blue-600 text-white' : 'hover:bg-white/10 hover:text-white'
              }`
            }
          >
            <Icon className="h-[18px] w-[18px]" aria-hidden="true" />
            {label}
          </NavLink>
        ))}
      </nav>
      <p className="px-5 py-4 text-xs text-slate-500">Incident management platform</p>
    </div>
  );
}

export default function AppLayout() {
  const { user, logout, isAdmin } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [open, setOpen] = useState(false);

  useEffect(() => setOpen(false), [location.pathname]);

  const initials = user.name
    .split(' ')
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();

  return (
    <div className="min-h-screen lg:pl-64">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 lg:block">
        <Sidebar />
      </aside>

      {open && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-slate-900/50" onClick={() => setOpen(false)} aria-hidden="true" />
          <aside className="relative h-full w-64 animate-slide-in">
            <Sidebar onNavigate={() => setOpen(false)} />
          </aside>
        </div>
      )}

      <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-slate-200 bg-white/90 px-4 backdrop-blur sm:px-6">
        <button
          className="btn-ghost -ml-2 px-2 lg:hidden"
          onClick={() => setOpen((o) => !o)}
          aria-label={open ? 'Close menu' : 'Open menu'}
          aria-expanded={open}
        >
          {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
        <div className="flex-1" />
        <Link to="/incidents/new" className="btn-primary hidden sm:inline-flex">
          <PlusCircle className="h-4 w-4" aria-hidden="true" /> Report incident
        </Link>
        <Link to="/profile" className="flex items-center gap-2.5 rounded-lg px-2 py-1 hover:bg-slate-100">
          <span
            className="flex h-8 w-8 items-center justify-center rounded-full bg-blue-100 text-xs font-semibold text-blue-700"
            aria-hidden="true"
          >
            {initials}
          </span>
          <span className="hidden text-left sm:block">
            <span className="block text-sm font-medium leading-4 text-slate-900">{user.name}</span>
            <span className="block text-xs capitalize text-slate-500">{isAdmin ? 'Admin' : 'Engineer'}</span>
          </span>
        </Link>
        <button
          className="btn-ghost px-2"
          onClick={() => {
            logout();
            navigate('/login');
          }}
          aria-label="Sign out"
        >
          <LogOut className="h-[18px] w-[18px]" />
        </button>
      </header>

      <main className="mx-auto max-w-7xl p-4 sm:p-6 lg:p-8">
        <Suspense fallback={<Spinner label="Loading…" />}>
          <Outlet />
        </Suspense>
      </main>
    </div>
  );
}
