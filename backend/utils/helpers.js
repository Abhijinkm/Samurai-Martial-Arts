import Counter from '../models/Counter.js';
import Student from '../models/Student.js';

/**
 * Generates an atomic Student ID in format SMAA-YYYY-XXXX.
 */
export const generateStudentId = async () => {
  const year = new Date().getFullYear();
  const seq = await Counter.getNextSequence(`studentId_${year}`);
  return `SMAA-${year}-${String(seq).padStart(4, '0')}`;
};

/**
 * Peeks at the next Student ID without incrementing the counter.
 */
export const previewNextStudentId = async () => {
  const year = new Date().getFullYear();
  const counter = await Counter.findById(`studentId_${year}`);
  const nextSeq = (counter?.seq || 0) + 1;
  return `SMAA-${year}-${String(nextSeq).padStart(4, '0')}`;
};

/**
 * Generates an atomic Receipt Number in format RCP-YYYY-XXXX.
 */
export const generateReceiptNumber = async () => {
  const year = new Date().getFullYear();
  const seq = await Counter.getNextSequence(`receipt_${year}`);
  return `RCP-${year}-${String(seq).padStart(4, '0')}`;
};

/**
 * Normalizes a date or YYYY-MM-DD string into { dateKey: 'YYYY-MM-DD', dateObj: Date (UTC midnight) }.
 */
export const normalizeDateKey = (input) => {
  if (!input) {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    const dateKey = `${y}-${m}-${d}`;
    return { dateKey, dateObj: new Date(`${dateKey}T00:00:00.000Z`) };
  }

  if (typeof input === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(input.trim())) {
    const dateKey = input.trim();
    return { dateKey, dateObj: new Date(`${dateKey}T00:00:00.000Z`) };
  }

  const parsed = new Date(input);
  if (Number.isNaN(parsed.getTime())) {
    throw new Error('Invalid date format provided.');
  }
  const dateKey = parsed.toISOString().slice(0, 10);
  return { dateKey, dateObj: new Date(`${dateKey}T00:00:00.000Z`) };
};

/**
 * Returns start and end Date boundaries for a YYYY-MM month string (or current month).
 */
export const getMonthBoundaries = (monthStr) => {
  const now = new Date();
  let year = now.getFullYear();
  let month = now.getMonth() + 1;

  if (monthStr && /^\d{4}-\d{2}$/.test(monthStr)) {
    const [y, m] = monthStr.split('-').map(Number);
    year = y;
    month = m;
  }

  const monthKey = `${year}-${String(month).padStart(2, '0')}`;
  const start = new Date(Date.UTC(year, month - 1, 1, 0, 0, 0, 0));
  const end = new Date(Date.UTC(year, month, 0, 23, 59, 59, 999));
  return { year, month, monthKey, start, end };
};

/**
 * Automatically updates Monthly Package students whose nextDueDate has passed to Expired.
 */
export const syncExpiredMonthlyFees = async () => {
  const { dateObj: todayStart } = normalizeDateKey();
  await Student.updateMany(
    {
      status: 'Active',
      feePaymentType: { $ne: 'Attendance Count Package' },
      feeStatus: 'Paid',
      nextDueDate: { $ne: null, $lt: todayStart },
    },
    { $set: { feeStatus: 'Expired' } }
  );
};
