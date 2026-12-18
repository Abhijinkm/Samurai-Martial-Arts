import Student from '../models/Student.js';
import Attendance from '../models/Attendance.js';
import Payment from '../models/Payment.js';
import {
  addMonths,
  generateReceiptNumber,
  getEffectiveDueDate,
  getMonthBoundaries,
  normalizeDateKey,
  syncExpiredMonthlyFees,
  toUtcDayStart,
} from '../utils/helpers.js';
import { computeFeeReminders } from '../utils/reminderHelper.js';
import { getRevenueSummary } from '../utils/revenueHelper.js';
import { getPackageMonths } from '../config/constants.js';

/**
 * Helper: Computes unbilled Present attendance records and payable amount for Attendance Count students.
 */
const getUnbilledSummaryForStudents = async (students) => {
  const studentIds = students.map((s) => s._id);

  if (studentIds.length === 0) return new Map();

  const agg = await Attendance.aggregate([
    {
      $match: {
        student: { $in: studentIds },
        status: 'Present',
        billed: false,
      },
    },
    {
      $group: {
        _id: '$student',
        count: { $sum: 1 },
        firstDate: { $min: '$date' },
        lastDate: { $max: '$date' },
      },
    },
  ]);

  return new Map(agg.map((item) => [String(item._id), item]));
};

/**
 * GET /api/fees/overview
 * Returns active students with real-time fee status, next due date, or unbilled attended classes.
 */
