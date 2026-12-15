import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  CreditCard,
  AlertTriangle,
  Receipt,
  Search,
  Wallet,
  Clock,
  BellRing,
  RotateCw,
  MessageCircle,
  Check,
} from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../api/client';
import StudentAvatar from '../components/StudentAvatar';
import CollectPaymentModal from '../components/CollectPaymentModal';
import ReceiptModal from '../components/ReceiptModal';
import {
  SUBSCRIPTION_PACKAGES,
  buildWhatsAppReminderUrl,
  formatAED,
  formatDate,
  getCurrentMonthKey,
  isSubscriptionPackage,
} from '../utils/formatters';

export default function FeesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const initialTab = searchParams.get('tab') || 'collect';
  const [tab, setTab] = useState(initialTab);

  // Overview state
  const [overview, setOverview] = useState([]);
  const [search, setSearch] = useState('');
  const [feeType, setFeeType] = useState('');
  const [feeStatus, setFeeStatus] = useState('');
  const [loadingOverview, setLoadingOverview] = useState(true);

  // Reminders state
  const [reminders, setReminders] = useState([]);
  const [reminderSummary, setReminderSummary] = useState({
    total: 0,
    dueNowCount: 0,
    upcomingCount: 0,
    countBasedCount: 0,
    monthlyBasedCount: 0,
    totalDueAmount: 0,
  });
  const [reminderTypeFilter, setReminderTypeFilter] = useState('');
  const [urgencyFilter, setUrgencyFilter] = useState('');
  const [loadingReminders, setLoadingReminders] = useState(false);
  const [renewingId, setRenewingId] = useState(null);

  // Pending state
  const [pendingFees, setPendingFees] = useState([]);
  const [totalPendingAmount, setTotalPendingAmount] = useState(0);
  const [loadingPending, setLoadingPending] = useState(false);

  // Payment history state
  const [payments, setPayments] = useState([]);
  const [monthFilter, setMonthFilter] = useState(getCurrentMonthKey());
  const [totalCollected, setTotalCollected] = useState(0);
  const [feeSummary, setFeeSummary] = useState({
    monthKey: getCurrentMonthKey(),
    monthlyFeeCollection: 0,
    monthlyFeeCount: 0,
    monthlyManualIncome: 0,
    totalMonthlyRevenue: 0,
    totalCollectedFees: 0,
    totalCollectedCount: 0,
  });
  const [loadingPayments, setLoadingPayments] = useState(false);

  const [payStudent, setPayStudent] = useState(null);
  const [receipt, setReceipt] = useState(null);

  const switchTab = (nextTab) => {
    setTab(nextTab);
    setSearchParams(nextTab === 'collect' ? {} : { tab: nextTab });
  };

  useEffect(() => {
    const paramTab = searchParams.get('tab') || 'collect';
    if (paramTab !== tab) {
      setTab(paramTab);
    }
  }, [searchParams]);

  const fetchOverview = useCallback(async () => {
    setLoadingOverview(true);
    try {
      const { data } = await api.get('/fees/overview', {
        params: {
          search: search || undefined,
          feePaymentType: feeType || undefined,
          feeStatus: feeStatus || undefined,
        },
      });
      setOverview(data.students || []);
      if (data.summary) setFeeSummary(data.summary);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load fee overview.');
    } finally {
      setLoadingOverview(false);
    }
  }, [search, feeType, feeStatus]);

  const fetchReminders = useCallback(async () => {
    setLoadingReminders(true);
    try {
      const { data } = await api.get('/fees/reminders', {
        params: {
          reminderType: reminderTypeFilter || undefined,
          urgency: urgencyFilter || undefined,
        },
      });
      setReminders(data.reminders || []);
      setReminderSummary(data.summary || {});
    } catch {
      toast.error('Failed to load fee reminders.');
    } finally {
      setLoadingReminders(false);
    }
  }, [reminderTypeFilter, urgencyFilter]);

  const fetchPending = useCallback(async () => {
    setLoadingPending(true);
    try {
      const { data } = await api.get('/fees/pending');
      setPendingFees(data.pendingFees || []);
      setTotalPendingAmount(data.totalPendingAmount || 0);
    } catch {
      toast.error('Failed to load pending fees.');
    } finally {
      setLoadingPending(false);
    }
  }, []);

  const fetchPayments = useCallback(async () => {
    setLoadingPayments(true);
    try {
      const { data } = await api.get('/fees/payments', {
        params: {
          month: monthFilter || undefined,
          feePaymentType: feeType || undefined,
          search: search || undefined,
        },
      });
      setPayments(data.payments || []);
      setTotalCollected(data.totalAmount || 0);
      if (data.summary) setFeeSummary(data.summary);
    } catch {
      toast.error('Failed to load payment history.');
    } finally {
      setLoadingPayments(false);
    }
  }, [monthFilter, feeType, search]);

  useEffect(() => {
    fetchReminders();
  }, [fetchReminders]);

  useEffect(() => {
    if (tab === 'collect') {
      const t = setTimeout(fetchOverview, 180);
      return () => clearTimeout(t);
    } else if (tab === 'reminders') {
      fetchReminders();
    } else if (tab === 'pending') {
      fetchPending();
    } else {
      const t = setTimeout(fetchPayments, 180);
      return () => clearTimeout(t);
    }
  }, [tab, fetchOverview, fetchReminders, fetchPending, fetchPayments]);

  const openReceipt = async (paymentId) => {
    try {
      const { data } = await api.get(`/fees/receipt/${paymentId}`);
      setReceipt(data.receipt);
    } catch {
      toast.error('Unable to load receipt.');
    }
  };

  const refreshCurrentTab = () => {
    fetchReminders();
    if (tab === 'collect') fetchOverview();
    else if (tab === 'pending') fetchPending();
    else if (tab === 'history') fetchPayments();
  };

  const handleMarkReminderSent = async (studentId) => {
    try {
      const { data } = await api.post(`/fees/reminders/${studentId}/mark-sent`);
      toast.success(data.message || 'Reminder logged.');
      fetchReminders();
    } catch {
      toast.error('Failed to log reminder.');
    }
  };

  const handleQuickSameFeeRenew = async (student) => {
    setRenewingId(student._id);
    try {
      const { data } = await api.post(`/fees/quick-renew/${student._id}`, {
        paymentMethod: 'Cash',
      });
      toast.success(data.message);
      setReceipt(data.payment);
      refreshCurrentTab();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Quick renew failed.');
    } finally {
      setRenewingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-wide text-gold-400">
            Fee Collection System
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Manage subscription packages, attendance-count billing, due reminders, and receipts.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-1 rounded-xl border border-zinc-800 bg-obsidian-900 p-1 sm:inline-flex sm:flex-wrap sm:gap-0">
          <button
            onClick={() => switchTab('collect')}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition sm:px-3.5 ${
              tab === 'collect' ? 'bg-gold-500 text-obsidian-950' : 'text-zinc-400 hover:text-zinc-100'
            }`}
          >
            <CreditCard className="h-4 w-4 shrink-0" />
            <span className="truncate">Collect Fees</span>
          </button>
          <button
            onClick={() => switchTab('reminders')}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition sm:px-3.5 ${
              tab === 'reminders' ? 'bg-gold-500 text-obsidian-950' : 'text-zinc-400 hover:text-zinc-100'
            }`}
          >
            <BellRing className="h-4 w-4 shrink-0" />
            <span className="truncate">Reminders</span>
            {reminderSummary.total > 0 && (
              <span
                className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] font-bold ${
                  tab === 'reminders'
                    ? 'bg-obsidian-950 text-gold-300'
                    : 'bg-rose-500/20 text-rose-300'
                }`}
              >
                {reminderSummary.total}
              </span>
            )}
          </button>
          <button
            onClick={() => switchTab('pending')}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition sm:px-3.5 ${
              tab === 'pending' ? 'bg-gold-500 text-obsidian-950' : 'text-zinc-400 hover:text-zinc-100'
            }`}
          >
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span className="truncate">Pending Dues</span>
          </button>
          <button
            onClick={() => switchTab('history')}
            className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition sm:px-3.5 ${
              tab === 'history' ? 'bg-gold-500 text-obsidian-950' : 'text-zinc-400 hover:text-zinc-100'
            }`}
          >
            <Receipt className="h-4 w-4 shrink-0" />
            <span className="truncate">Payment History</span>
          </button>
        </div>
      </div>

      {/* Total Monthly Revenue & Total Collected Fee Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="samurai-card border-emerald-500/25 p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
            Total Monthly Revenue ({feeSummary.monthKey || getCurrentMonthKey()})
          </p>
          <p className="mt-1 font-mono text-xl font-extrabold text-emerald-400">
            {formatAED(feeSummary.totalMonthlyRevenue || 0)}
          </p>
          <p className="mt-0.5 text-[11px] text-zinc-500">
            Fees {formatAED(feeSummary.monthlyFeeCollection || 0)} + Other{' '}
            {formatAED(feeSummary.monthlyManualIncome || 0)}
          </p>
        </div>

        <div className="samurai-card border-gold-500/25 p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
            Monthly Fee Collection
          </p>
          <p className="mt-1 font-mono text-xl font-extrabold text-gold-300">
            {formatAED(feeSummary.monthlyFeeCollection || 0)}
          </p>
          <p className="mt-0.5 text-[11px] text-zinc-500">
            {feeSummary.monthlyFeeCount || 0} receipt(s) in {feeSummary.monthKey || getCurrentMonthKey()}
          </p>
        </div>

        <div className="samurai-card border-sky-500/25 p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
            Total Collected Fee (All Time)
          </p>
          <p className="mt-1 font-mono text-xl font-extrabold text-sky-400">
            {formatAED(feeSummary.totalCollectedFees || 0)}
          </p>
          <p className="mt-0.5 text-[11px] text-zinc-500">
            {feeSummary.totalCollectedCount || 0} total receipt(s) collected
          </p>
        </div>
      </div>

      {/* Quick Fee Due Reminders Strip directly under Fee Collection */}
      {tab === 'collect' && reminderSummary.total > 0 && (
        <div className="samurai-card border-amber-500/30 bg-gradient-to-r from-amber-500/10 via-obsidian-900 to-obsidian-900 p-4">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-400">
                <BellRing className="h-5 w-5" />
              </div>
              <div>
                <p className="text-sm font-bold text-zinc-100">
                  {reminderSummary.total} Fee Reminder(s) Active
                </p>
                <p className="text-xs text-zinc-400">
                  {reminderSummary.countBasedCount || 0} count-based •{' '}
                  {reminderSummary.monthlyBasedCount || 0} monthly due date • Total:{' '}
                  <span className="font-mono font-semibold text-gold-300">
                    {formatAED(reminderSummary.totalDueAmount || 0)}
                  </span>
                </p>
              </div>
            </div>
            <button
              onClick={() => switchTab('reminders')}
              className="samurai-btn-secondary py-2 text-xs text-amber-300 border-amber-500/40"
            >
              <BellRing className="h-3.5 w-3.5" />
              Open Reminders ({reminderSummary.total})
            </button>
          </div>
        </div>
      )}

      {/* Filters */}
      {(tab === 'collect' || tab === 'history') && (
        <div className="samurai-card p-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
              <input
                type="text"
                placeholder={tab === 'history' ? 'Search receipt #, name, ID...' : 'Search student...'}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="samurai-input pl-10"
              />
            </div>

            <select
              value={feeType}
              onChange={(e) => setFeeType(e.target.value)}
              className="samurai-input"
            >
              <option value="">All Package Types</option>
              {SUBSCRIPTION_PACKAGES.map((pkg) => (
                <option key={pkg.name} value={pkg.name}>
                  {pkg.label}
                </option>
              ))}
              <option value="Attendance Count Package">Attendance Count Package</option>
            </select>

            {tab === 'collect' ? (
              <select
                value={feeStatus}
                onChange={(e) => setFeeStatus(e.target.value)}
                className="samurai-input"
              >
                <option value="">All Fee Statuses</option>
                <option value="Pending">Pending / Expired</option>
                <option value="Paid">Paid</option>
              </select>
            ) : (
              <>
                <div className="flex gap-2">
                  <input
                    type="month"
                    value={monthFilter}
                    onChange={(e) => setMonthFilter(e.target.value)}
                    className="samurai-input flex-1"
                  />
                  {monthFilter ? (
                    <button
                      type="button"
                      onClick={() => setMonthFilter('')}
                      className="samurai-btn-secondary shrink-0 px-3 py-2 text-xs"
                    >
                      All Months
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setMonthFilter(getCurrentMonthKey())}
                      className="samurai-btn-secondary shrink-0 px-3 py-2 text-xs"
                    >
                      This Month
                    </button>
                  )}
                </div>
                <div className="flex items-center justify-between rounded-xl border border-gold-500/30 bg-gold-500/10 px-4 py-2">
                  <span className="text-xs text-zinc-300">
                    {monthFilter ? `Collected (${monthFilter}):` : 'Total Collected (All):'}
                  </span>
                  <span className="font-mono text-sm font-bold text-gold-300">
                    {formatAED(totalCollected)}
                  </span>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* TAB 1: COLLECT FEES */}
      {tab === 'collect' && (
        <div className="samurai-card overflow-hidden">
          {/* Mobile Card View */}
          <div className="divide-y divide-zinc-800/70 md:hidden">
            {loadingOverview ? (
              <p className="px-4 py-10 text-center text-xs text-zinc-500">
                Loading student fee profiles...
              </p>
            ) : overview.length === 0 ? (
              <p className="px-4 py-12 text-center text-sm text-zinc-500">
                No active students match your filters.
              </p>
            ) : (
              overview.map((st) => (
                <div key={st._id} className="space-y-3 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <StudentAvatar src={st.profilePhoto} name={st.studentName} size="sm" />
                      <div className="min-w-0">
                        <Link
                          to={`/students/${st._id}`}
                          className="block truncate font-semibold text-zinc-100 hover:text-gold-400"
                        >
                          {st.studentName}
                        </Link>
                        <p className="font-mono text-xs text-gold-400">{st.studentId}</p>
                      </div>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                        st.computedFeeStatus === 'Paid'
                          ? 'bg-emerald-500/15 text-emerald-400'
                          : st.computedFeeStatus === 'Expired' ||
                            st.computedFeeStatus === 'Due (1 Month)'
                          ? 'bg-rose-500/15 text-rose-400'
                          : 'bg-amber-500/15 text-amber-400'
                      }`}
                    >
                      {st.computedFeeStatus}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-2 rounded-xl border border-zinc-800/70 bg-obsidian-950/60 px-3 py-2 text-xs">
                    <div>
                      <span className="rounded-md border border-gold-500/25 bg-gold-500/10 px-2 py-0.5 font-semibold text-gold-300">
                        {st.feePaymentType}
                      </span>
                      <p className="mt-1 text-zinc-400">
                        {isSubscriptionPackage(st.feePaymentType)
                          ? `${formatAED(st.monthlyFee)}${
                              st.reminderMode !== 'date'
                                ? ` • ${st.unbilledClassesCount || 0}/${st.reminderClassCount || 8} classes`
                                : ''
                            }`
                          : `${formatAED(st.pricePerClass)}/class • ${st.unbilledClassesCount || 0}/${
                              st.reminderClassCount || 8
                            } classes`}
                      </p>
                      {st.nextDueDate && (
                        <p className="text-[11px] text-zinc-500">
                          Next Due: {formatDate(st.nextDueDate)}
                        </p>
                      )}
                    </div>
                    <div className="text-right">
                      <p className="text-[10px] uppercase text-zinc-500">Payable</p>
                      <p className="font-mono text-sm font-bold text-gold-300">
                        {formatAED(st.payableAmount)}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2">
                    {isSubscriptionPackage(st.feePaymentType) && (
                      <button
                        onClick={() => handleQuickSameFeeRenew(st)}
                        disabled={renewingId === st._id}
                        className="samurai-btn-secondary flex-1 py-2 text-xs"
                      >
                        <RotateCw
                          className={`h-3.5 w-3.5 ${renewingId === st._id ? 'animate-spin' : ''}`}
                        />
                        Same Fee
                      </button>
                    )}
                    <button
                      onClick={() => setPayStudent(st)}
                      className="samurai-btn-primary flex-1 py-2 text-xs"
                    >
                      <Wallet className="h-3.5 w-3.5" />
                      Collect Fee
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Tablet & Desktop Table */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-zinc-800 bg-obsidian-950/60 text-xs uppercase tracking-wider text-zinc-400">
                <tr>
                  <th className="px-5 py-3.5">Student</th>
                  <th className="px-4 py-3.5">Package Method</th>
                  <th className="px-4 py-3.5">Rate / Classes</th>
                  <th className="px-4 py-3.5">Due / Status</th>
                  <th className="px-4 py-3.5 text-right">Payable Now</th>
                  <th className="px-5 py-3.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/70">
                {loadingOverview ? (
                  <tr>
                    <td colSpan="6" className="px-5 py-10 text-center text-xs text-zinc-500">
                      Loading student fee profiles...
                    </td>
                  </tr>
                ) : overview.length === 0 ? (
                  <tr>
                    <td colSpan="6" className="px-5 py-12 text-center text-sm text-zinc-500">
                      No active students match your filters.
                    </td>
                  </tr>
                ) : (
                  overview.map((st) => (
                    <tr key={st._id} className="hover:bg-obsidian-800/40">
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          <StudentAvatar src={st.profilePhoto} name={st.studentName} size="sm" />
                          <div>
                            <Link
                              to={`/students/${st._id}`}
                              className="font-semibold text-zinc-100 hover:text-gold-400"
                            >
                              {st.studentName}
                            </Link>
                            <p className="font-mono text-xs text-gold-400">{st.studentId}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-xs">
                        <span className="rounded-md border border-gold-500/25 bg-gold-500/10 px-2 py-0.5 font-semibold text-gold-300">
                          {st.feePaymentType}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 text-xs">
                        {isSubscriptionPackage(st.feePaymentType) ? (
                          <div>
                            <span className="font-mono text-zinc-200">
                              {formatAED(st.monthlyFee)}
                            </span>
                            {st.reminderMode !== 'date' && (
                              <p className="text-[11px] text-zinc-400">
                                {st.unbilledClassesCount || 0} / {st.reminderClassCount || 8} classes
                              </p>
                            )}
                          </div>
                        ) : (
                          <div>
                            <p className="font-mono text-zinc-200">
                              {formatAED(st.pricePerClass)} / class
                            </p>
                            <p className="text-[11px] text-zinc-400">
                              {st.unbilledClassesCount || 0} / {st.reminderClassCount || 8} classes (1 Month)
                            </p>
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-xs">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 font-semibold ${
                            st.computedFeeStatus === 'Paid'
                              ? 'bg-emerald-500/15 text-emerald-400'
                              : st.computedFeeStatus === 'Expired' ||
                                st.computedFeeStatus === 'Due (1 Month)'
                              ? 'bg-rose-500/15 text-rose-400'
                              : 'bg-amber-500/15 text-amber-400'
                          }`}
                        >
                          {st.computedFeeStatus}
                        </span>
                        {st.nextDueDate && (
                          <p className="mt-1 text-[11px] text-zinc-500">
                            Next Due: {formatDate(st.nextDueDate)}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono font-bold text-gold-300">
                        {formatAED(st.payableAmount)}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <div className="inline-flex items-center gap-2">
                          {isSubscriptionPackage(st.feePaymentType) && (
                            <button
                              onClick={() => handleQuickSameFeeRenew(st)}
                              disabled={renewingId === st._id}
                              className="samurai-btn-secondary py-1.5 text-xs"
                              title={`Renew ${formatAED(st.monthlyFee)} with 1 click`}
                            >
                              <RotateCw className={`h-3.5 w-3.5 ${renewingId === st._id ? 'animate-spin' : ''}`} />
                              Same Fee Renew
                            </button>
                          )}
                          <button
                            onClick={() => setPayStudent(st)}
                            className="samurai-btn-primary py-1.5 text-xs"
                          >
                            <Wallet className="h-3.5 w-3.5" />
                            Collect Fee
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB: FEE REMINDERS (COUNT-BASED & MONTHLY DUE DATE) */}
      {tab === 'reminders' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="samurai-card p-4">
              <p className="text-[11px] uppercase tracking-wider text-zinc-400">Due Now / Overdue</p>
              <p className="mt-1 font-mono text-xl font-bold text-rose-400">
                {reminderSummary.dueNowCount || 0}
              </p>
            </div>
            <div className="samurai-card p-4">
              <p className="text-[11px] uppercase tracking-wider text-zinc-400">Upcoming Due</p>
              <p className="mt-1 font-mono text-xl font-bold text-amber-400">
                {reminderSummary.upcomingCount || 0}
              </p>
            </div>
            <div className="samurai-card p-4">
              <p className="text-[11px] uppercase tracking-wider text-zinc-400">Count-Based</p>
              <p className="mt-1 font-mono text-xl font-bold text-sky-400">
                {reminderSummary.countBasedCount || 0}
              </p>
            </div>
            <div className="samurai-card p-4">
              <p className="text-[11px] uppercase tracking-wider text-zinc-400">Monthly / Pkg</p>
              <p className="mt-1 font-mono text-xl font-bold text-gold-400">
                {reminderSummary.monthlyBasedCount || 0}
              </p>
            </div>
          </div>

          <div className="samurai-card p-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <select
                value={reminderTypeFilter}
                onChange={(e) => setReminderTypeFilter(e.target.value)}
                className="samurai-input"
              >
                <option value="">All Reminder Types (Count & Monthly)</option>
                <option value="count">Attendance Count Based</option>
                <option value="monthly">Monthly / Subscription Due Date</option>
              </select>

              <select
                value={urgencyFilter}
                onChange={(e) => setUrgencyFilter(e.target.value)}
                className="samurai-input"
              >
                <option value="">All Urgencies</option>
                <option value="due">Due Now / Overdue</option>
                <option value="upcoming">Upcoming Soon</option>
              </select>

              <div className="flex items-center justify-between rounded-xl border border-gold-500/30 bg-gold-500/10 px-4 py-2 text-xs">
                <span className="text-zinc-300">Total Reminder Amount:</span>
                <span className="font-mono font-bold text-gold-300">
                  {formatAED(reminderSummary.totalDueAmount || 0)}
                </span>
              </div>
            </div>
          </div>

          <div className="samurai-card overflow-hidden">
            {/* Mobile Card View */}
            <div className="divide-y divide-zinc-800/70 md:hidden">
              {loadingReminders ? (
                <p className="px-4 py-10 text-center text-xs text-zinc-500">
                  Checking fee due reminders...
                </p>
              ) : reminders.length === 0 ? (
                <p className="px-4 py-12 text-center text-sm text-emerald-400">
                  No fee due reminders at this time.
                </p>
              ) : (
                reminders.map((rem) => (
                  <div key={rem._id} className="space-y-3 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <StudentAvatar src={rem.profilePhoto} name={rem.studentName} size="sm" />
                        <div className="min-w-0">
                          <Link
                            to={`/students/${rem._id}`}
                            className="block truncate font-semibold text-zinc-100 hover:text-gold-400"
                          >
                            {rem.studentName}
                          </Link>
                          <p className="font-mono text-xs text-gold-400">{rem.studentId}</p>
                          <p className="text-[11px] text-zinc-500">{rem.phoneNumber}</p>
                        </div>
                      </div>
                      <p className="shrink-0 font-mono text-sm font-bold text-gold-300">
                        {formatAED(rem.amountDue)}
                      </p>
                    </div>

                    <div className="space-y-1 rounded-xl border border-zinc-800/70 bg-obsidian-950/60 p-3 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="rounded-md border border-gold-500/25 bg-gold-500/10 px-2 py-0.5 font-semibold text-gold-300">
                          {rem.feePaymentType}
                        </span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 font-semibold ${
                            rem.urgency === 'due'
                              ? 'bg-rose-500/15 text-rose-400'
                              : 'bg-amber-500/15 text-amber-400'
                          }`}
                        >
                          {rem.reason}
                        </span>
                      </div>
                      <p className="text-zinc-400">
                        {rem.reminderCategory === 'count'
                          ? `Threshold: Every ${rem.reminderClassCount} classes (1 Month)`
                          : rem.nextDueDate
                          ? `Due Date: ${formatDate(rem.nextDueDate)}`
                          : 'First payment due'}
                      </p>
                      {rem.lastReminderSentAt && (
                        <p className="text-[11px] text-emerald-400">
                          Reminded: {formatDate(rem.lastReminderSentAt)}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <a
                        href={buildWhatsAppReminderUrl(rem)}
                        target="_blank"
                        rel="noreferrer"
                        onClick={() => handleMarkReminderSent(rem._id)}
                        className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3 py-2 text-xs font-semibold text-emerald-400"
                      >
                        <MessageCircle className="h-3.5 w-3.5" />
                        WhatsApp
                      </a>
                      <button
                        onClick={() => handleMarkReminderSent(rem._id)}
                        className="inline-flex items-center justify-center rounded-xl border border-zinc-700 bg-obsidian-950 px-3 py-2 text-xs text-zinc-300"
                        title="Mark Reminder Sent"
                      >
                        <Check className="h-4 w-4" />
                      </button>
                      {isSubscriptionPackage(rem.feePaymentType) && (
                        <button
                          onClick={() => handleQuickSameFeeRenew(rem)}
                          disabled={renewingId === rem._id}
                          className="samurai-btn-secondary flex-1 py-2 text-xs"
                        >
                          <RotateCw
                            className={`h-3.5 w-3.5 ${renewingId === rem._id ? 'animate-spin' : ''}`}
                          />
                          Same Fee
                        </button>
                      )}
                      <button
                        onClick={() => setPayStudent(rem)}
                        className="samurai-btn-primary flex-1 py-2 text-xs"
                      >
                        Collect
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Tablet & Desktop Table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-zinc-800 bg-obsidian-950/60 text-xs uppercase tracking-wider text-zinc-400">
                  <tr>
                    <th className="px-5 py-3.5">Student</th>
                    <th className="px-4 py-3.5">Package & Rule</th>
                    <th className="px-4 py-3.5">Reminder Alert</th>
                    <th className="px-4 py-3.5 text-right">Amount Due</th>
                    <th className="px-5 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/70">
                  {loadingReminders ? (
                    <tr>
                      <td colSpan="5" className="px-5 py-10 text-center text-xs text-zinc-500">
                        Checking fee due reminders...
                      </td>
                    </tr>
                  ) : reminders.length === 0 ? (
                    <tr>
                      <td colSpan="5" className="px-5 py-12 text-center text-sm text-emerald-400">
                        No fee due reminders at this time.
                      </td>
                    </tr>
                  ) : (
                    reminders.map((rem) => (
                      <tr key={rem._id} className="hover:bg-obsidian-800/40">
                        <td className="px-5 py-3.5">
                          <div className="flex items-center gap-3">
                            <StudentAvatar src={rem.profilePhoto} name={rem.studentName} size="sm" />
                            <div>
                              <Link
                                to={`/students/${rem._id}`}
                                className="font-semibold text-zinc-100 hover:text-gold-400"
                              >
                                {rem.studentName}
                              </Link>
                              <p className="font-mono text-xs text-gold-400">{rem.studentId}</p>
                              <p className="text-[11px] text-zinc-500">{rem.phoneNumber}</p>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3.5 text-xs">
                          <span className="rounded-md border border-gold-500/25 bg-gold-500/10 px-2 py-0.5 font-semibold text-gold-300">
                            {rem.feePaymentType}
                          </span>
                          <p className="mt-1 text-zinc-400">
                            {rem.reminderCategory === 'count'
                              ? `Threshold: Every ${rem.reminderClassCount} classes (1 Month)`
                              : rem.nextDueDate
                              ? `Due Date: ${formatDate(rem.nextDueDate)}`
                              : 'First payment due'}
                          </p>
                          {rem.reminderCategory === 'count' && rem.nextDueDate && (
                            <p className="text-[11px] text-zinc-500">
                              1-Month Due: {formatDate(rem.nextDueDate)}
                            </p>
                          )}
                        </td>
                        <td className="px-4 py-3.5 text-xs">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 font-semibold ${
                              rem.urgency === 'due'
                                ? 'bg-rose-500/15 text-rose-400'
                                : 'bg-amber-500/15 text-amber-400'
                            }`}
                          >
                            {rem.reason}
                          </span>
                          {rem.lastReminderSentAt && (
                            <p className="mt-1 text-[11px] text-emerald-400">
                              Reminded: {formatDate(rem.lastReminderSentAt)}
                            </p>
                          )}
                        </td>
                        <td className="px-4 py-3.5 text-right font-mono font-bold text-gold-300">
                          {formatAED(rem.amountDue)}
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                            <a
                              href={buildWhatsAppReminderUrl(rem)}
                              target="_blank"
                              rel="noreferrer"
                              onClick={() => handleMarkReminderSent(rem._id)}
                              className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-1.5 text-xs font-semibold text-emerald-400 hover:bg-emerald-500/20"
                              title="Send WhatsApp Reminder"
                            >
                              <MessageCircle className="h-3.5 w-3.5" />
                              WhatsApp
                            </a>
                            <button
                              onClick={() => handleMarkReminderSent(rem._id)}
                              className="rounded-lg border border-zinc-700 bg-obsidian-950 p-1.5 text-zinc-300 hover:border-gold-500/40 hover:text-gold-300"
                              title="Mark Reminder Sent"
                            >
                              <Check className="h-3.5 w-3.5" />
                            </button>
                            {isSubscriptionPackage(rem.feePaymentType) && (
                              <button
                                onClick={() => handleQuickSameFeeRenew(rem)}
                                disabled={renewingId === rem._id}
                                className="samurai-btn-secondary py-1.5 text-xs"
                                title="1-Click Same Fee Monthly Renewal"
                              >
                                <RotateCw className={`h-3.5 w-3.5 ${renewingId === rem._id ? 'animate-spin' : ''}`} />
                                Same Fee
                              </button>
                            )}
                            <button
                              onClick={() => setPayStudent(rem)}
                              className="samurai-btn-primary py-1.5 text-xs"
                            >
                              Collect
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: PENDING DUES */}
      {tab === 'pending' && (
        <div className="space-y-4">
          <div className="flex flex-col justify-between gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 sm:flex-row sm:items-center sm:p-5">
            <div className="flex items-center gap-3">
              <Clock className="h-6 w-6 shrink-0 text-amber-400" />
              <div>
                <p className="text-xs font-semibold uppercase tracking-wider text-amber-300">
                  Total Pending Academy Fees
                </p>
                <p className="text-xs text-zinc-300">
                  {pendingFees.length} student(s) require fee settlement
                </p>
              </div>
            </div>
            <p className="font-mono text-2xl font-extrabold text-amber-300">
              {formatAED(totalPendingAmount)}
            </p>
          </div>

          <div className="samurai-card overflow-hidden">
            {/* Mobile Card View */}
            <div className="divide-y divide-zinc-800/70 md:hidden">
              {loadingPending ? (
                <p className="px-4 py-10 text-center text-xs text-zinc-500">
                  Checking pending fees...
                </p>
              ) : pendingFees.length === 0 ? (
                <p className="px-4 py-12 text-center text-sm text-emerald-400">
                  All active student fees are up to date!
                </p>
              ) : (
                pendingFees.map((item) => (
                  <div key={item._id} className="space-y-3 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <Link
                          to={`/students/${item._id}`}
                          className="block truncate font-semibold text-zinc-100 hover:text-gold-400"
                        >
                          {item.studentName}
                        </Link>
                        <p className="font-mono text-xs text-gold-400">{item.studentId}</p>
                        <p className="text-xs text-zinc-400">{item.phoneNumber}</p>
                      </div>
                      <p className="shrink-0 font-mono text-sm font-bold text-amber-300">
                        {formatAED(item.pendingAmount)}
                      </p>
                    </div>
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="text-zinc-300">{item.feePaymentType}</span>
                      <span className="rounded-full bg-amber-500/15 px-2.5 py-0.5 font-semibold text-amber-300">
                        {item.statusLabel}
                      </span>
                    </div>
                    {item.nextDueDate && (
                      <p className="text-[11px] text-zinc-500">
                        Due: {formatDate(item.nextDueDate)}
                      </p>
                    )}
                    <button
                      onClick={() =>
                        setPayStudent({
                          _id: item._id,
                          studentId: item.studentId,
                          studentName: item.studentName,
                          feePaymentType: item.feePaymentType,
                          monthlyFee: item.pendingAmount,
                          pricePerClass: item.pricePerClass,
                        })
                      }
                      className="samurai-btn-primary w-full py-2 text-xs"
                    >
                      Collect Fee
                    </button>
                  </div>
                ))
              )}
            </div>

            {/* Tablet & Desktop Table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-zinc-800 bg-obsidian-950/60 text-xs uppercase tracking-wider text-zinc-400">
                  <tr>
                    <th className="px-5 py-3.5">Student</th>
                    <th className="px-4 py-3.5">Contact</th>
                    <th className="px-4 py-3.5">Package</th>
                    <th className="px-4 py-3.5">Due Status</th>
                    <th className="px-4 py-3.5 text-right">Pending Amount</th>
                    <th className="px-5 py-3.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/70">
                  {loadingPending ? (
                    <tr>
                      <td colSpan="6" className="px-5 py-10 text-center text-xs text-zinc-500">
                        Checking pending fees...
                      </td>
                    </tr>
                  ) : pendingFees.length === 0 ? (
                    <tr>
                      <td colSpan="6" className="px-5 py-12 text-center text-sm text-emerald-400">
                        All active student fees are up to date!
                      </td>
                    </tr>
                  ) : (
                    pendingFees.map((item) => (
                      <tr key={item._id} className="hover:bg-obsidian-800/40">
                        <td className="px-5 py-3.5">
                          <Link
                            to={`/students/${item._id}`}
                            className="font-semibold text-zinc-100 hover:text-gold-400"
                          >
                            {item.studentName}
                          </Link>
                          <p className="font-mono text-xs text-gold-400">{item.studentId}</p>
                        </td>
                        <td className="px-4 py-3.5 text-xs text-zinc-300">
                          <p>{item.phoneNumber}</p>
                        </td>
                        <td className="px-4 py-3.5 text-xs text-zinc-300">
                          {item.feePaymentType}
                        </td>
                        <td className="px-4 py-3.5 text-xs">
                          <span className="rounded-full bg-amber-500/15 px-2.5 py-0.5 font-semibold text-amber-300">
                            {item.statusLabel}
                          </span>
                          {item.nextDueDate && (
                            <p className="mt-1 text-[11px] text-zinc-500">
                              Due: {formatDate(item.nextDueDate)}
                            </p>
                          )}
                        </td>
                        <td className="px-4 py-3.5 text-right font-mono font-bold text-amber-300">
                          {formatAED(item.pendingAmount)}
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <button
                            onClick={() =>
                              setPayStudent({
                                _id: item._id,
                                studentId: item.studentId,
                                studentName: item.studentName,
                                feePaymentType: item.feePaymentType,
                                monthlyFee: item.pendingAmount,
                                pricePerClass: item.pricePerClass,
                              })
                            }
                            className="samurai-btn-primary py-1.5 text-xs"
                          >
                            Collect
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: PAYMENT HISTORY */}
      {tab === 'history' && (
        <div className="samurai-card overflow-hidden">
          {/* Mobile Card View */}
          <div className="divide-y divide-zinc-800/70 md:hidden">
            {loadingPayments ? (
              <p className="px-4 py-10 text-center text-xs text-zinc-500">Loading payments...</p>
            ) : payments.length === 0 ? (
              <p className="px-4 py-12 text-center text-sm text-zinc-500">
                No payment records found for the selected filter.
              </p>
            ) : (
              payments.map((pay) => (
                <div key={pay._id} className="space-y-2.5 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-mono text-xs font-bold text-gold-300">
                        {pay.receiptNumber}
                      </p>
                      <p className="truncate font-semibold text-zinc-100">{pay.studentName}</p>
                      <p className="font-mono text-xs text-zinc-400">{pay.studentId}</p>
                    </div>
                    <p className="shrink-0 font-mono text-sm font-bold text-emerald-400">
                      {formatAED(pay.amount)}
                    </p>
                  </div>
                  <div className="flex items-center justify-between gap-2 text-xs text-zinc-400">
                    <span>
                      {pay.feePaymentType} • {pay.paymentMethod}
                    </span>
                    <span>{formatDate(pay.paymentDate)}</span>
                  </div>
                  <button
                    onClick={() => openReceipt(pay._id)}
                    className="samurai-btn-secondary w-full py-2 text-xs"
                  >
                    <Receipt className="h-3.5 w-3.5" />
                    View Receipt
                  </button>
                </div>
              ))
            )}
          </div>

          {/* Tablet & Desktop Table */}
          <div className="hidden overflow-x-auto md:block">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-zinc-800 bg-obsidian-950/60 text-xs uppercase tracking-wider text-zinc-400">
                <tr>
                  <th className="px-5 py-3.5">Receipt #</th>
                  <th className="px-4 py-3.5">Student</th>
                  <th className="px-4 py-3.5">Package & Details</th>
                  <th className="px-4 py-3.5">Date & Method</th>
                  <th className="px-4 py-3.5 text-right">Amount</th>
                  <th className="px-5 py-3.5 text-right">Receipt</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800/70">
                {loadingPayments ? (
                  <tr>
                    <td colSpan="6" className="px-5 py-10 text-center text-xs text-zinc-500">
                      Loading payments...
                    </td>
                  </tr>
                ) : payments.length === 0 ? (
                  <tr>
                    <td colSpan="6" className="px-5 py-12 text-center text-sm text-zinc-500">
                      No payment records found for the selected filter.
                    </td>
                  </tr>
                ) : (
                  payments.map((pay) => (
                    <tr key={pay._id} className="hover:bg-obsidian-800/40">
                      <td className="px-5 py-3.5 font-mono text-xs font-bold text-gold-300">
                        {pay.receiptNumber}
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="font-semibold text-zinc-100">{pay.studentName}</p>
                        <p className="font-mono text-xs text-zinc-400">{pay.studentId}</p>
                      </td>
                      <td className="px-4 py-3.5 text-xs">
                        <p className="text-zinc-200">{pay.feePaymentType}</p>
                        {pay.feePaymentType === 'Attendance Count Package' ? (
                          <p className="text-zinc-500">
                            {pay.attendedClassesCount} class(es) × {formatAED(pay.pricePerClass)}
                          </p>
                        ) : (
                          <p className="text-zinc-500">
                            Next Due: {formatDate(pay.nextDueDate)}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-zinc-300">
                        <p>{formatDate(pay.paymentDate)}</p>
                        <p className="text-zinc-500">{pay.paymentMethod}</p>
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono font-bold text-emerald-400">
                        {formatAED(pay.amount)}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <button
                          onClick={() => openReceipt(pay._id)}
                          className="samurai-btn-secondary py-1.5 text-xs"
                        >
                          <Receipt className="h-3.5 w-3.5" />
                          View
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <CollectPaymentModal
        open={Boolean(payStudent)}
        student={payStudent}
        onClose={() => setPayStudent(null)}
        onSuccess={(rcp) => {
          setReceipt(rcp);
          refreshCurrentTab();
        }}
      />

      <ReceiptModal receipt={receipt} onClose={() => setReceipt(null)} />
    </div>
  );
}
