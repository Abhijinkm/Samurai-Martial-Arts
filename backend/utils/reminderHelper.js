import Student from '../models/Student.js';
import Attendance from '../models/Attendance.js';
import { normalizeDateKey, syncExpiredMonthlyFees } from './helpers.js';

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * Computes active fee reminders for both:
 * 1) Class-count-based due triggers (when unbilled Present classes >= reminderClassCount, default 8)
 *    — works for Attendance Count Package AND subscription/monthly packages with count or both mode.
 * 2) Calendar due-date triggers (upcoming within reminderDaysBefore or overdue/expired nextDueDate).
 */
export const computeFeeReminders = async ({ reminderType, urgency } = {}) => {
  await syncExpiredMonthlyFees();

  const { dateObj: todayStart } = normalizeDateKey();
  const activeStudents = await Student.find({ status: 'Active' })
    .sort({ studentName: 1 })
    .lean();

  const activeIds = activeStudents.map((s) => s._id);

  let unbilledMap = new Map();
  if (activeIds.length > 0) {
    const agg = await Attendance.aggregate([
      {
        $match: {
          student: { $in: activeIds },
          status: 'Present',
          billed: false,
        },
      },
      { $group: { _id: '$student', count: { $sum: 1 } } },
    ]);
    unbilledMap = new Map(agg.map((item) => [String(item._id), item.count]));
  }

  let reminders = [];

  for (const s of activeStudents) {
    const isAttendancePkg = s.feePaymentType === 'Attendance Count Package';
    const mode = isAttendancePkg ? 'count' : s.reminderMode || 'both';
    const count = unbilledMap.get(String(s._id)) || 0;
    const threshold = Number(s.reminderClassCount) > 0 ? Number(s.reminderClassCount) : 8;
    const rate = s.pricePerClass || s.monthlyFee || 0;
    const amountDue = isAttendancePkg ? count * rate : s.monthlyFee || 0;

    // 1. Evaluate Attendance Count trigger
    let countReminder = null;
    if (mode === 'count' || mode === 'both') {
      if (count >= threshold) {
        countReminder = {
          _id: s._id,
          studentId: s.studentId,
          studentName: s.studentName,
          profilePhoto: s.profilePhoto,
          phoneNumber: s.phoneNumber,
          parentContactNumber: s.parentContactNumber,
          martialArtsStyle: s.martialArtsStyle,
          feePaymentType: s.feePaymentType,
          reminderMode: mode,
          reminderCategory: 'count',
          urgency: 'due',
          reason: `${count} / ${threshold} classes attended — Fee Due`,
          unbilledClassesCount: count,
          reminderClassCount: threshold,
          pricePerClass: rate,
          monthlyFee: s.monthlyFee || 0,
          amountDue,
          nextDueDate: s.nextDueDate || null,
          daysOffset: 0,
          lastReminderSentAt: s.lastReminderSentAt || null,
        };
      } else if (threshold >= 2 && count === threshold - 1) {
        countReminder = {
          _id: s._id,
          studentId: s.studentId,
          studentName: s.studentName,
          profilePhoto: s.profilePhoto,
          phoneNumber: s.phoneNumber,
          parentContactNumber: s.parentContactNumber,
          martialArtsStyle: s.martialArtsStyle,
          feePaymentType: s.feePaymentType,
          reminderMode: mode,
          reminderCategory: 'count',
          urgency: 'upcoming',
          reason: `${count} / ${threshold} classes attended — 1 class until due`,
          unbilledClassesCount: count,
          reminderClassCount: threshold,
          pricePerClass: rate,
          monthlyFee: s.monthlyFee || 0,
          amountDue,
          nextDueDate: s.nextDueDate || null,
          daysOffset: 1,
          lastReminderSentAt: s.lastReminderSentAt || null,
        };
      }
    }

    // 2. Evaluate Calendar Due Date trigger (Subscription / Monthly Packages)
    let dateReminder = null;
    if (!isAttendancePkg && (mode === 'date' || mode === 'both')) {
      const daysBefore = s.reminderDaysBefore !== undefined ? Number(s.reminderDaysBefore) : 5;
      const nextDue = s.nextDueDate ? new Date(s.nextDueDate) : null;
      const nextDueStart = nextDue
        ? new Date(Date.UTC(nextDue.getUTCFullYear(), nextDue.getUTCMonth(), nextDue.getUTCDate()))
        : null;

      if (s.feeStatus === 'Expired' || (nextDueStart && nextDueStart < todayStart)) {
        const daysOverdue = nextDueStart
          ? Math.max(1, Math.round((todayStart - nextDueStart) / MS_PER_DAY))
          : 0;
        dateReminder = {
          _id: s._id,
          studentId: s.studentId,
          studentName: s.studentName,
          profilePhoto: s.profilePhoto,
          phoneNumber: s.phoneNumber,
          parentContactNumber: s.parentContactNumber,
          martialArtsStyle: s.martialArtsStyle,
          feePaymentType: s.feePaymentType,
          reminderMode: mode,
          reminderCategory: 'monthly',
          urgency: 'due',
          reason: daysOverdue > 0 ? `Overdue by ${daysOverdue} day(s)` : 'Package Expired',
          unbilledClassesCount: count,
          reminderClassCount: threshold,
          monthlyFee: s.monthlyFee || 0,
          amountDue: s.monthlyFee || 0,
          nextDueDate: s.nextDueDate,
          reminderDaysBefore: daysBefore,
          daysOffset: -daysOverdue,
          lastReminderSentAt: s.lastReminderSentAt || null,
        };
      } else if (s.feeStatus === 'Pending') {
        dateReminder = {
          _id: s._id,
          studentId: s.studentId,
          studentName: s.studentName,
          profilePhoto: s.profilePhoto,
          phoneNumber: s.phoneNumber,
          parentContactNumber: s.parentContactNumber,
          martialArtsStyle: s.martialArtsStyle,
          feePaymentType: s.feePaymentType,
          reminderMode: mode,
          reminderCategory: 'monthly',
          urgency: 'due',
          reason: 'Package fee payment pending',
          unbilledClassesCount: count,
          reminderClassCount: threshold,
          monthlyFee: s.monthlyFee || 0,
          amountDue: s.monthlyFee || 0,
          nextDueDate: s.nextDueDate,
          reminderDaysBefore: daysBefore,
          daysOffset: 0,
          lastReminderSentAt: s.lastReminderSentAt || null,
        };
      } else if (nextDueStart) {
        const daysUntilDue = Math.round((nextDueStart - todayStart) / MS_PER_DAY);
        if (daysUntilDue >= 0 && daysUntilDue <= daysBefore) {
          dateReminder = {
            _id: s._id,
            studentId: s.studentId,
            studentName: s.studentName,
            profilePhoto: s.profilePhoto,
            phoneNumber: s.phoneNumber,
            parentContactNumber: s.parentContactNumber,
            martialArtsStyle: s.martialArtsStyle,
            feePaymentType: s.feePaymentType,
            reminderMode: mode,
            reminderCategory: 'monthly',
            urgency: 'upcoming',
            reason: daysUntilDue === 0 ? 'Due Today' : `Due in ${daysUntilDue} day(s)`,
            unbilledClassesCount: count,
            reminderClassCount: threshold,
            monthlyFee: s.monthlyFee || 0,
            amountDue: s.monthlyFee || 0,
            nextDueDate: s.nextDueDate,
            reminderDaysBefore: daysBefore,
            daysOffset: daysUntilDue,
            lastReminderSentAt: s.lastReminderSentAt || null,
          };
        }
      }
    }

    // Merge without duplicates: prefer 'due' over 'upcoming', and count when count threshold reached
    if (countReminder && dateReminder) {
      if (countReminder.urgency === 'due') {
        reminders.push(countReminder);
      } else if (dateReminder.urgency === 'due') {
        reminders.push(dateReminder);
      } else {
        reminders.push(countReminder);
      }
    } else if (countReminder) {
      reminders.push(countReminder);
    } else if (dateReminder) {
      reminders.push(dateReminder);
    }
  }

  reminders.sort((a, b) => {
    if (a.urgency !== b.urgency) return a.urgency === 'due' ? -1 : 1;
    return a.daysOffset - b.daysOffset;
  });

  const summary = {
    total: reminders.length,
    dueNowCount: reminders.filter((r) => r.urgency === 'due').length,
    upcomingCount: reminders.filter((r) => r.urgency === 'upcoming').length,
    countBasedCount: reminders.filter((r) => r.reminderCategory === 'count').length,
    monthlyBasedCount: reminders.filter((r) => r.reminderCategory === 'monthly').length,
    totalDueAmount: reminders.reduce((sum, r) => sum + (r.amountDue || 0), 0),
  };

  if (reminderType) {
    reminders = reminders.filter((r) => r.reminderCategory === reminderType);
  }
  if (urgency) {
    reminders = reminders.filter((r) => r.urgency === urgency);
  }

  return { reminders, summary };
};
