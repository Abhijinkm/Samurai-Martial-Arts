import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { UserPlus, Upload, CheckCircle2 } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../api/client';
import {
  SUBSCRIPTION_PACKAGES,
  getPackageDefaultFee,
  getTodayDateKey,
  isSubscriptionPackage,
} from '../utils/formatters';

export default function AdmissionPage() {
  const navigate = useNavigate();
  const [meta, setMeta] = useState({
    martialArtsStyles: [],
    feePaymentTypes: [...SUBSCRIPTION_PACKAGES.map((p) => p.name), 'Attendance Count Package'],
  });

  const [form, setForm] = useState({
    studentName: '',
    dateOfBirth: '',
    gender: 'Male',
    phoneNumber: '',
    parentContactNumber: '',
    joiningDate: getTodayDateKey(),
    martialArtsStyle: '',
    monthlyFee: '350',
    pricePerClass: '',
    feePaymentType: '1 Month Package',
    reminderMode: 'both',
    reminderClassCount: '8',
    reminderDaysBefore: '5',
  });

  const [photoFile, setPhotoFile] = useState(null);
  const [photoPreview, setPhotoPreview] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadMeta = async () => {
    try {
      const { data } = await api.get('/students/meta');
      const d = data.data;
      setMeta(d);
      setForm((prev) => ({
        ...prev,
        martialArtsStyle: prev.martialArtsStyle || d.martialArtsStyles[0] || '',
      }));
    } catch {
      toast.error('Failed to load academy metadata.');
    }
  };

  useEffect(() => {
    loadMeta();
  }, []);

  const handlePhotoChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoFile(file);
    setPhotoPreview(URL.createObjectURL(file));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const fd = new FormData();
      Object.entries(form).forEach(([k, v]) => {
        if (v !== '' && v !== null && v !== undefined) {
          fd.append(k, v);
        }
      });
      if (form.feePaymentType === 'Attendance Count Package' && !form.pricePerClass) {
        fd.set('pricePerClass', form.monthlyFee || '0');
      }
      if (photoFile) {
        fd.append('profilePhoto', photoFile);
      }

      const { data } = await api.post('/students', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      toast.success(data.message);
      navigate(`/students/${data.student._id}`);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to register student.');
    } finally {
      setSubmitting(false);
    }
  };

  const isAttendancePkg = !isSubscriptionPackage(form.feePaymentType);

  const handlePackageChange = (pkgName) => {
    const defaultFee = getPackageDefaultFee(pkgName);
    setForm((prev) => ({
      ...prev,
      feePaymentType: pkgName,
      monthlyFee: defaultFee !== null ? String(defaultFee) : prev.monthlyFee,
    }));
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-wide text-gold-400">
          Student Admission
        </h1>
        <p className="mt-1 text-sm text-zinc-400">
          Register a new martial arts student at Samurai Martial Arts Academy, Abu Dhabi.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="samurai-card p-6 sm:p-8">
        {/* Photo & Identity Section */}
        <div className="mb-8 flex flex-col items-start gap-6 border-b border-zinc-800 pb-6 sm:flex-row sm:items-center">
          {photoPreview ? (
            <img
              src={photoPreview}
              alt="Student preview"
              className="h-24 w-24 rounded-2xl border-2 border-gold-500/40 object-cover shadow-gold-sm"
            />
          ) : (
            <div className="flex h-24 w-24 flex-col items-center justify-center rounded-2xl border-2 border-dashed border-zinc-700 bg-obsidian-950 text-center text-xs text-zinc-500">
              <Upload className="mb-1 h-5 w-5 text-gold-500/70" />
              <span>Photo</span>
            </div>
          )}

          <div>
            <h2 className="text-sm font-bold text-zinc-100">Student Profile Photo</h2>
            <p className="mt-0.5 text-xs text-zinc-400">
              Upload JPG, PNG, or WEBP up to 5 MB (optional).
            </p>
            <label className="samurai-btn-secondary mt-3 cursor-pointer py-2 text-xs">
              <Upload className="h-4 w-4" />
              <span>{photoFile ? 'Change Selected Photo' : 'Upload Profile Photo'}</span>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handlePhotoChange}
                className="hidden"
              />
            </label>
          </div>
        </div>

        {/* Form Fields */}
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          <div>
            <label className="samurai-label">Student Name *</label>
            <input
              type="text"
              required
              placeholder="e.g., Zayed Al Mansoori"
              value={form.studentName}
              onChange={(e) => setForm({ ...form, studentName: e.target.value })}
              className="samurai-input"
            />
          </div>

          <div>
            <label className="samurai-label">Date of Birth *</label>
            <input
              type="date"
              required
              value={form.dateOfBirth}
              onChange={(e) => setForm({ ...form, dateOfBirth: e.target.value })}
              className="samurai-input"
            />
          </div>

          <div>
            <label className="samurai-label">Gender *</label>
            <select
              value={form.gender}
              onChange={(e) => setForm({ ...form, gender: e.target.value })}
              className="samurai-input"
            >
              <option value="Male">Male</option>
              <option value="Female">Female</option>
              <option value="Other">Other</option>
            </select>
          </div>

          <div>
            <label className="samurai-label">Phone Number *</label>
            <input
              type="tel"
              required
              placeholder="+971 50 123 4567"
              value={form.phoneNumber}
              onChange={(e) => setForm({ ...form, phoneNumber: e.target.value })}
              className="samurai-input"
            />
          </div>

          <div>
            <label className="samurai-label">Parent Contact Number *</label>
            <input
              type="tel"
              required
              placeholder="+971 55 987 6543"
              value={form.parentContactNumber}
              onChange={(e) => setForm({ ...form, parentContactNumber: e.target.value })}
              className="samurai-input"
            />
          </div>

          <div>
            <label className="samurai-label">Admission / Joining Date *</label>
            <input
              type="date"
              required
              value={form.joiningDate}
              onChange={(e) => setForm({ ...form, joiningDate: e.target.value })}
              className="samurai-input"
            />
          </div>

          <div>
            <label className="samurai-label">Martial Arts Style *</label>
            <select
              required
              value={form.martialArtsStyle}
              onChange={(e) => setForm({ ...form, martialArtsStyle: e.target.value })}
              className="samurai-input"
            >
              {meta.martialArtsStyles.map((style) => (
                <option key={style} value={style}>
                  {style}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="samurai-label">Fee Package *</label>
            <select
              required
              value={form.feePaymentType}
              onChange={(e) => handlePackageChange(e.target.value)}
              className="samurai-input"
            >
              {SUBSCRIPTION_PACKAGES.map((pkg) => (
                <option key={pkg.name} value={pkg.name}>
                  {pkg.label}
                </option>
              ))}
              <option value="Attendance Count Package">Attendance Count Package</option>
            </select>
          </div>

          <div>
            <label className="samurai-label">
              {isAttendancePkg ? 'Reference Fee (AED)' : 'Package Fee (AED) *'}
            </label>
            <input
              type="number"
              min="0"
              step="0.01"
              required
              placeholder="e.g., 350"
              value={form.monthlyFee}
              onChange={(e) => setForm({ ...form, monthlyFee: e.target.value })}
              className="samurai-input"
            />
          </div>

          {isAttendancePkg ? (
            <>
              <div>
                <label className="samurai-label">Price Per Class (AED) *</label>
                <input
                  type="number"
                  min="1"
                  step="0.01"
                  required
                  placeholder="e.g., 60"
                  value={form.pricePerClass}
                  onChange={(e) => setForm({ ...form, pricePerClass: e.target.value })}
                  className="samurai-input border-gold-500/40"
                />
              </div>
              <div>
                <label className="samurai-label">Reminder After Classes *</label>
                <input
                  type="number"
                  min="1"
                  step="1"
                  required
                  placeholder="e.g., 8"
                  value={form.reminderClassCount}
                  onChange={(e) => setForm({ ...form, reminderClassCount: e.target.value })}
                  className="samurai-input border-gold-500/40"
                />
              </div>
            </>
          ) : (
            <>
              <div>
                <label className="samurai-label">Fee Reminder Rule</label>
                <select
                  value={form.reminderMode}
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
                    value={form.reminderClassCount}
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
                    value={form.reminderDaysBefore}
                    onChange={(e) => setForm({ ...form, reminderDaysBefore: e.target.value })}
                    className="samurai-input"
                  />
                </div>
              )}
            </>
          )}
        </div>

        <div className="mt-8 flex flex-col items-center justify-between gap-4 border-t border-zinc-800 pt-6 sm:flex-row">
          <div className="flex items-center gap-2 text-xs text-zinc-400">
            <CheckCircle2 className="h-4 w-4 text-gold-400" />
            <span>Student will be saved immediately in MongoDB and assigned a Dojo ID.</span>
          </div>

          <button type="submit" disabled={submitting} className="samurai-btn-primary px-6 py-3">
            <UserPlus className="h-4 w-4" />
            <span>{submitting ? 'Admitting Student...' : 'Complete Admission'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
