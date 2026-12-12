import Student from '../models/Student.js';
import Attendance from '../models/Attendance.js';
import {
  getEffectiveDueDate,
  normalizeDateKey,
  syncExpiredMonthlyFees,
  toUtcDayStart,
} from './helpers.js';

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * Computes active fee reminders for both:
 * 1) Class-count-based due triggers (when unbilled Present classes >= reminderClassCount, default 8)
 *    — 8 classes = 1 month duration.
 * 2) Calendar 1-month / package due-date triggers (when 1 month or package duration completes,
 *    or within reminderDaysBefore upcoming window) — active for both Subscription & Attendance Count packages.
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
    const mode = s.reminderMode || 'both';
    const count = unbilledMap.get(String(s._id)) || 0;
    const threshold = Number(s.reminderClassCount) > 0 ? Number(s.reminderClassCount) : 8;
    const rate = s.pricePerClass || s.monthlyFee || 0;
    const effectiveDue = getEffectiveDueDate(s);
    const nextDueStart = toUtcDayStart(effectiveDue);
    const attendanceAmountDue = count > 0 ? count * rate : s.monthlyFee || 0;
    const amountDue = isAttendancePkg ? count * rate : s.monthlyFee || 0;

    // 1. Evaluate Attendance Count trigger (default 8 classes = 1 month)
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
          nextDueDate: effectiveDue,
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
          nextDueDate: effectiveDue,
          daysOffset: 1,
          lastReminderSentAt: s.lastReminderSentAt || null,
        };
      }
    }

    // 2. Evaluate 1-Month / Package Calendar Due Date trigger
    // Once a student's due date / 1-month duration has passed (or package is Pending/Expired),
    // always show the due reminder even if an older record had reminderMode saved as 'count'.
    let dateReminder = null;
    const isDueByDateOrStatus =
      (!isAttendancePkg && (s.feeStatus === 'Expired' || s.feeStatus === 'Pending')) ||
      Boolean(nextDueStart && nextDueStart <= todayStart);

    if (mode === 'date' || mode === 'both' || isDueByDateOrStatus) {
      const daysBefore = s.reminderDaysBefore !== undefined ? Number(s.reminderDaysBefore) : 5;
      const dateAmountDue = isAttendancePkg ? attendanceAmountDue : s.monthlyFee || 0;

      if ((!isAttendancePkg && s.feeStatus === 'Expired') || (nextDueStart && nextDueStart <= todayStart)) {
        const daysOverdue = nextDueStart
          ? Math.max(0, Math.round((todayStart - nextDueStart) / MS_PER_DAY))
          : 0;
        const reason = isAttendancePkg
          ? daysOverdue > 0
            ? `1 Month Passed (${daysOverdue}d overdue • ${count}/${threshold} classes)`
            : `1 Month Duration Completed (${count}/${threshold} classes) — Fee Due`
          : daysOverdue > 0
          ? `Overdue by ${daysOverdue} day(s)`
          : nextDueStart
          ? '1 Month / Package Due Today'
          : 'Package Expired';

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
          reason,
          unbilledClassesCount: count,
          reminderClassCount: threshold,
          pricePerClass: rate,
          monthlyFee: s.monthlyFee || 0,
          amountDue: dateAmountDue,
          nextDueDate: effectiveDue,
          reminderDaysBefore: daysBefore,
          daysOffset: -daysOverdue,
          lastReminderSentAt: s.lastReminderSentAt || null,
        };
      } else if (!isAttendancePkg && s.feeStatus === 'Pending') {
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
          nextDueDate: effectiveDue,
          reminderDaysBefore: daysBefore,
          daysOffset: 0,
          lastReminderSentAt: s.lastReminderSentAt || null,
        };
      } else if (nextDueStart) {
        const daysUntilDue = Math.round((nextDueStart - todayStart) / MS_PER_DAY);
        if (daysUntilDue > 0 && daysUntilDue <= daysBefore) {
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
            reason: isAttendancePkg
              ? `1 Month due in ${daysUntilDue} day(s) (${count}/${threshold} classes)`
              : `Due in ${daysUntilDue} day(s)`,
            unbilledClassesCount: count,
            reminderClassCount: threshold,
            pricePerClass: rate,
            monthlyFee: s.monthlyFee || 0,
            amountDue: dateAmountDue,
            nextDueDate: effectiveDue,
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