export const getFeeOverview = async (req, res, next) => {
  try {
    await syncExpiredMonthlyFees();

    const { search, feePaymentType, feeStatus, batch } = req.query;
    const filter = { status: 'Active' };

    if (search && search.trim()) {
      const regex = new RegExp(search.trim(), 'i');
      filter.$or = [{ studentName: regex }, { studentId: regex }, { phoneNumber: regex }];
    }
    if (feePaymentType) filter.feePaymentType = feePaymentType;
    if (batch) filter.batch = batch;

    const students = await Student.find(filter).sort({ studentName: 1 }).lean();
    const unbilledMap = await getUnbilledSummaryForStudents(students);
    const { dateObj: todayStart } = normalizeDateKey();

    let overview = students.map((s) => {
      const info = unbilledMap.get(String(s._id));
      const unbilledCount = info?.count || 0;
      const threshold = Number(s.reminderClassCount) > 0 ? Number(s.reminderClassCount) : 8;
      const mode = s.reminderMode || 'both';

      if (s.feePaymentType !== 'Attendance Count Package') {
        const effectiveDue = getEffectiveDueDate(s);
        const dueStart = toUtcDayStart(effectiveDue);
        const dateDue = Boolean(dueStart && dueStart <= todayStart);
        const countDue = mode !== 'date' && unbilledCount >= threshold;
        const isPending =
          s.feeStatus === 'Pending' || s.feeStatus === 'Expired' || dateDue || countDue;
        return {
          ...s,
          nextDueDate: effectiveDue,
          computedFeeStatus:
            s.feeStatus === 'Paid' && dateDue
              ? 'Expired'
              : countDue && s.feeStatus === 'Paid'
              ? 'Due (Count)'
              : s.feeStatus,
          unbilledClassesCount: unbilledCount,
          reminderClassCount: threshold,
          payableAmount: isPending ? s.monthlyFee : 0,
        };
      }

      const rate = s.pricePerClass || s.monthlyFee || 0;
      const effectiveDue = getEffectiveDueDate(s);
      const dueStart = toUtcDayStart(effectiveDue);
      const monthDue = Boolean(dueStart && dueStart <= todayStart);
      const countDue = mode !== 'date' && unbilledCount >= threshold;
      const payableAmount =
        unbilledCount > 0 ? unbilledCount * rate : monthDue ? s.monthlyFee || 0 : 0;
      const computedFeeStatus = monthDue
        ? 'Due (1 Month)'
        : countDue
        ? 'Due (Count)'
        : unbilledCount > 0
        ? 'Pending'
        : 'Paid';

      return {
        ...s,
        pricePerClass: rate,
        nextDueDate: effectiveDue,
        computedFeeStatus,
        unbilledClassesCount: unbilledCount,
        reminderClassCount: threshold,
        unbilledPeriodStart: info?.firstDate || null,
        unbilledPeriodEnd: info?.lastDate || null,
        payableAmount,
      };
    });

    if (feeStatus) {
      if (feeStatus === 'Pending') {
        overview = overview.filter(
          (o) =>
            o.computedFeeStatus === 'Pending' ||
            o.computedFeeStatus === 'Expired' ||
            o.computedFeeStatus === 'Due (Count)' ||
            o.computedFeeStatus === 'Due (1 Month)'
        );
      } else {
        overview = overview.filter((o) => o.computedFeeStatus === feeStatus);
      }
    }

    const summary = await getRevenueSummary();

    res.json({
      success: true,
      count: overview.length,
      summary,
      students: overview,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/fees/unbilled/:studentId
 * Returns unbilled Present attendance details for an Attendance Count Package student.
 */
export const getStudentUnbilledClasses = async (req, res, next) => {
  try {
    const student = await Student.findById(req.params.studentId).lean();
    if (!student) {
      return res.status(404).json({ success: false, message: 'Student not found.' });
    }

    const unbilledRecords = await Attendance.find({
      student: student._id,
      status: 'Present',
      billed: false,
    })
      .sort({ dateKey: 1 })
      .lean();

    const pricePerClass = student.pricePerClass || student.monthlyFee || 0;
    const attendedClassesCount = unbilledRecords.length;

    res.json({
      success: true,
      student,
      attendedClassesCount,
      pricePerClass,
      totalPayable: attendedClassesCount * pricePerClass,
      records: unbilledRecords,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/fees/collect
 * Collect payment for either Monthly Package or Attendance Count Package.
 */
export const collectPayment = async (req, res, next) => {
  try {
    const {
      studentId,
      paymentDate,
      paymentMethod,
      amount,
      nextDueDate,
      billingMonth,
      pricePerClass,
      notes,
      attendanceIds,
    } = req.body;

    const student = await Student.findById(studentId);
    if (!student) {
      return res.status(404).json({ success: false, message: 'Student not found.' });
    }

    const payDate = paymentDate ? normalizeDateKey(paymentDate).dateObj : normalizeDateKey().dateObj;
    const receiptNumber = await generateReceiptNumber();

    if (student.feePaymentType !== 'Attendance Count Package') {
      const paymentAmount = amount !== undefined && amount !== '' ? Number(amount) : student.monthlyFee;
      if (Number.isNaN(paymentAmount) || paymentAmount <= 0) {
        return res.status(400).json({
          success: false,
          message: 'Payment amount must be greater than 0.',
        });
      }

      const packageMonths = getPackageMonths(student.feePaymentType);
      const computedNextDue = nextDueDate ? new Date(nextDueDate) : addMonths(payDate, packageMonths);
      const monthStr = billingMonth || payDate.toISOString().slice(0, 7);

      const payment = await Payment.create({
        receiptNumber,
        student: student._id,
        studentId: student.studentId,
        studentName: student.studentName,
        feePaymentType: student.feePaymentType,
        amount: paymentAmount,
        paymentDate: payDate,
        paymentMethod: paymentMethod || 'Cash',
        billingMonth: monthStr,
        nextDueDate: computedNextDue,
        status: 'Paid',
        notes: notes || '',
        collectedBy: req.admin?._id || null,
      });

      student.feeStatus = 'Paid';
      student.lastPaymentDate = payDate;
      student.nextDueDate = computedNextDue;
      await student.save();

      // Reset unbilled Present cycle count for subscription/count-tracked students
      await Attendance.updateMany(
        { student: student._id, status: 'Present', billed: false },
        { $set: { billed: true, paymentId: payment._id } }
      );

      return res.status(201).json({
        success: true,
        message: `${student.feePaymentType} fee of AED ${paymentAmount.toFixed(2)} collected for ${student.studentName}.`,
        payment,
        student,
      });
    }

    // Method 2: Attendance Count Package
    const query = {
      student: student._id,
      status: 'Present',
      billed: false,
    };
    if (Array.isArray(attendanceIds) && attendanceIds.length > 0) {
      query._id = { $in: attendanceIds };
    }

    const unbilledRecords = await Attendance.find(query).sort({ dateKey: 1 });
    const hasExplicitAmount =
      amount !== undefined && amount !== '' && !Number.isNaN(Number(amount)) && Number(amount) > 0;

    if (unbilledRecords.length === 0 && !hasExplicitAmount) {
      return res.status(400).json({
        success: false,
        message: 'No unbilled attended classes found for this student.',
      });
    }

    const effectiveRate =
      pricePerClass !== undefined && pricePerClass !== ''
        ? Number(pricePerClass)
        : student.pricePerClass || student.monthlyFee || 0;

    if (unbilledRecords.length > 0 && (Number.isNaN(effectiveRate) || effectiveRate <= 0)) {
      return res.status(400).json({
        success: false,
        message: 'Price per class must be greater than 0.',
      });
    }

    const attendedClassesCount = unbilledRecords.length;
    const calculatedTotal = attendedClassesCount * effectiveRate;
    const paymentAmount = hasExplicitAmount ? Number(amount) : calculatedTotal;

    const recordIds = unbilledRecords.map((r) => r._id);
    const periodStart = unbilledRecords.length > 0 ? unbilledRecords[0].date : payDate;
    const periodEnd =
      unbilledRecords.length > 0 ? unbilledRecords[unbilledRecords.length - 1].date : payDate;
    const computedNextDue = nextDueDate ? new Date(nextDueDate) : addMonths(payDate, 1);

    const payment = await Payment.create({
      receiptNumber,
      student: student._id,
      studentId: student.studentId,
      studentName: student.studentName,
      feePaymentType: 'Attendance Count Package',
      amount: paymentAmount,
      paymentDate: payDate,
      paymentMethod: paymentMethod || 'Cash',
      attendedClassesCount,
      pricePerClass: effectiveRate,
      attendanceIds: recordIds,
      periodStart,
      periodEnd,
      nextDueDate: computedNextDue,
      status: 'Paid',
      notes: notes || '',
      collectedBy: req.admin?._id || null,
    });

    if (recordIds.length > 0) {
      await Attendance.updateMany(
        { _id: { $in: recordIds } },
        { $set: { billed: true, paymentId: payment._id } }
      );
    }

    if (effectiveRate > 0) {
      student.pricePerClass = effectiveRate;
    }
    student.lastPaymentDate = payDate;
    student.nextDueDate = computedNextDue;
    student.feeStatus = 'Paid';
    await student.save();

    return res.status(201).json({
      success: true,
      message:
        attendedClassesCount > 0
          ? `Collected AED ${paymentAmount.toFixed(2)} for ${attendedClassesCount} attended class(es).`
          : `Collected AED ${paymentAmount.toFixed(2)} for 1-month cycle renewal.`,
      payment,
      student,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/fees/payments
 */
export const getPayments = async (req, res, next) => {
  try {
    const { studentId, feePaymentType, month, search } = req.query;
    const filter = {};

    if (studentId) filter.student = studentId;
    if (feePaymentType) filter.feePaymentType = feePaymentType;

    if (month && /^\d{4}-\d{2}$/.test(month)) {
      const { start, end } = getMonthBoundaries(month);
      filter.paymentDate = { $gte: start, $lte: end };
    }

    if (search && search.trim()) {
      const regex = new RegExp(search.trim(), 'i');
      filter.$or = [
        { receiptNumber: regex },
        { studentName: regex },
        { studentId: regex },
      ];
    }

    const [payments, summary] = await Promise.all([
      Payment.find(filter)
        .populate('student', 'studentName studentId martialArtsStyle batch phoneNumber profilePhoto')
        .populate('collectedBy', 'name')
        .sort({ paymentDate: -1, createdAt: -1 })
        .lean(),
      getRevenueSummary(month && /^\d{4}-\d{2}$/.test(month) ? month : undefined),
    ]);

    const totalAmount = payments.reduce((sum, p) => sum + (p.amount || 0), 0);

    res.json({
      success: true,
      count: payments.length,
      totalAmount,
      summary,
      payments,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/fees/receipt/:id
 */
export const getReceiptById = async (req, res, next) => {
  try {
    const payment = await Payment.findById(req.params.id)
      .populate('student', 'studentId studentName phoneNumber parentContactNumber address martialArtsStyle batch')
      .populate('collectedBy', 'name email dojoLocation')
      .lean();

    if (!payment) {
      return res.status(404).json({ success: false, message: 'Payment receipt not found.' });
    }

    res.json({
      success: true,
      receipt: payment,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * DELETE /api/fees/payments/:id
 * Deletes a mistaken/duplicate payment receipt, unbills linked attendance records,
 * and recalculates the student's fee status and nextDueDate from remaining payments.
 */
export const deletePayment = async (req, res, next) => {
  try {
    const payment = await Payment.findById(req.params.id);
    if (!payment) {
      return res.status(404).json({ success: false, message: 'Payment receipt not found.' });
    }

    const studentId = payment.student;
    await Promise.all([
      Attendance.updateMany(
        { paymentId: payment._id },
        { $set: { billed: false, paymentId: null } }
      ),
      Payment.deleteOne({ _id: payment._id }),
    ]);

    const student = await Student.findById(studentId);
    if (student) {
      const latestPayment = await Payment.findOne({ student: student._id })
        .sort({ paymentDate: -1, createdAt: -1 })
        .lean();

      if (latestPayment) {
        student.lastPaymentDate = latestPayment.paymentDate;
        student.nextDueDate =
          latestPayment.nextDueDate ||
          (student.feePaymentType === 'Attendance Count Package'
            ? addMonths(latestPayment.paymentDate, 1)
            : addMonths(latestPayment.paymentDate, getPackageMonths(student.feePaymentType)));
        const { dateObj: todayStart } = normalizeDateKey();
        const dueStart = toUtcDayStart(student.nextDueDate);
        student.feeStatus = dueStart && dueStart < todayStart ? 'Expired' : 'Paid';
      } else {
        student.lastPaymentDate = null;
        student.feeStatus = 'Pending';
        student.nextDueDate =
          student.feePaymentType === 'Attendance Count Package'
            ? addMonths(student.joiningDate || new Date(), 1)
            : student.joiningDate || null;
      }
      await student.save();
    }

    res.json({
      success: true,
      message: `Deleted receipt ${payment.receiptNumber} (${payment.studentName}).`,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/fees/pending
 */
export const getPendingFees = async (req, res, next) => {
  try {
    await syncExpiredMonthlyFees();

    const activeStudents = await Student.find({ status: 'Active' }).sort({ studentName: 1 }).lean();
    const unbilledMap = await getUnbilledSummaryForStudents(activeStudents);
    const { dateObj: todayStart } = normalizeDateKey();

    const pendingList = [];

    for (const s of activeStudents) {
      const info = unbilledMap.get(String(s._id));
      const count = info?.count || 0;
      const threshold = Number(s.reminderClassCount) > 0 ? Number(s.reminderClassCount) : 8;
      const mode = s.reminderMode || 'both';

      if (s.feePaymentType !== 'Attendance Count Package') {
        const effectiveDue = getEffectiveDueDate(s);
        const dueStart = toUtcDayStart(effectiveDue);
        const dateDue = Boolean(dueStart && dueStart <= todayStart);
        const countDue = mode !== 'date' && count >= threshold;
        const isDue =
          s.feeStatus === 'Pending' || s.feeStatus === 'Expired' || countDue || dateDue;
        if (isDue) {
          pendingList.push({
            _id: s._id,
            studentId: s.studentId,
            studentName: s.studentName,
            phoneNumber: s.phoneNumber,
            parentContactNumber: s.parentContactNumber,
            batch: s.batch,
            martialArtsStyle: s.martialArtsStyle,
            feePaymentType: s.feePaymentType,
            statusLabel: countDue
              ? `${count}/${threshold} Classes Reached`
              : s.feeStatus === 'Expired' || (s.feeStatus === 'Paid' && dateDue)
              ? 'Expired'
              : 'Pending',
            nextDueDate: effectiveDue,
            lastPaymentDate: s.lastPaymentDate,
            unbilledClassesCount: count,
            pendingAmount: s.monthlyFee || 0,
          });
        }
      } else {
        const effectiveDue = getEffectiveDueDate(s);
        const dueStart = toUtcDayStart(effectiveDue);
        const monthDue = Boolean(dueStart && dueStart <= todayStart);
        if (count > 0 || monthDue) {
          const rate = s.pricePerClass || s.monthlyFee || 0;
          pendingList.push({
            _id: s._id,
            studentId: s.studentId,
            studentName: s.studentName,
            phoneNumber: s.phoneNumber,
            parentContactNumber: s.parentContactNumber,
            batch: s.batch,
            martialArtsStyle: s.martialArtsStyle,
            feePaymentType: s.feePaymentType,
            statusLabel: monthDue
              ? `1 Month Passed (${count}/${threshold} classes)`
              : `${count} Unbilled Class${count > 1 ? 'es' : ''}`,
            nextDueDate: effectiveDue,
            lastPaymentDate: s.lastPaymentDate,
            unbilledClassesCount: count,
            pricePerClass: rate,
            pendingAmount: count > 0 ? count * rate : s.monthlyFee || 0,
          });
        }
      }
    }

    const totalPendingAmount = pendingList.reduce((sum, item) => sum + item.pendingAmount, 0);

    res.json({
      success: true,
      count: pendingList.length,
      totalPendingAmount,
      pendingFees: pendingList,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/fees/reminders
 * Returns count-based and monthly/subscription fee due reminders.
 */
export const getFeeReminders = async (req, res, next) => {
  try {
    const { reminderType, urgency } = req.query;
    const data = await computeFeeReminders({ reminderType, urgency });
    res.json({
      success: true,
      ...data,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/fees/reminders/:studentId/mark-sent
 * Logs the timestamp when a fee reminder was sent to the student/parent.
 */
export const markReminderSent = async (req, res, next) => {
  try {
    const student = await Student.findByIdAndUpdate(
      req.params.studentId,
      { $set: { lastReminderSentAt: new Date() } },
      { new: true }
    );
    if (!student) {
      return res.status(404).json({ success: false, message: 'Student not found.' });
    }
    res.json({
      success: true,
      message: `Reminder logged for ${student.studentName}.`,
      lastReminderSentAt: student.lastReminderSentAt,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/fees/quick-renew/:studentId
 * 1-Click Same-Fee Renewal for Monthly / Subscription Package students.
 */
export const quickRenewMonthlyFee = async (req, res, next) => {
  try {
    const student = await Student.findById(req.params.studentId);
    if (!student) {
      return res.status(404).json({ success: false, message: 'Student not found.' });
    }
    if (student.feePaymentType === 'Attendance Count Package') {
      return res.status(400).json({
        success: false,
        message: 'Quick same-fee renewal applies to monthly/subscription packages only.',
      });
    }

    const amount = Number(student.monthlyFee || 0);
    if (amount <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Student package fee must be greater than 0.',
      });
    }

    const { dateKey: todayKey, dateObj: todayStart } = normalizeDateKey();
    const payDate = todayStart;
    const months = getPackageMonths(student.feePaymentType);

    // If renewing ahead of expiry, extend from existing nextDueDate; otherwise from today
    const anchorDate =
      student.nextDueDate && new Date(student.nextDueDate) > todayStart
        ? new Date(student.nextDueDate)
        : payDate;
    const nextDueDate = addMonths(anchorDate, months);
    const receiptNumber = await generateReceiptNumber();

    const payment = await Payment.create({
      receiptNumber,
      student: student._id,
      studentId: student.studentId,
      studentName: student.studentName,
      feePaymentType: student.feePaymentType,
      amount,
      paymentDate: payDate,
      paymentMethod: req.body.paymentMethod || 'Cash',
      billingMonth: todayKey.slice(0, 7),
      nextDueDate,
      status: 'Paid',
      notes: 'Quick Renew (Same Monthly Fee)',
      collectedBy: req.admin?._id || null,
    });

    student.feeStatus = 'Paid';
    student.lastPaymentDate = payDate;
    student.nextDueDate = nextDueDate;
    await student.save();

    // Reset unbilled Present cycle count upon renewal
    await Attendance.updateMany(
      { student: student._id, status: 'Present', billed: false },
      { $set: { billed: true, paymentId: payment._id } }
    );

    const populatedReceipt = await Payment.findById(payment._id)
      .populate('student', 'studentId studentName phoneNumber parentContactNumber martialArtsStyle')
      .populate('collectedBy', 'name email dojoLocation')
      .lean();

    res.status(201).json({
      success: true,
      message: `Renewed ${student.feePaymentType} (AED ${amount.toFixed(2)}) for ${student.studentName}.`,
      payment: populatedReceipt,
      student,
    });
  } catch (error) {
    next(error);
  }
};
