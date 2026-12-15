import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  UserCheck,
  CalendarCheck2,
  UserX,
  Wallet,
  TrendingUp,
  BadgeDollarSign,
  AlertCircle,
  UserPlus,
  CreditCard,
  ArrowUpRight,
  RefreshCw,
  BellRing,
  MessageCircle,
  RotateCw,
} from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../api/client';
import {
  buildWhatsAppReminderUrl,
  formatAED,
  formatDate,
  isSubscriptionPackage,
} from '../utils/formatters';
import StudentAvatar from '../components/StudentAvatar';
import ReceiptModal from '../components/ReceiptModal';

export default function DashboardPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [renewingId, setRenewingId] = useState(null);
  const [receipt, setReceipt] = useState(null);

  const loadDashboard = async () => {
    setLoading(true);
    try {
      const res = await api.get('/dashboard');
      setData(res.data);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load dashboard data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  if (loading && !data) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {Array.from({ length: 8 }).map((_, idx) => (
            <div key={idx} className="samurai-card h-32 animate-pulse bg-obsidian-800/60" />
          ))}
        </div>
      </div>
    );
  }

  const stats = data?.stats || {};
  const recentPayments = data?.recentPayments || [];
  const recentAdmissions = data?.recentAdmissions || [];
  const feeReminders = data?.feeReminders?.items || [];
  const reminderSummary = data?.feeReminders?.summary || {};
  const revenueTrend = data?.revenueTrend || [];
  const styleDistribution = data?.styleDistribution || [];

  const handleQuickSameFeeRenew = async (student) => {
    setRenewingId(student._id);
    try {
      const res = await api.post(`/fees/quick-renew/${student._id}`, { paymentMethod: 'Cash' });
      toast.success(res.data.message);
      setReceipt(res.data.payment);
      loadDashboard();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Quick renew failed.');
    } finally {
      setRenewingId(null);
    }
  };

  const handleLogReminder = async (studentId) => {
    try {
      await api.post(`/fees/reminders/${studentId}/mark-sent`);
      loadDashboard();
    } catch {
      // silent
    }
  };

  const maxRevenue = Math.max(...revenueTrend.map((r) => r.total), 1);

  const cards = [
    {
      title: 'Total Students',
      value: stats.totalStudents ?? 0,
      subtitle: 'Registered in Academy',
      icon: Users,
      accent: 'text-gold-400 bg-gold-500/10 border-gold-500/25',
    },
    {
      title: 'Active Students',
      value: stats.activeStudents ?? 0,
      subtitle: 'Currently training',
      icon: UserCheck,
      accent: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/25',
    },
    {
      title: "Today's Present",
      value: stats.todayPresent ?? 0,
      subtitle: `Date: ${data?.todayKey || ''}`,
      icon: CalendarCheck2,
      accent: 'text-sky-400 bg-sky-500/10 border-sky-500/25',
    },
    {
      title: "Today's Absent",
      value: stats.todayAbsent ?? 0,
      subtitle: 'Marked absent today',
      icon: UserX,
      accent: 'text-rose-400 bg-rose-500/10 border-rose-500/25',
    },
    {
      title: 'Total Monthly Revenue',
      value: formatAED(stats.totalMonthlyRevenue || 0),
      subtitle: `Fees ${formatAED(stats.monthlyFeeCollection || 0)} + Other ${formatAED(
        stats.monthlyManualIncome || 0
      )}`,
      icon: TrendingUp,
      accent: 'text-emerald-300 bg-emerald-500/15 border-emerald-500/30',
    },
    {
      title: 'Monthly Fee Collection',
      value: formatAED(stats.monthlyFeeCollection || 0),
      subtitle: `${stats.monthlyFeeCount ?? 0} receipt(s) • ${data?.currentMonth || ''}`,
      icon: Wallet,
      accent: 'text-gold-300 bg-gold-500/15 border-gold-500/30',
    },
    {
      title: 'Total Collected Fees',
      value: formatAED(stats.totalCollectedFees || 0),
      subtitle: `${stats.totalCollectedCount ?? 0} total receipt(s) (All Time)`,
      icon: BadgeDollarSign,
      accent: 'text-sky-300 bg-sky-500/15 border-sky-500/30',
    },
    {
      title: 'Pending Fees',
      value: formatAED(stats.pendingFeesAmount || 0),
      subtitle: `${stats.pendingFeesCount ?? 0} student(s) with dues`,
      icon: AlertCircle,
      accent: 'text-amber-400 bg-amber-500/10 border-amber-500/25',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Quick Actions Bar */}
      <div className="flex flex-wrap items-center justify-end gap-2.5">
        <button onClick={loadDashboard} className="samurai-btn-secondary py-2 text-xs">
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
        <Link to="/admission" className="samurai-btn-primary py-2 text-xs">
          <UserPlus className="h-4 w-4" />
          New Admission
        </Link>
        <Link to="/attendance" className="samurai-btn-secondary py-2 text-xs">
          <CalendarCheck2 className="h-4 w-4" />
          Mark Attendance
        </Link>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <div key={card.title} className="samurai-card-hover p-5">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                    {card.title}
                  </p>
                  <p className="mt-2 font-mono text-2xl font-extrabold text-zinc-100">
                    {card.value}
                  </p>
                  <p className="mt-1 text-xs text-zinc-500">{card.subtitle}</p>
                </div>
                <div
                  className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border ${card.accent}`}
                >
                  <Icon className="h-6 w-6" />
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Analytics Row: 6-Month Revenue + Style Breakdown */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="samurai-card p-6 lg:col-span-2">
          <div className="mb-5 flex items-center justify-between">
            <div>
              <h2 className="font-display text-base font-bold text-gold-400">
                6-Month Revenue Trend
              </h2>
              <p className="text-xs text-zinc-400">
                Aggregated from fee receipts and daily income entries
              </p>
            </div>
            <Link
              to="/reports"
              className="inline-flex items-center gap-1 text-xs font-semibold text-gold-400 hover:text-gold-300"
            >
              View Reports <ArrowUpRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="grid h-48 grid-cols-6 items-end gap-3 pt-4">
            {revenueTrend.map((item) => {
              const heightPct = Math.max(Math.round((item.total / maxRevenue) * 100), 6);
              return (
                <div key={item.month} className="flex h-full flex-col items-center justify-end gap-2">
                  <span className="font-mono text-[10px] text-zinc-400">
                    {item.total > 0 ? `${Math.round(item.total)}` : '0'}
                  </span>
                  <div className="flex w-full flex-1 items-end">
                    <div
                      style={{ height: `${item.total > 0 ? heightPct : 4}%` }}
                      className="w-full rounded-t-lg bg-gradient-to-t from-gold-700 via-gold-500 to-gold-300 transition-all duration-500"
                      title={`${item.label}: ${formatAED(item.total)}`}
                    />
                  </div>
                  <span className="text-xs font-medium text-zinc-400">{item.label}</span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="samurai-card p-6">
          <h2 className="font-display text-base font-bold text-gold-400">Active Styles</h2>
          <p className="mb-4 text-xs text-zinc-400">Distribution across disciplines</p>

          {styleDistribution.length === 0 ? (
            <div className="flex h-40 items-center justify-center text-xs text-zinc-500">
              No active students enrolled yet.
            </div>
          ) : (
            <div className="space-y-3">
              {styleDistribution.map((s) => {
                const pct =
                  stats.activeStudents > 0
                    ? Math.round((s.count / stats.activeStudents) * 100)
                    : 0;
                return (
                  <div key={s.style}>
                    <div className="mb-1 flex justify-between text-xs">
                      <span className="truncate font-medium text-zinc-200">{s.style}</span>
                      <span className="font-mono text-gold-400">
                        {s.count} ({pct}%)
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-obsidian-950">
                      <div
                        style={{ width: `${pct}%` }}
                        className="h-full rounded-full bg-gradient-to-r from-gold-600 to-gold-400"
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Fee Due Reminders (Count-Based & Monthly Due Date) */}
      <div className="samurai-card p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <BellRing className="h-5 w-5 text-amber-400" />
            <div>
              <h2 className="font-display text-base font-bold text-zinc-100">
                Fee Due Reminders (Count & Monthly)
              </h2>
              <p className="text-xs text-zinc-400">
                {reminderSummary.countBasedCount || 0} count-based •{' '}
                {reminderSummary.monthlyBasedCount || 0} monthly/subscription due or upcoming
              </p>
            </div>
          </div>
          <Link
            to="/fees?tab=reminders"
            className="text-xs font-semibold text-gold-400 hover:text-gold-300"
          >
            View All Reminders ({reminderSummary.total || 0}) →
          </Link>
        </div>

        {feeReminders.length === 0 ? (
          <div className="rounded-xl border border-dashed border-zinc-800 py-6 text-center text-xs text-emerald-400">
            No upcoming or overdue fee reminders right now.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {feeReminders.map((rem) => (
              <div
                key={rem._id}
                className="flex flex-col justify-between gap-3 rounded-xl border border-zinc-800/80 bg-obsidian-950/60 px-4 py-3 sm:flex-row sm:items-center"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link
                      to={`/students/${rem._id}`}
                      className="truncate text-sm font-semibold text-zinc-100 hover:text-gold-400"
                    >
                      {rem.studentName}
                    </Link>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        rem.urgency === 'due'
                          ? 'bg-rose-500/15 text-rose-400'
                          : 'bg-amber-500/15 text-amber-400'
                      }`}
                    >
                      {rem.reason}
                    </span>
                  </div>
                  <p className="mt-0.5 text-xs text-zinc-400">
                    <span className="font-mono text-gold-400">{rem.studentId}</span> •{' '}
                    {rem.feePaymentType} •{' '}
                    <span className="font-mono font-semibold text-zinc-200">
                      {formatAED(rem.amountDue)}
                    </span>
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  <a
                    href={buildWhatsAppReminderUrl(rem)}
                    target="_blank"
                    rel="noreferrer"
                    onClick={() => handleLogReminder(rem._id)}
                    className="rounded-lg border border-emerald-500/35 bg-emerald-500/10 p-2 text-emerald-400 hover:bg-emerald-500/20"
                    title="Send WhatsApp Reminder"
                  >
                    <MessageCircle className="h-3.5 w-3.5" />
                  </a>
                  {isSubscriptionPackage(rem.feePaymentType) && (
                    <button
                      onClick={() => handleQuickSameFeeRenew(rem)}
                      disabled={renewingId === rem._id}
                      className="inline-flex items-center gap-1 rounded-lg border border-gold-500/35 bg-gold-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-gold-300 hover:bg-gold-500/20"
                      title="1-Click Same Fee Monthly Renewal"
                    >
                      <RotateCw className={`h-3 w-3 ${renewingId === rem._id ? 'animate-spin' : ''}`} />
                      Renew
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Recent Payments & Recent Admissions */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Recent Payments */}
        <div className="samurai-card p-6">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <CreditCard className="h-5 w-5 text-gold-400" />
              <h2 className="font-display text-base font-bold text-zinc-100">Recent Payments</h2>
            </div>
            <Link
              to="/fees"
              className="text-xs font-semibold text-gold-400 hover:text-gold-300"
            >
              Manage Fees →
            </Link>
          </div>

          {recentPayments.length === 0 ? (
            <div className="rounded-xl border border-dashed border-zinc-800 py-10 text-center text-xs text-zinc-500">
              No payments recorded yet. Collect a fee to see transactions here.
            </div>
          ) : (
            <div className="space-y-3">
              {recentPayments.map((pay) => (
                <div
                  key={pay._id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-zinc-800/80 bg-obsidian-950/60 px-4 py-3"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-zinc-100">
                      {pay.studentName}
                    </p>
                    <p className="text-xs text-zinc-400">
                      <span className="font-mono text-gold-400">{pay.receiptNumber}</span> •{' '}
                      {pay.feePaymentType} • {formatDate(pay.paymentDate)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-mono text-sm font-bold text-emerald-400">
                      {formatAED(pay.amount)}
                    </p>
                    <p className="text-[11px] text-zinc-500">{pay.paymentMethod}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Recent Admissions */}
        <div className="samurai-card p-6">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <UserPlus className="h-5 w-5 text-gold-400" />
              <h2 className="font-display text-base font-bold text-zinc-100">Recent Admissions</h2>
            </div>
            <Link
              to="/students"
              className="text-xs font-semibold text-gold-400 hover:text-gold-300"
            >
              All Students →
            </Link>
          </div>

          {recentAdmissions.length === 0 ? (
            <div className="rounded-xl border border-dashed border-zinc-800 py-10 text-center text-xs text-zinc-500">
              No students admitted yet. Use Student Admission to register your first student.
            </div>
          ) : (
            <div className="space-y-3">
              {recentAdmissions.map((st) => (
                <Link
                  key={st._id}
                  to={`/students/${st._id}`}
                  className="flex items-center justify-between gap-3 rounded-xl border border-zinc-800/80 bg-obsidian-950/60 px-4 py-3 transition hover:border-gold-500/40"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <StudentAvatar src={st.profilePhoto} name={st.studentName} size="sm" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-zinc-100">
                        {st.studentName}
                      </p>
                      <p className="truncate text-xs text-zinc-400">
                        <span className="font-mono text-gold-400">{st.studentId}</span> •{' '}
                        {st.martialArtsStyle}
                      </p>
                    </div>
                  </div>
                  <div className="text-right">
                    <span className="inline-block rounded-full border border-gold-500/30 bg-gold-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-gold-300">
                      {st.feePaymentType === 'Attendance Count Package'
                        ? 'Per Class'
                        : st.feePaymentType.replace(' Package', '')}
                    </span>
                    <p className="mt-1 text-[11px] text-zinc-500">
                      {formatDate(st.joiningDate)}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </div>
      <ReceiptModal receipt={receipt} onClose={() => setReceipt(null)} />
    </div>
  );
}
