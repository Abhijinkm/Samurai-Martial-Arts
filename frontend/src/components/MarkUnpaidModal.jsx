import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, X } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../api/client';
import { formatAED } from '../utils/formatters';

const QUICK_REASONS = [
  'Wrong student selected',
  'Payment not received',
  'Duplicate entry',
  'Incorrect amount',
];

export default function MarkUnpaidModal({ payment, onClose, onSuccess }) {
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (payment) {
      setReason('');
    }
  }, [payment]);

  if (!payment) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    const trimmed = reason.trim();
    if (!trimmed) {
      toast.error('Please enter a reason.');
      return;
    }

    setSaving(true);
    try {
      const { data } = await api.put(`/fees/payments/${payment._id}/unpaid`, {
        reason: trimmed,
      });
      toast.success(
        data.message || `Receipt ${payment.receiptNumber} marked as Unpaid.`,
        { duration: 4000 }
      );
      onSuccess?.(data, trimmed);
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to mark payment as unpaid.');
    } finally {
      setSaving(false);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/75 p-3 backdrop-blur-sm sm:p-4">
      <div className="samurai-card my-auto w-full max-w-md p-4 sm:p-6 animate-fade-up">
        <div className="flex items-start justify-between gap-3 border-b border-zinc-800 pb-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-rose-500/15 text-rose-400">
              <AlertTriangle className="h-4 w-4" />
            </div>
            <div>
              <h3 className="font-display text-base font-bold text-zinc-100 sm:text-lg">
                Mark Payment as Unpaid
              </h3>
              <p className="font-mono text-xs text-zinc-400">
                {payment.receiptNumber} • {formatAED(payment.amount)}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-zinc-400 hover:bg-obsidian-800 hover:text-zinc-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-3">
          <p className="text-xs leading-relaxed text-zinc-300">
            Reverting payment for <strong className="text-zinc-100">{payment.studentName}</strong> (
            <span className="font-mono text-gold-400">{payment.studentId}</span>). The student&apos;s
            fee status will be recalculated as unpaid/pending.
          </p>

          <div>
            <label className="samurai-label">Quick Reason</label>
            <div className="flex flex-wrap gap-1.5">
              {QUICK_REASONS.map((preset) => (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setReason(preset)}
                  className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium transition ${
                    reason === preset
                      ? 'border-rose-500/50 bg-rose-500/15 text-rose-300'
                      : 'border-zinc-800 bg-obsidian-950 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
                  }`}
                >
                  {preset}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="samurai-label">Reason (Required)</label>
            <textarea
              rows={2}
              required
              placeholder="Enter reason for marking this fee as unpaid..."
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className="samurai-input resize-none text-xs sm:text-sm"
            />
          </div>

          <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:items-center sm:justify-end sm:gap-3">
            <button
              type="button"
              onClick={onClose}
              className="samurai-btn-secondary w-full py-2 text-xs sm:w-auto sm:text-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="samurai-btn-danger w-full py-2 text-xs sm:w-auto sm:text-sm"
            >
              {saving ? 'Updating...' : 'Confirm Mark Unpaid'}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}
