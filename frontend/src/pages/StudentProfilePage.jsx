import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Phone,
  Calendar,
  CreditCard,
  Edit3,
  Trash2,
  Receipt,
  CheckCircle2,
  XCircle,
} from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../api/client';
import StudentAvatar from '../components/StudentAvatar';
import EditStudentModal from '../components/EditStudentModal';
import EditAttendanceModal from '../components/EditAttendanceModal';
import ConfirmModal from '../components/ConfirmModal';
import CollectPaymentModal from '../components/CollectPaymentModal';
import ReceiptModal from '../components/ReceiptModal';
import { formatAED, formatDate, isSubscriptionPackage } from '../utils/formatters';

export default function StudentProfilePage() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [profile, setProfile] = useState(null);
  const [meta, setMeta] = useState({ martialArtsStyles: [] });
  const [loading, setLoading] = useState(true);

  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [payOpen, setPayOpen] = useState(false);
  const [receipt, setReceipt] = useState(null);
  const [editingAttendance, setEditingAttendance] = useState(null);
  const [deletePayTarget, setDeletePayTarget] = useState(null);
  const [deletingPay, setDeletingPay] = useState(false);

  const loadProfile = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get(`/students/${id}`);
      setProfile(data);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Student not found.');
      navigate('/students');
    } finally {
      setLoading(false);
    }
  }, [id, navigate]);

  useEffect(() => {
    loadProfile();
    api.get('/students/meta').then(({ data }) => setMeta(data.data)).catch(() => {});
  }, [loadProfile]);

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await api.delete(`/students/${id}`);
      toast.success('Student record deleted.');
      navigate('/students');
    } catch (err) {
      toast.error(err.response?.data?.message || 'Delete failed.');
    } finally {
      setDeleting(false);
    }
  };

  const handleViewReceipt = async (paymentId) => {
    try {
      const { data } = await api.get(`/fees/receipt/${paymentId}`);
      setReceipt(data.receipt);
    } catch {
      toast.error('Failed to load receipt.');
    }
  };

  const handleDeletePayment = async () => {
    if (!deletePayTarget) return;
    setDeletingPay(true);
    try {
      const { data } = await api.delete(`/fees/payments/${deletePayTarget._id}`);
      toast.success(data.message || 'Payment receipt deleted.');
      setDeletePayTarget(null);
      loadProfile();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete receipt.');
    } finally {
      setDeletingPay(false);
    }
  };

  if (loading || !profile) {
    return <div className="samurai-card h-64 animate-pulse" />;
  }

  const { student, summary, attendanceHistory, paymentHistory } = profile;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link to="/students" className="samurai-btn-secondary py-2 text-xs">
          <ArrowLeft className="h-4 w-4" />
          Back to Students
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          <button onClick={() => setPayOpen(true)} className="samurai-btn-primary py-2 text-xs">
            <CreditCard className="h-4 w-4" />
            Collect Fee
          </button>
          <button onClick={() => setEditOpen(true)} className="samurai-btn-secondary py-2 text-xs">
            <Edit3 className="h-4 w-4" />
            Edit Profile
          </button>
          <button onClick={() => setDeleteOpen(true)} className="samurai-btn-danger py-2 text-xs">
            <Trash2 className="h-4 w-4" />
            Delete
          </button>
        </div>
      </div>

      {/* Header Profile Card */}
      <div className="samurai-card p-6 sm:p-8">
        <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
            <StudentAvatar src={student.profilePhoto} name={student.studentName} size="xl" />
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="font-display text-2xl font-bold text-zinc-100">
                  {student.studentName}
                </h1>
                <span className="rounded-lg border border-gold-500/30 bg-gold-500/10 px-2.5 py-0.5 font-mono text-xs font-bold text-gold-300">
                  {student.studentId}
                </span>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                    student.status === 'Active'
                      ? 'bg-emerald-500/15 text-emerald-400'
                      : 'bg-zinc-700/40 text-zinc-400'
                  }`}
                >
                  {student.status}
                </span>
              </div>

              <p className="mt-1.5 text-sm font-medium text-gold-400">
                {student.martialArtsStyle}
              </p>

              <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1.5 text-xs text-zinc-400">
                <span className="inline-flex items-center gap-1.5">
                  <Phone className="h-3.5 w-3.5 text-gold-500" />
                  {student.phoneNumber}
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <Calendar className="h-3.5 w-3.5 text-gold-500" />
                  Admission Date: {formatDate(student.joiningDate)}
                  {student.dateOfBirth ? ` | DOB: ${formatDate(student.dateOfBirth)}` : ''} ({student.gender})
                </span>
              </div>
            </div>
          </div>

          <div className="rounded-2xl border border-gold-500/25 bg-obsidian-950/80 p-4 sm:min-w-[230px]">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              {student.feePaymentType}
            </p>
            <p className="mt-1 font-mono text-xl font-extrabold text-gold-400">
              {isSubscriptionPackage(student.feePaymentType)
                ? formatAED(student.monthlyFee)
                : `${formatAED(student.pricePerClass || student.monthlyFee)} / class`}
            </p>
            {isSubscriptionPackage(student.feePaymentType) ? (
              <p className="mt-1 text-xs text-zinc-400">
                Status:{' '}
                <span
                  className={
                    student.feeStatus === 'Paid' ? 'text-emerald-400 font-semibold' : 'text-amber-400 font-semibold'
                  }
                >
                  {student.feeStatus}
                </span>{' '}
                {student.nextDueDate && `• Due ${formatDate(student.nextDueDate)}`}
              </p>
            ) : (
              <p className="mt-1 text-xs text-zinc-400">
                Unbilled Classes:{' '}
                <span className="font-mono font-bold text-amber-400">
                  {student.unbilledClasses || 0} ({formatAED(student.unbilledAmount || 0)})
                </span>
              </p>
            )}
          </div>
        </div>

        {/* Summary Metrics */}
        <div className="mt-6 grid grid-cols-2 gap-3 border-t border-zinc-800 pt-5 sm:grid-cols-4">
          <div className="rounded-xl bg-obsidian-950/60 p-3.5">
            <p className="text-xs text-zinc-400">Classes Present</p>
            <p className="mt-1 font-mono text-xl font-bold text-emerald-400">
              {summary.totalPresent}
            </p>
          </div>
          <div className="rounded-xl bg-obsidian-950/60 p-3.5">
            <p className="text-xs text-zinc-400">Classes Absent</p>
            <p className="mt-1 font-mono text-xl font-bold text-rose-400">
              {summary.totalAbsent}
            </p>
          </div>
          <div className="rounded-xl bg-obsidian-950/60 p-3.5">
            <p className="text-xs text-zinc-400">Attendance Rate</p>
            <p className="mt-1 font-mono text-xl font-bold text-sky-400">
              {summary.attendanceRate}%
            </p>
          </div>
          <div className="rounded-xl bg-obsidian-950/60 p-3.5">
            <p className="text-xs text-zinc-400">Total Paid (Lifetime)</p>
            <p className="mt-1 font-mono text-xl font-bold text-gold-400">
              {formatAED(summary.totalPaid)}
            </p>
          </div>
        </div>
      </div>

      {/* Attendance & Payment History */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Attendance History */}
        <div className="samurai-card p-6">
          <h2 className="mb-4 font-display text-lg font-bold text-gold-400">
            Attendance History
          </h2>
          {attendanceHistory.length === 0 ? (
            <p className="py-8 text-center text-xs text-zinc-500">
              No attendance records yet for this student.
            </p>
          ) : (
            <div className="max-h-96 space-y-2 overflow-y-auto pr-1">
              {attendanceHistory.map((att) => (
                <div
                  key={att._id}
                  className="flex items-center justify-between rounded-xl border border-zinc-800/80 bg-obsidian-950/60 px-4 py-2.5 text-xs"
                >
                  <div>
                    <p className="font-mono font-semibold text-zinc-200">{att.dateKey}</p>
                    {att.remarks && <p className="text-[11px] text-zinc-400">{att.remarks}</p>}
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-semibold ${
                        att.status === 'Present'
                          ? 'bg-emerald-500/15 text-emerald-400'
                          : 'bg-rose-500/15 text-rose-400'
                      }`}
                    >
                      {att.status === 'Present' ? (
                        <CheckCircle2 className="h-3.5 w-3.5" />
                      ) : (
                        <XCircle className="h-3.5 w-3.5" />
                      )}
                      {att.status}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setEditingAttendance({
                          _id: att._id,
                          studentName: student.studentName,
                          studentId: student.studentId,
                          dateKey: att.dateKey,
                          status: att.status,
                          remarks: att.remarks || '',
                          billed: att.billed,
                        })
                      }
                      className="rounded-lg border border-zinc-800 bg-obsidian-900 p-1.5 text-zinc-400 hover:border-gold-500/40 hover:text-gold-300"
                      title="Edit Attendance"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Payment History */}
        <div className="samurai-card p-6">
          <h2 className="mb-4 font-display text-lg font-bold text-gold-400">Payment History</h2>
          {paymentHistory.length === 0 ? (
            <p className="py-8 text-center text-xs text-zinc-500">
              No payments recorded yet for this student.
            </p>
          ) : (
            <div className="max-h-96 space-y-2.5 overflow-y-auto pr-1">
              {paymentHistory.map((pay) => (
                <div
                  key={pay._id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-zinc-800/80 bg-obsidian-950/60 px-4 py-3 text-xs"
                >
                  <div>
                    <p className="font-mono font-bold text-gold-300">{pay.receiptNumber}</p>
                    <p className="text-zinc-400">
                      {formatDate(pay.paymentDate)} • {pay.paymentMethod}
                    </p>
                    {pay.feePaymentType === 'Attendance Count Package' ? (
                      <p className="text-zinc-500">
                        {pay.attendedClassesCount} class(es) × {formatAED(pay.pricePerClass)}
                      </p>
                    ) : (
                      <p className="text-zinc-500">
                        Next Due: {formatDate(pay.nextDueDate)}
                      </p>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-sm font-bold text-emerald-400">
                      {formatAED(pay.amount)}
                    </span>
                    <button
                      onClick={() => handleViewReceipt(pay._id)}
                      className="rounded-lg border border-zinc-700 bg-obsidian-800 p-2 text-zinc-200 hover:border-gold-500/40 hover:text-gold-300"
                      title="View Receipt"
                    >
                      <Receipt className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => setDeletePayTarget(pay)}
                      className="rounded-lg border border-zinc-800 bg-obsidian-900 p-2 text-rose-400 hover:border-rose-500/40 hover:bg-rose-500/10"
                      title="Delete Receipt"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <EditStudentModal
        open={editOpen}
        student={student}
        meta={meta}
        onClose={() => setEditOpen(false)}
        onUpdated={() => loadProfile()}
      />

      <ConfirmModal
        open={deleteOpen}
        title="Delete Student"
        message={`Permanently delete ${student.studentName} (${student.studentId}) and all related attendance and payment records?`}
        confirmLabel="Delete Student"
        loading={deleting}
        onConfirm={handleDelete}
        onClose={() => setDeleteOpen(false)}
      />

      <CollectPaymentModal
        open={payOpen}
        student={student}
        onClose={() => setPayOpen(false)}
        onSuccess={(rcp) => {
          setReceipt(rcp);
          loadProfile();
        }}
      />

      <ReceiptModal receipt={receipt} onClose={() => setReceipt(null)} />

      <EditAttendanceModal
        open={Boolean(editingAttendance)}
        record={editingAttendance}
        onClose={() => setEditingAttendance(null)}
        onSaved={() => loadProfile()}
      />

      <ConfirmModal
        open={Boolean(deletePayTarget)}
        title="Delete Payment Receipt"
        message={`Delete receipt ${deletePayTarget?.receiptNumber} (${formatAED(
          deletePayTarget?.amount
        )})? This will recalculate the student's fee status and monthly revenue.`}
        confirmLabel="Delete Receipt"
        loading={deletingPay}
        onConfirm={handleDeletePayment}
        onClose={() => setDeletePayTarget(null)}
      />
    </div>
  );
}
