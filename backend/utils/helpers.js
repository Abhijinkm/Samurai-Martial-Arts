import Counter from '../models/Counter.js';
import Student from '../models/Student.js';
import { getPackageMonths } from '../config/constants.js';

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

const getDubaiDateParts = (date = new Date()) => {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Dubai',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);
  const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  return {
    year: Number(map.year),
    month: Number(map.month),
    day: Number(map.day),
    dateKey: `${map.year}-${map.month}-${map.day}`,
    monthKey: `${map.year}-${map.month}`,
  };
};

/**
 * Normalizes a date or YYYY-MM-DD string into { dateKey: 'YYYY-MM-DD', dateObj: Date (UTC midnight) }.
 */
export const normalizeDateKey = (input) => {
  if (!input) {
    const { dateKey } = getDubaiDateParts();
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
  const dubaiNow = getDubaiDateParts();
  let year = dubaiNow.year;
  let month = dubaiNow.month;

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
 * Adds calendar months to a Date at UTC while clamping day-of-month (e.g. Oct 31 + 1m -> Nov 30).
 */
export const addMonths = (dateObj, months = 1) => {
  const src = new Date(dateObj);
  const year = src.getUTCFullYear();
  const month = src.getUTCMonth() + months;
  const day = src.getUTCDate();
  const lastDayOfTarget = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const d = new Date(src);
  d.setUTCDate(1);
  d.setUTCMonth(month);
  d.setUTCDate(Math.min(day, lastDayOfTarget));
  return d;
};

/**
 * Normalizes a Date or date string to UTC midnight for day-level comparisons.
 */
export const toUtcDayStart = (dateValue) => {
  if (!dateValue) return null;
  const dt = new Date(dateValue);
  if (Number.isNaN(dt.getTime())) return null;
  return new Date(Date.UTC(dt.getUTCFullYear(), dt.getUTCMonth(), dt.getUTCDate()));
};

/**
 * Resolves a student's effective due date; falls back to package duration (1 month for
 * Attendance Count Package, or package months for subscriptions) from lastPaymentDate/joiningDate.
 */
export const getEffectiveDueDate = (student) => {
  if (student?.nextDueDate) return new Date(student.nextDueDate);
  const anchor = student?.lastPaymentDate || student?.joiningDate;
  if (!anchor) return null;
  const months =
    student?.feePaymentType === 'Attendance Count Package'
      ? 1
      : getPackageMonths(student?.feePaymentType);
  return addMonths(anchor, months);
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
