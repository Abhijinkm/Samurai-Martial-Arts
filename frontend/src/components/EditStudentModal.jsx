import { useEffect, useState } from 'react';
import { X, Save, Upload } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../api/client';
import {
  SUBSCRIPTION_PACKAGES,
  getAssetUrl,
  getPackageDefaultFee,
  toInputDate,
} from '../utils/formatters';

export default function EditStudentModal({ student, open, meta, onClose, onUpdated }) {
  const [form, setForm] = useState({});
  const [photoFile, setPhotoFile] = useState(null);
  const [photoPreview, setPhotoPreview] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open || !student) return;
    setForm({
      studentName: student.studentName || '',
      dateOfBirth: toInputDate(student.dateOfBirth),
      gender: student.gender || 'Male',
      phoneNumber: student.phoneNumber || '',
      parentContactNumber: student.parentContactNumber || '',
      joiningDate: toInputDate(student.joiningDate),
      martialArtsStyle: student.martialArtsStyle || '',
      monthlyFee: student.monthlyFee ?? 0,
      pricePerClass: student.pricePerClass ?? 0,
      feePaymentType: student.feePaymentType || 'Monthly Package',
      reminderMode: student.reminderMode || 'both',
      reminderClassCount: student.reminderClassCount ?? 8,
      reminderDaysBefore: student.reminderDaysBefore ?? 5,
      status: student.status || 'Active',
    });
    setPhotoFile(null);
    setPhotoPreview(student.profilePhoto ? getAssetUrl(student.profilePhoto) : '');
  }, [open, student]);

  if (!open || !student) return null;

  const handlePhotoChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoFile(file);
    setPhotoPreview(URL.createObjectURL(file));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => fd.append(k, v));
      if (photoFile) fd.append('profilePhoto', photoFile);

      const { data } = await api.put(`/students/${student._id}`, fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      toast.success('Student details updated.');
      onUpdated(data.student);
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update student.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/80 p-4 backdrop-blur-sm">
      <div className="samurai-card my-8 w-full max-w-2xl p-6 animate-fade-up">
        <div className="flex items-center justify-between border-b border-zinc-800 pb-4">
          <div>
            <h3 className="font-display text-lg font-bold text-gold-400">Edit Student Profile</h3>
            <p className="font-mono text-xs text-zinc-400">{student.studentId}</p>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-zinc-400 hover:bg-obsidian-800 hover:text-zinc-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <div className="flex items-center gap-4">
            {photoPreview ? (
              <img
                src={photoPreview}
                alt="Preview"
                className="h-16 w-16 rounded-xl border border-gold-500/30 object-cover"
              />
            ) : (
              <div className="flex h-16 w-16 items-center justify-center rounded-xl border border-dashed border-zinc-700 bg-obsidian-950 text-xs text-zinc-500">
                No Photo
              </div>
            )}
            <label className="samurai-btn-secondary cursor-pointer py-2 text-xs">
              <Upload className="h-4 w-4" />
              Change Photo
              <input type="file" accept="image/*" onChange={handlePhotoChange} className="hidden" />
            </label>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="samurai-label">Student Name</label>
              <input
                type="text"
                required
                value={form.studentName || ''}
                onChange={(e) => setForm({ ...form, studentName: e.target.value })}
                className="samurai-input"
              />
            </div>
            <div>
              <label className="samurai-label">Status</label>
              <select
                value={form.status || 'Active'}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
                className="samurai-input"
              >
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
              </select>
            </div>
            <div>
              <label className="samurai-label">Date of Birth</label>
              <input
                type="date"
                required
                value={form.dateOfBirth || ''}
                onChange={(e) => setForm({ ...form, dateOfBirth: e.target.value })}
                className="samurai-input"
              />
            </div>
            <div>
              <label className="samurai-label">Admission / Joining Date</label>
              <input
                type="date"
                required
                value={form.joiningDate || ''}
                onChange={(e) => setForm({ ...form, joiningDate: e.target.value })}
                className="samurai-input"
              />
            </div>
            <div>
              <label className="samurai-label">Gender</label>
              <select
                value={form.gender || 'Male'}
                onChange={(e) => setForm({ ...form, gender: e.target.value })}
                className="samurai-input"
              >
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </select>
            </div>
            <div>
              <label className="samurai-label">Phone Number</label>
              <input
                type="text"
                required
                value={form.phoneNumber || ''}
                onChange={(e) => setForm({ ...form, phoneNumber: e.target.value })}
                className="samurai-input"
              />
            </div>
            <div>
              <label className="samurai-label">Parent Contact Number</label>
              <input
                type="text"
                required
                value={form.parentContactNumber || ''}
                onChange={(e) => setForm({ ...form, parentContactNumber: e.target.value })}
                className="samurai-input"
              />
            </div>
            <div>
              <label className="samurai-label">Martial Arts Style</label>
              <select
                value={form.martialArtsStyle || ''}
                onChange={(e) => setForm({ ...form, martialArtsStyle: e.target.value })}
                className="samurai-input"
              >
                {(meta?.martialArtsStyles || []).map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="samurai-label">Fee Package</label>
              <select
                value={form.feePaymentType || '1 Month Package'}
                onChange={(e) => {
                  const nextPkg = e.target.value;
                  const defFee = getPackageDefaultFee(nextPkg);
                  setForm({
                    ...form,
                    feePaymentType: nextPkg,
                    monthlyFee: defFee !== null ? defFee : form.monthlyFee,
                  });
                }}
                className="samurai-input"
              >
                {SUBSCRIPTION_PACKAGES.map((pkg) => (
                  <option key={pkg.name} value={pkg.name}>
                    {pkg.label}
                  </option>
                ))}
                <option value="Monthly Package">Monthly Package</option>
                <option value="Attendance Count Package">Attendance Count Package</option>
              </select>
            </div>
            <div>
              <label className="samurai-label">
                {form.feePaymentType === 'Attendance Count Package'
                  ? 'Price Per Class (AED)'
                  : 'Package Fee (AED)'}
              </label>
              <input
                type="number"
                min="0"
                step="0.01"
                required
                value={
                  form.feePaymentType === 'Attendance Count Package'
                    ? form.pricePerClass
                    : form.monthlyFee
                }
                onChange={(e) =>
                  form.feePaymentType === 'Attendance Count Package'
                    ? setForm({ ...form, pricePerClass: e.target.value, monthlyFee: e.target.value })
                    : setForm({ ...form, monthlyFee: e.target.value })
                }
                className="samurai-input"
              />
            </div>
            {form.feePaymentType === 'Attendance Count Package' ? (
              <div>
                <label className="samurai-label">Reminder After Classes</label>
                <input
                  type="number"
                  min="1"
                  step="1"
                  value={form.reminderClassCount ?? 8}
                  onChange={(e) => setForm({ ...form, reminderClassCount: e.target.value })}
                  className="samurai-input"
                />
              </div>
            ) : (
              <>
                <div>
                  <label className="samurai-label">Fee Reminder Rule</label>
                  <select
                    value={form.reminderMode || 'both'}
                    onChange={(e) => setForm({ ...form, reminderMode: e.target.value })}
                    className="samurai-input"
                  >
                    <option value="both">Both: Due Date or Class Count</option>
                    <option value="count">Class Count Only (After X Classes)</option>
                    <option value="date">Due Date Only (Calendar Date)</option>
                  </select>
                </div>
                {form.reminderMode !== 'date' && (
                  <div>
                    <label className="samurai-label">Reminder After Classes</label>
                    <input
                      type="number"
                      min="1"
                      step="1"
                      value={form.reminderClassCount ?? 8}
                      onChange={(e) => setForm({ ...form, reminderClassCount: e.target.value })}
                      className="samurai-input"
                    />
                  </div>
                )}
                {form.reminderMode !== 'count' && (
                  <div>
                    <label className="samurai-label">Due Reminder (Days Before)</label>
                    <input
                      type="number"
                      min="0"
                      step="1"
                      value={form.reminderDaysBefore ?? 5}
                      onChange={(e) => setForm({ ...form, reminderDaysBefore: e.target.value })}
                      className="samurai-input"
                    />
                  </div>
                )}
              </>
            )}
          </div>

          <div className="flex justify-end gap-3 pt-2">
            <button type="button" onClick={onClose} className="samurai-btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="samurai-btn-primary">
              <Save className="h-4 w-4" />
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
