import { useEffect, useState } from 'react';
import { X, CreditCard, Calculator, Calendar } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../api/client';
import {
  formatAED,
  getPackageMonths,
  getTodayDateKey,
  isSubscriptionPackage,
} from '../utils/formatters';

const addMonthsISO = (dateStr, months = 1) => {
  const dt = new Date(`${dateStr || getTodayDateKey()}T00:00:00.000Z`);
  dt.setUTCMonth(dt.getUTCMonth() + months);
  return dt.toISOString().slice(0, 10);
};

export default function CollectPaymentModal({ student, open, onClose, onSuccess }) {
  const [paymentDate, setPaymentDate] = useState(getTodayDateKey());
  const [nextDueDate, setNextDueDate] = useState(addMonthsISO(getTodayDateKey(), 1));
  const [paymentMethod, setPaymentMethod] = useState('Cash');
  const [amount, setAmount] = useState('');
  const [pricePerClass, setPricePerClass] = useState('');
  const [unbilledInfo, setUnbilledInfo] = useState(null);
  const [loadingInfo, setLoadingInfo] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (!open || !student) return;
    const pkgMonths = getPackageMonths(student.feePaymentType);
    const today = getTodayDateKey();
    setPaymentDate(today);
    setNextDueDate(addMonthsISO(today, pkgMonths));
    setPaymentMethod('Cash');
    setNotes('');

    if (isSubscriptionPackage(student.feePaymentType)) {
      setAmount(String(student.monthlyFee || 0));
      setUnbilledInfo(null);
    } else {
      const defaultRate = student.pricePerClass || student.monthlyFee || 0;
      setPricePerClass(String(defaultRate));
      setLoadingInfo(true);
      api
        .get(`/fees/unbilled/${student._id}`)
        .then(({ data }) => {
          setUnbilledInfo(data);
          const count = data.attendedClassesCount || 0;
          const rate = data.pricePerClass || defaultRate;
          setPricePerClass(String(rate));
          setAmount(String(count > 0 ? count * rate : student.monthlyFee || 0));
        })
        .catch(() => {
          toast.error('Failed to fetch unbilled attendance count.');
        })
        .finally(() => setLoadingInfo(false));
    }
  }, [open, student]);

  if (!open || !student) return null;

  const isMonthly = isSubscriptionPackage(student.feePaymentType);
  const pkgMonths = getPackageMonths(student.feePaymentType);
  const classesCount = unbilledInfo?.attendedClassesCount || 0;

  const handlePricePerClassChange = (val) => {
    setPricePerClass(val);
    const numRate = Number(val || 0);
    setAmount(String(classesCount * numRate));
  };

  const handlePaymentDateChange = (val) => {
    setPaymentDate(val);
    setNextDueDate(addMonthsISO(val, isMonthly ? pkgMonths : 1));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const payload = {
        studentId: student._id,
        paymentDate,
        nextDueDate,
        paymentMethod,
        amount: Number(amount),
        notes,
      };
      if (isMonthly) {
        payload.billingMonth = paymentDate.slice(0, 7);
      } else {
        payload.pricePerClass = Number(pricePerClass);
      }

      const { data } = await api.post('/fees/collect', payload);
      toast.success(data.message || 'Payment collected!');

      // Fetch full receipt details for instant modal display
      const receiptRes = await api.get(`/fees/receipt/${data.payment._id}`);
      onSuccess(receiptRes.data.receipt);
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to record payment.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/75 p-3 backdrop-blur-sm sm:items-center sm:p-4">
      <div className="samurai-card my-auto max-h-[92dvh] w-full max-w-lg overflow-y-auto p-5 animate-fade-up sm:p-6">
        <div className="flex items-center justify-between border-b border-zinc-800 pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gold-500/15 text-gold-400">
              <CreditCard className="h-5 w-5" />
            </div>
            <div>
              <h3 className="font-display text-lg font-bold text-zinc-100">Collect Fee Payment</h3>
              <p className="text-xs text-zinc-400">
                {student.studentName} ({student.studentId})
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-zinc-400 hover:bg-obsidian-800 hover:text-zinc-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div className="rounded-xl border border-gold-500/25 bg-gold-500/5 px-4 py-3 text-xs">
            <span className="text-zinc-400">Package Type: </span>
            <span className="font-bold text-gold-300">{student.feePaymentType}</span>
          </div>

          {!isMonthly && (
            <div className="rounded-xl border border-zinc-800 bg-obsidian-950/70 p-4">
              <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-gold-400">
                <Calculator className="h-4 w-4" />
                Attendance Count Breakdown
              </div>
              {loadingInfo ? (
                <p className="text-xs text-zinc-400">Counting attended classes...</p>
              ) : (
                <div className="grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <p className="text-xs text-zinc-400">Unbilled Classes Attended</p>
                    <p className="font-mono text-lg font-bold text-zinc-100">{classesCount}</p>
                  </div>
                  <div>
                    <p className="text-xs text-zinc-400">Calculated Total</p>
                    <p className="font-mono text-lg font-bold text-gold-400">
                      {formatAED(classesCount * Number(pricePerClass || 0))}
                    </p>
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="samurai-label">Payment Date</label>
              <input
                type="date"
                required
                value={paymentDate}
                onChange={(e) => handlePaymentDateChange(e.target.value)}
                className="samurai-input"
              />
            </div>

            <div>
              <label className="samurai-label">
                {isMonthly ? 'Next Due Date' : 'Next Cycle Due (1 Month)'}
              </label>
              <input
                type="date"
                required
                value={nextDueDate}
                onChange={(e) => setNextDueDate(e.target.value)}
                className="samurai-input"
              />
            </div>
          </div>

          {!isMonthly && (
            <div>
              <label className="samurai-label">Price Per Class (AED)</label>
              <input
                type="number"
                min="0"
                step="0.01"
                required
                value={pricePerClass}
                onChange={(e) => handlePricePerClassChange(e.target.value)}
                className="samurai-input"
              />
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="samurai-label">Amount (AED)</label>
              <input
                type="number"
                min="1"
                step="0.01"
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="samurai-input font-mono font-bold text-gold-300"
              />
            </div>
            <div>
              <label className="samurai-label">Payment Method</label>
              <select
                value={paymentMethod}
                onChange={(e) => setPaymentMethod(e.target.value)}
                className="samurai-input"
              >
                <option value="Cash">Cash</option>
                <option value="Card">Card</option>
                <option value="Bank Transfer">Bank Transfer</option>
                <option value="Online Transfer">Online Transfer</option>
              </select>
            </div>
          </div>

          <div>
            <label className="samurai-label">Notes (Optional)</label>
            <input
              type="text"
              placeholder="e.g., December renewal, sibling discount..."
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="samurai-input"
            />
          </div>

          <div className="flex items-center justify-end gap-3 pt-2">
            <button type="button" onClick={onClose} className="samurai-btn-secondary">
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting || (!isMonthly && classesCount === 0 && Number(amount || 0) <= 0)}
              className="samurai-btn-primary"
            >
              <Calendar className="h-4 w-4" />
              {submitting ? 'Processing...' : 'Confirm & Generate Receipt'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
