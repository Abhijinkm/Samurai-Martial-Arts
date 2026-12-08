const ASSET_BASE = import.meta.env.VITE_ASSET_URL || '';

export const formatAED = (amount) => {
  const value = Number(amount || 0);
  return `AED ${value.toLocaleString('en-AE', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
};

export const formatDate = (dateValue) => {
  if (!dateValue) return '—';
  const dt = new Date(dateValue);
  if (Number.isNaN(dt.getTime())) return '—';
  return dt.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
};

export const toInputDate = (dateValue) => {
  if (!dateValue) return '';
  const dt = new Date(dateValue);
  if (Number.isNaN(dt.getTime())) return '';
  return dt.toISOString().slice(0, 10);
};

export const getTodayDateKey = () => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

export const getCurrentMonthKey = () => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
};

export const getAssetUrl = (path) => {
  if (!path) return '';
  if (path.startsWith('http')) return path;
  return `${ASSET_BASE}${path}`;
};

export const SUBSCRIPTION_PACKAGES = [
  { name: '1 Month Package', label: '1 Month Package (AED 350)', months: 1, defaultFee: 350 },
  { name: '3 Month Package', label: '3 Month Package (AED 900)', months: 3, defaultFee: 900 },
  { name: '6 Month Package', label: '6 Month Package (AED 1,500)', months: 6, defaultFee: 1500 },
  { name: '1 Year Package', label: '1 Year Package (AED 2,500)', months: 12, defaultFee: 2500 },
];

export const isSubscriptionPackage = (feePaymentType) =>
  feePaymentType && feePaymentType !== 'Attendance Count Package';

export const getPackageMonths = (feePaymentType) => {
  const pkg = SUBSCRIPTION_PACKAGES.find((p) => p.name === feePaymentType);
  return pkg ? pkg.months : 1;
};

export const getPackageDefaultFee = (feePaymentType) => {
  const pkg = SUBSCRIPTION_PACKAGES.find((p) => p.name === feePaymentType);
  return pkg ? pkg.defaultFee : null;
};

export const buildWhatsAppReminderUrl = (reminder) => {
  const rawPhone = String(reminder.parentContactNumber || reminder.phoneNumber || '').replace(/[^\d]/g, '');
  const amount = formatAED(reminder.amountDue || 0);
  const message =
    reminder.reminderCategory === 'count'
      ? `As-salamu alaykum! Reminder from Samurai Martial Arts Academy (Abu Dhabi): ${reminder.studentName} (${reminder.studentId}) has attended ${reminder.unbilledClassesCount}/${reminder.reminderClassCount} classes. Payable fee: ${amount}. Thank you!`
      : `As-salamu alaykum! Fee reminder from Samurai Martial Arts Academy (Abu Dhabi): ${reminder.studentName} (${reminder.studentId}) — ${reminder.feePaymentType} (${reminder.reason}). Amount due: ${amount}. Thank you!`;

  return `https://wa.me/${rawPhone}?text=${encodeURIComponent(message)}`;
};

export const getInitials = (name = '') => {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((n) => n[0].toUpperCase())
    .join('') || 'SM';
};
