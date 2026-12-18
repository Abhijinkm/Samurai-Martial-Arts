import { useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  UserPlus,
  Users,
  CalendarCheck2,
  CreditCard,
  BellRing,
  FileBarChart2,
  TableProperties,
  Wallet,
  LogOut,
  Menu,
  X,
  ShieldCheck,
  KeyRound,
} from 'lucide-react';
import SamuraiEmblem from './SamuraiEmblem';
import PasswordModal from './PasswordModal';
import { useAuth } from '../context/AuthContext';

const navItems = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/admission', label: 'Student Admission', icon: UserPlus },
  { to: '/students', label: 'Students', icon: Users },
  { to: '/attendance', label: 'Attendance', icon: CalendarCheck2 },
  { to: '/fees', label: 'Fee Collection', icon: CreditCard },
  { to: '/fees?tab=reminders', label: 'Fee Reminders', icon: BellRing, isSubItem: true },
  { to: '/reports', label: 'Reports & Export', icon: FileBarChart2 },
  { to: '/reports?tab=staff-salary', label: 'Staff Salary Sheet', icon: TableProperties, isSubItem: true },
  { to: '/reports?tab=ledger', label: 'Expenses & Petty Cash', icon: Wallet, isSubItem: true },
];

export default function Layout() {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [pwOpen, setPwOpen] = useState(false);
  const { admin, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="flex min-h-screen bg-obsidian-950 text-zinc-100">
      {/* Mobile Backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/75 backdrop-blur-sm lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`no-print fixed inset-y-0 left-0 z-50 flex h-[100dvh] w-72 flex-col border-r border-zinc-800/80 bg-obsidian-900/95 backdrop-blur-xl transition-transform duration-300 lg:h-screen lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand Header */}
        <div className="flex items-center justify-between border-b border-zinc-800/80 px-4 py-4">
          <div className="flex min-w-0 flex-1 items-center">
            <SamuraiEmblem className="h-auto w-52 max-w-full" />
          </div>
          <button
            onClick={() => setSidebarOpen(false)}
            className="rounded-lg p-1.5 text-zinc-400 hover:bg-obsidian-800 hover:text-zinc-100 lg:hidden"
            aria-label="Close sidebar"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 space-y-1.5 overflow-y-auto px-3 py-5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isRemindersRoute =
              location.pathname === '/fees' && location.search.includes('tab=reminders');
            const isSalaryRoute =
              location.pathname === '/reports' && location.search.includes('tab=staff-salary');
            const isLedgerRoute =
              location.pathname === '/reports' && location.search.includes('tab=ledger');
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) => {
                  const active =
                    item.to === '/fees?tab=reminders'
                      ? isRemindersRoute
                      : item.to === '/fees'
                      ? isActive && !isRemindersRoute
                      : item.to === '/reports?tab=staff-salary'
                      ? isSalaryRoute
                      : item.to === '/reports?tab=ledger'
                      ? isLedgerRoute
                      : item.to === '/reports'
                      ? isActive && !isSalaryRoute && !isLedgerRoute
                      : isActive;
                  return `group flex items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium transition-all duration-200 ${
                    item.isSubItem ? 'ml-4 py-2.5 text-xs' : ''
                  } ${
                    active
                      ? 'border border-gold-500/35 bg-gradient-to-r from-gold-500/15 via-gold-500/5 to-transparent text-gold-300 shadow-gold-sm'
                      : 'border border-transparent text-zinc-400 hover:border-zinc-800 hover:bg-obsidian-800/70 hover:text-zinc-100'
                  }`;
                }}
              >
                <Icon className={`${item.isSubItem ? 'h-4 w-4' : 'h-5 w-5'} shrink-0 transition-transform duration-200 group-hover:scale-105`} />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        {/* Admin Footer */}
        <div className="border-t border-zinc-800/80 p-4">
          <div className="mb-3 flex items-center gap-3 rounded-xl bg-obsidian-800/80 px-3 py-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-gold-500/15 text-gold-400">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-zinc-100">
                {admin?.name || 'Sensei Admin'}
              </p>
              <p className="truncate text-xs text-zinc-400">{admin?.email}</p>
            </div>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => setPwOpen(true)}
              className="flex items-center justify-center rounded-xl border border-zinc-800 bg-obsidian-950 px-3 py-2.5 text-zinc-300 transition hover:border-gold-500/40 hover:text-gold-300"
              title="Change Password"
            >
              <KeyRound className="h-4 w-4" />
            </button>
            <button
              onClick={handleLogout}
              className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-zinc-800 bg-obsidian-950 px-3 py-2.5 text-sm font-semibold text-zinc-300 transition hover:border-red-500/40 hover:bg-red-500/10 hover:text-red-300"
            >
              <LogOut className="h-4 w-4" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col lg:pl-72">
        {/* Top Mobile/Desktop Bar */}
        <header className="no-print sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-zinc-800/80 bg-obsidian-950/85 px-3 py-3 backdrop-blur-md sm:px-4 sm:py-3.5 lg:px-8">
          <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
            <button
              onClick={() => setSidebarOpen(true)}
              className="shrink-0 rounded-xl border border-zinc-800 bg-obsidian-800 p-2 text-zinc-200 hover:border-gold-500/40 lg:hidden"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <p className="truncate text-[10px] font-medium uppercase tracking-wider text-gold-500/90 sm:text-xs sm:tracking-widest">
                Samurai Martial Arts Academy
              </p>
              <p className="truncate text-[11px] text-zinc-400 sm:text-xs">Abu Dhabi Management Portal</p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2 sm:gap-3">
            <span className="hidden rounded-full border border-gold-500/30 bg-gold-500/10 px-3 py-1 text-xs font-semibold text-gold-300 sm:inline-flex">
              {new Date().toLocaleDateString('en-AE', {
                weekday: 'short',
                day: '2-digit',
                month: 'short',
                year: 'numeric',
              })}
            </span>
            <button
              onClick={() => setPwOpen(true)}
              className="rounded-xl border border-zinc-800 bg-obsidian-900 p-2 text-zinc-300 transition hover:border-gold-500/40 hover:text-gold-300 lg:hidden"
              title="Change Password"
              aria-label="Change Password"
            >
              <KeyRound className="h-4 w-4" />
            </button>
            <button
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-800 bg-obsidian-900 px-2.5 py-2 text-xs font-semibold text-zinc-300 transition hover:border-red-500/40 hover:bg-red-500/10 hover:text-red-300 sm:px-3"
              title="Sign Out"
            >
              <LogOut className="h-4 w-4" />
              <span className="hidden xs:inline sm:inline">Sign Out</span>
            </button>
          </div>
        </header>

        <main className="flex-1 px-3 py-4 sm:px-4 sm:py-6 lg:px-8">
          <div className="mx-auto max-w-7xl">
            <Outlet />
          </div>
        </main>
      </div>
      <PasswordModal open={pwOpen} onClose={() => setPwOpen(false)} />
    </div>
  );
}
