import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { X, Save, Trash2, CheckCircle2, XCircle } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../api/client';

export default function EditAttendanceModal({ open, record, onClose, onSaved }) {
  const [date, setDate] = useState('');
  const [status, setStatus] = useState('Present');
  const [remarks, setRemarks] = useState('');
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    if (!open || !record) return;
    setDate(record.dateKey || '');
    setStatus(record.status || 'Present');
    setRemarks(record.remarks || '');
    setConfirmDelete(false);
  }, [open, record]);

  if (!open || !record) return null;

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const { data } = await api.put(`/attendance/${record._id}`, {
        date,
        status,
        remarks,
      });
      toast.success(data.message || 'Attendance updated.');
      onSaved?.();
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update attendance.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      const { data } = await api.delete(`/attendance/${record._id}`);
      toast.success(data.message || 'Attendance record deleted.');
      onSaved?.();
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to delete attendance.');
    } finally {
      setDeleting(false);
    }
  };

  return createPortal(
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/75 p-3 backdrop-blur-sm sm:items-center sm:p-4">
      <div className="samurai-card my-auto max-h-[92vh] w-full max-w-md overflow-y-auto p-4 sm:p-6 animate-fade-up">
        <div className="flex items-center justify-between border-b border-zinc-800 pb-4">
          <div>
            <h3 className="font-display text-lg font-bold text-gold-400">Edit Attendance</h3>
            <p className="text-xs text-zinc-400">
              {record.studentName} ({record.studentId})
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-zinc-400 hover:bg-obsidian-800 hover:text-zinc-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSave} className="mt-5 space-y-4">
          <div>
            <label className="samurai-label">Attendance Date</label>
            <input
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              onClick={(e) => e.target.showPicker?.()}
              className="samurai-input"
            />
          </div>

          <div>
            <label className="samurai-label">Status</label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setStatus('Present')}
                className={`inline-flex items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-semibold transition ${
                  status === 'Present'
                    ? 'border-emerald-500/60 bg-emerald-500/20 text-emerald-300'
                    : 'border-zinc-800 bg-obsidian-950 text-zinc-400 hover:border-zinc-700'
                }`}
              >
                <CheckCircle2 className="h-4 w-4" />
                Present
              </button>
              <button
                type="button"
                onClick={() => setStatus('Absent')}
                className={`inline-flex items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-semibold transition ${
                  status === 'Absent'
                    ? 'border-rose-500/60 bg-rose-500/20 text-rose-300'
                    : 'border-zinc-800 bg-obsidian-950 text-zinc-400 hover:border-zinc-700'
                }`}
              >
                <XCircle className="h-4 w-4" />
                Absent
              </button>
            </div>
          </div>

          <div>
            <label className="samurai-label">Remarks (Optional)</label>
            <input
              type="text"
              placeholder="e.g., Late arrival, medical leave, makeup class..."
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
              className="samurai-input"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-zinc-800 pt-4">
            {confirmDelete ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={deleting}
                  onClick={handleDelete}
                  className="inline-flex items-center gap-1 rounded-xl border border-rose-500/50 bg-rose-500/20 px-3 py-2 text-xs font-semibold text-rose-300 hover:bg-rose-500/30"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  {deleting ? 'Deleting...' : 'Confirm Delete'}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(false)}
                  className="text-xs text-zinc-400 hover:text-zinc-200"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmDelete(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-400 hover:bg-rose-500/20"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete
              </button>
            )}

            <div className="flex items-center gap-2">
              <button type="button" onClick={onClose} className="samurai-btn-secondary py-2 text-xs">
                Close
              </button>
              <button type="submit" disabled={saving} className="samurai-btn-primary py-2 text-xs">
                <Save className="h-3.5 w-3.5" />
                {saving ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}
