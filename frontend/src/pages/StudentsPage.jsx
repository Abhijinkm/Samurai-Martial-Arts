import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, UserPlus, Eye, Edit3, Trash2, CreditCard, Filter } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../api/client';
import StudentAvatar from '../components/StudentAvatar';
import ConfirmModal from '../components/ConfirmModal';
import EditStudentModal from '../components/EditStudentModal';
import CollectPaymentModal from '../components/CollectPaymentModal';
import ReceiptModal from '../components/ReceiptModal';
import {
  SUBSCRIPTION_PACKAGES,
  formatAED,
  formatDate,
  isSubscriptionPackage,
} from '../utils/formatters';

export default function StudentsPage() {
  const [students, setStudents] = useState([]);
  const [meta, setMeta] = useState({ martialArtsStyles: [] });
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [style, setStyle] = useState('');
  const [feeType, setFeeType] = useState('');
  const [status, setStatus] = useState('');

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [editTarget, setEditTarget] = useState(null);
  const [payTarget, setPayTarget] = useState(null);
  const [receipt, setReceipt] = useState(null);

  const fetchStudents = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get('/students', {
        params: {
          search: search || undefined,
          martialArtsStyle: style || undefined,
          feePaymentType: feeType || undefined,
          status: status || undefined,
        },
      });
      setStudents(data.students || []);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to load students.');
    } finally {
      setLoading(false);
    }
  }, [search, style, feeType, status]);

  useEffect(() => {
    api.get('/students/meta').then(({ data }) => setMeta(data.data)).catch(() => {});
  }, []);

  useEffect(() => {
    const timer = setTimeout(fetchStudents, 220);
    return () => clearTimeout(timer);
  }, [fetchStudents]);

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await api.delete(`/students/${deleteTarget._id}`);
      toast.success(`${deleteTarget.studentName} deleted.`);
      setDeleteTarget(null);
      fetchStudents();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete student.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-wide text-gold-400">
            Student Directory
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Search, filter, update, and manage all Samurai Martial Arts Academy students.
          </p>
        </div>

        <Link to="/admission" className="samurai-btn-primary py-2.5 text-xs">
          <UserPlus className="h-4 w-4" />
          Admit New Student
        </Link>
      </div>

      {/* Filters */}
      <div className="samurai-card p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-zinc-500" />
            <input
              type="text"
              placeholder="Search by name, Student ID, or phone..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="samurai-input pl-10"
            />
          </div>

          <select
            value={style}
            onChange={(e) => setStyle(e.target.value)}
            className="samurai-input"
          >
            <option value="">All Styles</option>
            {meta.martialArtsStyles.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>

          <select
            value={feeType}
            onChange={(e) => setFeeType(e.target.value)}
            className="samurai-input"
          >
            <option value="">All Packages</option>
            {SUBSCRIPTION_PACKAGES.map((pkg) => (
              <option key={pkg.name} value={pkg.name}>
                {pkg.name}
              </option>
            ))}
            <option value="Attendance Count Package">Attendance Count</option>
          </select>

          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="samurai-input"
          >
            <option value="">All Status</option>
            <option value="Active">Active</option>
            <option value="Inactive">Inactive</option>
          </select>
        </div>
      </div>

      {/* Directory List */}
      <div className="samurai-card overflow-hidden">
        <div className="flex items-center justify-between border-b border-zinc-800 px-4 py-3 text-xs text-zinc-400 sm:px-5 sm:py-3.5">
          <div className="flex items-center gap-2">
            <Filter className="h-3.5 w-3.5 text-gold-400" />
            <span>Showing {students.length} student(s)</span>
          </div>
        </div>

        {/* Mobile Card View (Phone) */}
        <div className="divide-y divide-zinc-800/70 md:hidden">
          {loading ? (
            <p className="px-4 py-10 text-center text-xs text-zinc-500">Loading students...</p>
          ) : students.length === 0 ? (
            <p className="px-4 py-12 text-center text-sm text-zinc-500">
              No matching students found.
            </p>
          ) : (
            students.map((st) => (
              <div key={st._id} className="space-y-3 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <StudentAvatar src={st.profilePhoto} name={st.studentName} size="md" />
                    <div className="min-w-0">
                      <Link
                        to={`/students/${st._id}`}
                        className="block truncate font-semibold text-zinc-100 hover:text-gold-400"
                      >
                        {st.studentName}
                      </Link>
                      <p className="font-mono text-xs text-gold-400">{st.studentId}</p>
                      <p className="text-xs text-zinc-400">{st.martialArtsStyle}</p>
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <span
                      className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        st.status === 'Active'
                          ? 'bg-emerald-500/15 text-emerald-400'
                          : 'bg-zinc-700/40 text-zinc-400'
                      }`}
                    >
                      {st.status}
                    </span>
                    <span
                      className={`inline-flex rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                        st.feeStatus === 'Paid'
                          ? 'bg-sky-500/15 text-sky-400'
                          : st.feeStatus === 'Expired'
                          ? 'bg-rose-500/15 text-rose-400'
                          : 'bg-amber-500/15 text-amber-400'
                      }`}
                    >
                      Fee: {st.feeStatus}
                    </span>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-zinc-800/70 bg-obsidian-950/60 px-3 py-2 text-xs">
                  <div>
                    <span className="inline-block rounded-md border border-gold-500/25 bg-gold-500/10 px-2 py-0.5 font-semibold text-gold-300">
                      {st.feePaymentType}
                    </span>
                    <p className="mt-1 text-zinc-400">{st.phoneNumber}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-mono font-semibold text-zinc-200">
                      {isSubscriptionPackage(st.feePaymentType)
                        ? formatAED(st.monthlyFee)
                        : `${formatAED(st.pricePerClass || st.monthlyFee)}/class`}
                    </p>
                    {isSubscriptionPackage(st.feePaymentType) && st.nextDueDate && (
                      <p className="text-[11px] text-zinc-500">
                        Due: {formatDate(st.nextDueDate)}
                      </p>
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-4 gap-2">
                  <Link
                    to={`/students/${st._id}`}
                    className="inline-flex items-center justify-center gap-1 rounded-xl border border-zinc-800 bg-obsidian-950 py-2 text-xs font-medium text-zinc-200"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    View
                  </Link>
                  <button
                    type="button"
                    onClick={() => setPayTarget(st)}
                    className="inline-flex items-center justify-center gap-1 rounded-xl border border-emerald-500/30 bg-emerald-500/10 py-2 text-xs font-medium text-emerald-300"
                  >
                    <CreditCard className="h-3.5 w-3.5" />
                    Fee
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditTarget(st)}
                    className="inline-flex items-center justify-center gap-1 rounded-xl border border-zinc-800 bg-obsidian-950 py-2 text-xs font-medium text-zinc-200"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(st)}
                    className="inline-flex items-center justify-center gap-1 rounded-xl border border-rose-500/30 bg-rose-500/10 py-2 text-xs font-medium text-rose-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Del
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
                <th className="px-4 py-3.5">Martial Arts Style</th>
                <th className="px-4 py-3.5">Contact</th>
                <th className="px-4 py-3.5">Fee Package</th>
                <th className="px-4 py-3.5">Status</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-800/70">
              {loading ? (
                <tr>
                  <td colSpan="6" className="px-5 py-10 text-center text-xs text-zinc-500">
                    Loading students...
                  </td>
                </tr>
              ) : students.length === 0 ? (
                <tr>
                  <td colSpan="6" className="px-5 py-12 text-center text-sm text-zinc-500">
                    No matching students found.
                  </td>
                </tr>
              ) : (
                students.map((st) => (
                  <tr
                    key={st._id}
                    className="transition-colors hover:bg-obsidian-800/40"
                  >
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-3">
                        <StudentAvatar src={st.profilePhoto} name={st.studentName} size="md" />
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
                    <td className="px-4 py-4">
                      <p className="font-medium text-zinc-200">{st.martialArtsStyle}</p>
                    </td>
                    <td className="px-4 py-4 text-xs text-zinc-300">
                      <p>{st.phoneNumber}</p>
                    </td>
                    <td className="px-4 py-4 text-xs">
                      <span className="inline-block rounded-md border border-gold-500/25 bg-gold-500/10 px-2 py-0.5 font-semibold text-gold-300">
                        {st.feePaymentType}
                      </span>
                      <p className="mt-1 font-mono text-zinc-300">
                        {isSubscriptionPackage(st.feePaymentType)
                          ? formatAED(st.monthlyFee)
                          : `${formatAED(st.pricePerClass || st.monthlyFee)}/class`}
                      </p>
                      {isSubscriptionPackage(st.feePaymentType) && st.nextDueDate && (
                        <p className="text-[11px] text-zinc-500">
                          Due: {formatDate(st.nextDueDate)}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-4">
                      <div className="flex flex-col gap-1">
                        <span
                          className={`inline-flex w-fit rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            st.status === 'Active'
                              ? 'bg-emerald-500/15 text-emerald-400'
                              : 'bg-zinc-700/40 text-zinc-400'
                          }`}
                        >
                          {st.status}
                        </span>
                        <span
                          className={`inline-flex w-fit rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            st.feeStatus === 'Paid'
                              ? 'bg-sky-500/15 text-sky-400'
                              : st.feeStatus === 'Expired'
                              ? 'bg-rose-500/15 text-rose-400'
                              : 'bg-amber-500/15 text-amber-400'
                          }`}
                        >
                          Fee: {st.feeStatus}
                        </span>
                      </div>
                    </td>
                    <td className="px-5 py-4 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <Link
                          to={`/students/${st._id}`}
                          className="rounded-lg border border-zinc-800 bg-obsidian-950 p-2 text-zinc-300 hover:border-gold-500/40 hover:text-gold-300"
                          title="View Profile"
                        >
                          <Eye className="h-4 w-4" />
                        </Link>
                        <button
                          onClick={() => setPayTarget(st)}
                          className="rounded-lg border border-zinc-800 bg-obsidian-950 p-2 text-emerald-400 hover:border-emerald-500/40 hover:bg-emerald-500/10"
                          title="Collect Fee"
                        >
                          <CreditCard className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => setEditTarget(st)}
                          className="rounded-lg border border-zinc-800 bg-obsidian-950 p-2 text-zinc-300 hover:border-gold-500/40 hover:text-gold-300"
                          title="Edit Student"
                        >
                          <Edit3 className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => setDeleteTarget(st)}
                          className="rounded-lg border border-zinc-800 bg-obsidian-950 p-2 text-rose-400 hover:border-rose-500/40 hover:bg-rose-500/10"
                          title="Delete Student"
                        >
                          <Trash2 className="h-4 w-4" />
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

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Delete Student Record"
        message={`Are you sure you want to permanently delete ${deleteTarget?.studentName} (${deleteTarget?.studentId})? This will also remove their attendance and payment history.`}
        confirmLabel="Delete Permanently"
        loading={deleting}
        onConfirm={handleDelete}
        onClose={() => setDeleteTarget(null)}
      />

      <EditStudentModal
        open={Boolean(editTarget)}
        student={editTarget}
        meta={meta}
        onClose={() => setEditTarget(null)}
        onUpdated={() => fetchStudents()}
      />

      <CollectPaymentModal
        open={Boolean(payTarget)}
        student={payTarget}
        onClose={() => setPayTarget(null)}
        onSuccess={(rcp) => {
          setReceipt(rcp);
          fetchStudents();
        }}
      />

      <ReceiptModal receipt={receipt} onClose={() => setReceipt(null)} />
    </div>
  );
}
