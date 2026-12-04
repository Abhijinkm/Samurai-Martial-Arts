import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CreditCard,
  AlertTriangle,
  Receipt,
  Search,
  Wallet,
  Clock,
} from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../api/client';
import StudentAvatar from '../components/StudentAvatar';
import CollectPaymentModal from '../components/CollectPaymentModal';
import ReceiptModal from '../components/ReceiptModal';
import {
  SUBSCRIPTION_PACKAGES,
  formatAED,
  formatDate,
  getCurrentMonthKey,
  isSubscriptionPackage,
} from '../utils/formatters';

export default function FeesPage() {
  const [tab, setTab] = useState('collect');

  // Overview state
  const [overview, setOverview] = useState([]);
  const [search, setSearch] = useState('');
  const [feeType, setFeeType] = useState('');
  const [feeStatus, setFeeStatus] = useState('');
  const [loadingOverview, setLoadingOverview] = useState(true);

  // Pending state
  const [pendingFees, setPendingFees] = useState([]);
  const [totalPendingAmount, setTotalPendingAmount] = useState(0);
  const [loadingPending, setLoadingPending] = useState(false);

  // Payment history state
  const [payments, setPayments] = useState([]);
  const [monthFilter, setMonthFilter] = useState(getCurrentMonthKey());
  const [totalCollected, setTotalCollected] = useState(0);
  const [loadingPayments, setLoadingPayments] = useState(false);

  const [payStudent, setPayStudent] = useState(null);
  const [receipt, setReceipt] = useState(null);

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
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load fee overview.');
    } finally {
      setLoadingOverview(false);
    }
  }, [search, feeType, feeStatus]);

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
    } catch {
      toast.error('Failed to load payment history.');
    } finally {
      setLoadingPayments(false);
    }
  }, [monthFilter, feeType, search]);

  useEffect(() => {
    if (tab === 'collect') {
      const t = setTimeout(fetchOverview, 180);
      return () => clearTimeout(t);
    } else if (tab === 'pending') {
      fetchPending();
    } else {
      const t = setTimeout(fetchPayments, 180);
      return () => clearTimeout(t);
    }
  }, [tab, fetchOverview, fetchPending, fetchPayments]);

  const openReceipt = async (paymentId) => {
    try {
      const { data } = await api.get(`/fees/receipt/${paymentId}`);
      setReceipt(data.receipt);
    } catch {
      toast.error('Unable to load receipt.');
    }
  };

  const refreshCurrentTab = () => {
    if (tab === 'collect') fetchOverview();
    else if (tab === 'pending') fetchPending();
    else fetchPayments();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-wide text-gold-400">
            Fee Collection System
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Manage Monthly Package subscriptions, Attendance Count billing, receipts, and dues.
          </p>
        </div>

        <div className="inline-flex flex-wrap rounded-xl border border-zinc-800 bg-obsidian-900 p-1">
          <button
            onClick={() => setTab('collect')}
            className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
              tab === 'collect' ? 'bg-gold-500 text-obsidian-950' : 'text-zinc-400 hover:text-zinc-100'
            }`}
          >
            <CreditCard className="h-4 w-4" />
            Collect Fees
          </button>
          <button
            onClick={() => setTab('pending')}
            className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
              tab === 'pending' ? 'bg-gold-500 text-obsidian-950' : 'text-zinc-400 hover:text-zinc-100'
            }`}
          >
            <AlertTriangle className="h-4 w-4" />
            Pending Dues
          </button>
          <button
            onClick={() => setTab('history')}
            className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
              tab === 'history' ? 'bg-gold-500 text-obsidian-950' : 'text-zinc-400 hover:text-zinc-100'
            }`}
          >
            <Receipt className="h-4 w-4" />
            Payment History
          </button>
        </div>
      </div>

      {/* Filters */}
      {tab !== 'pending' && (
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
                <input
                  type="month"
                  value={monthFilter}
                  onChange={(e) => setMonthFilter(e.target.value)}
                  className="samurai-input"
                />
                <div className="flex items-center justify-between rounded-xl border border-gold-500/30 bg-gold-500/10 px-4 py-2">
                  <span className="text-xs text-zinc-300">Filtered Income:</span>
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
          <div className="overflow-x-auto">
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
                          <span className="font-mono text-zinc-200">
                            {formatAED(st.monthlyFee)}
                          </span>
                        ) : (
                          <div>
                            <p className="font-mono text-zinc-200">
                              {formatAED(st.pricePerClass)} / class
                            </p>
                            <p className="text-zinc-400">
                              {st.unbilledClassesCount} unbilled class(es)
                            </p>
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-xs">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 font-semibold ${
                            st.computedFeeStatus === 'Paid'
                              ? 'bg-emerald-500/15 text-emerald-400'
                              : st.computedFeeStatus === 'Expired'
                              ? 'bg-rose-500/15 text-rose-400'
                              : 'bg-amber-500/15 text-amber-400'
                          }`}
                        >
                          {st.computedFeeStatus}
                        </span>
                        {st.nextDueDate && isSubscriptionPackage(st.feePaymentType) && (
                          <p className="mt-1 text-[11px] text-zinc-500">
                            Next Due: {formatDate(st.nextDueDate)}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-right font-mono font-bold text-gold-300">
                        {formatAED(st.payableAmount)}
                      </td>
                      <td className="px-5 py-3.5 text-right">
                        <button
                          onClick={() => setPayStudent(st)}
                          className="samurai-btn-primary py-1.5 text-xs"
                        >
                          <Wallet className="h-3.5 w-3.5" />
                          Collect Fee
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

      {/* TAB 2: PENDING DUES */}
      {tab === 'pending' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between rounded-2xl border border-amber-500/30 bg-amber-500/10 p-5">
            <div className="flex items-center gap-3">
              <Clock className="h-6 w-6 text-amber-400" />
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
            <div className="overflow-x-auto">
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
                          <p className="text-zinc-500">Parent: {item.parentContactNumber}</p>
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
          <div className="overflow-x-auto">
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
