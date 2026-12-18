import { createPortal } from 'react-dom';
import { Download, Printer, X, CheckCircle2 } from 'lucide-react';
import SamuraiEmblem from './SamuraiEmblem';
import { formatAED, formatDate, isSubscriptionPackage } from '../utils/formatters';
import { downloadReceiptPDF } from '../utils/exportReports';

export default function ReceiptModal({ receipt, onClose }) {
  if (!receipt) return null;

  const student = receipt.student || {};

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/80 p-3 backdrop-blur-sm sm:items-center sm:p-4">
      <div className="my-auto max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-gold-500/30 bg-obsidian-900 shadow-2xl animate-fade-up print-only-container">
        {/* Header Bar */}
        <div className="no-print flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 px-4 py-3 sm:px-6 sm:py-4">
          <div className="flex items-center gap-2 text-emerald-400">
            <CheckCircle2 className="h-5 w-5" />
            <span className="text-sm font-semibold">Official Payment Receipt</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => downloadReceiptPDF(receipt)}
              className="samurai-btn-primary py-2 text-xs"
            >
              <Download className="h-4 w-4" />
              Download PDF
            </button>
            <button
              onClick={() => window.print()}
              className="samurai-btn-secondary py-2 text-xs"
            >
              <Printer className="h-4 w-4" />
              Print
            </button>
            <button
              onClick={onClose}
              className="rounded-lg p-1.5 text-zinc-400 hover:bg-obsidian-800 hover:text-zinc-100"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Receipt Body */}
        <div className="p-6 sm:p-8">
          <div className="flex flex-col justify-between gap-4 border-b border-zinc-800 pb-6 sm:flex-row sm:items-center">
            <div>
              <SamuraiEmblem className="h-auto w-60 max-w-full" />
              <p className="mt-1 text-xs text-zinc-400">Abu Dhabi, United Arab Emirates</p>
            </div>
            <div className="text-left sm:text-right">
              <p className="text-[11px] uppercase tracking-widest text-zinc-400">Receipt No.</p>
              <p className="font-mono text-lg font-bold text-gold-300">{receipt.receiptNumber}</p>
              <p className="text-xs text-zinc-400">{formatDate(receipt.paymentDate)}</p>
            </div>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2">
            <div className="rounded-xl border border-zinc-800/80 bg-obsidian-950/70 p-4">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-gold-500">
                Student Details
              </p>
              <p className="text-base font-bold text-zinc-100">
                {receipt.studentName || student.studentName}
              </p>
              <p className="font-mono text-xs text-gold-400">
                {receipt.studentId || student.studentId}
              </p>
              <p className="mt-2 text-xs text-zinc-400">
                Style: <span className="text-zinc-200">{student.martialArtsStyle || '—'}</span>
              </p>
            </div>

            <div className="rounded-xl border border-zinc-800/80 bg-obsidian-950/70 p-4">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-gold-500">
                Payment Summary
              </p>
              <p className="text-xs text-zinc-400">
                Package:{' '}
                <span className="font-semibold text-zinc-100">{receipt.feePaymentType}</span>
              </p>
              <p className="mt-1 text-xs text-zinc-400">
                Payment Method:{' '}
                <span className="font-semibold text-zinc-100">{receipt.paymentMethod}</span>
              </p>
              {isSubscriptionPackage(receipt.feePaymentType) ? (
                <>
                  <p className="mt-1 text-xs text-zinc-400">
                    Billing Cycle:{' '}
                    <span className="text-zinc-200">{receipt.billingMonth || 'Subscription'}</span>
                  </p>
                  <p className="mt-1 text-xs text-zinc-400">
                    Next Due Date:{' '}
                    <span className="font-semibold text-gold-300">
                      {formatDate(receipt.nextDueDate)}
                    </span>
                  </p>
                </>
              ) : (
                <>
                  <p className="mt-1 text-xs text-zinc-400">
                    Attended Classes:{' '}
                    <span className="font-semibold text-zinc-100">
                      {receipt.attendedClassesCount}
                    </span>
                  </p>
                  <p className="mt-1 text-xs text-zinc-400">
                    Rate / Class:{' '}
                    <span className="text-zinc-200">{formatAED(receipt.pricePerClass)}</span>
                  </p>
                </>
              )}
            </div>
          </div>

          <div className="mt-6 flex items-center justify-between rounded-xl border border-gold-500/30 bg-gold-500/10 px-5 py-4">
            <div>
              <p className="text-xs uppercase tracking-wider text-gold-300">Total Amount Paid</p>
              {receipt.notes && <p className="mt-1 text-xs text-zinc-300">Note: {receipt.notes}</p>}
            </div>
            <p className="font-mono text-2xl font-extrabold text-gold-400">
              {formatAED(receipt.amount)}
            </p>
          </div>

          <p className="mt-6 text-center text-xs text-zinc-500">
            Samurai Martial Arts Academy • Abu Dhabi, UAE • Generated Electronically
          </p>
        </div>
      </div>
    </div>,
    document.body
  );
}
