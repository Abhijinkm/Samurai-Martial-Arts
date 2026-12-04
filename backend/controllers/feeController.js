import Student from '../models/Student.js';
import Attendance from '../models/Attendance.js';
import Payment from '../models/Payment.js';
import {
  generateReceiptNumber,
  getMonthBoundaries,
  normalizeDateKey,
  syncExpiredMonthlyFees,
} from '../utils/helpers.js';
import { getPackageMonths } from '../config/constants.js';

const addMonths = (dateObj, months = 1) => {
  const d = new Date(dateObj);
  d.setUTCMonth(d.getUTCMonth() + months);
  return d;
};

/**
 * Helper: Computes unbilled Present attendance records and payable amount for Attendance Count students.
 */
const getUnbilledSummaryForStudents = async (students) => {
  const attendanceIds = students
    .filter((s) => s.feePaymentType === 'Attendance Count Package')
    .map((s) => s._id);

  if (attendanceIds.length === 0) return new Map();

  const agg = await Attendance.aggregate([
    {
      $match: {
        student: { $in: attendanceIds },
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

    let overview = students.map((s) => {
      if (s.feePaymentType !== 'Attendance Count Package') {
        const isPending = s.feeStatus === 'Pending' || s.feeStatus === 'Expired';
        return {
          ...s,
          computedFeeStatus: s.feeStatus,
          unbilledClassesCount: 0,
          payableAmount: isPending ? s.monthlyFee : 0,
        };
      }

      const info = unbilledMap.get(String(s._id));
      const unbilledCount = info?.count || 0;
      const rate = s.pricePerClass || s.monthlyFee || 0;
      const payableAmount = unbilledCount * rate;
      const computedFeeStatus = unbilledCount > 0 ? 'Pending' : 'Paid';

      return {
        ...s,
        pricePerClass: rate,
        computedFeeStatus,
        unbilledClassesCount: unbilledCount,
        unbilledPeriodStart: info?.firstDate || null,
        unbilledPeriodEnd: info?.lastDate || null,
        payableAmount,
      };
    });

    if (feeStatus) {
      if (feeStatus === 'Pending') {
        overview = overview.filter(
          (o) => o.computedFeeStatus === 'Pending' || o.computedFeeStatus === 'Expired'
        );
      } else {
        overview = overview.filter((o) => o.computedFeeStatus === feeStatus);
      }
    }

    res.json({
      success: true,
      count: overview.length,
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

    const payDate = paymentDate ? new Date(paymentDate) : new Date();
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
    if (unbilledRecords.length === 0) {
      return res.status(400).json({
        success: false,
        message: 'No unbilled attended classes found for this student.',
      });
    }

    const effectiveRate =
      pricePerClass !== undefined && pricePerClass !== ''
        ? Number(pricePerClass)
        : student.pricePerClass || student.monthlyFee || 0;

    if (Number.isNaN(effectiveRate) || effectiveRate <= 0) {
      return res.status(400).json({
        success: false,
        message: 'Price per class must be greater than 0.',
      });
    }

    const attendedClassesCount = unbilledRecords.length;
    const calculatedTotal = attendedClassesCount * effectiveRate;
    const paymentAmount =
      amount !== undefined && amount !== '' && Number(amount) > 0
        ? Number(amount)
        : calculatedTotal;

    const recordIds = unbilledRecords.map((r) => r._id);
    const periodStart = unbilledRecords[0].date;
    const periodEnd = unbilledRecords[unbilledRecords.length - 1].date;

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
      status: 'Paid',
      notes: notes || '',
      collectedBy: req.admin?._id || null,
    });

    await Attendance.updateMany(
      { _id: { $in: recordIds } },
      { $set: { billed: true, paymentId: payment._id } }
    );

    student.pricePerClass = effectiveRate;
    student.lastPaymentDate = payDate;
    student.feeStatus = 'Paid';
    await student.save();

    return res.status(201).json({
      success: true,
      message: `Collected AED ${paymentAmount.toFixed(2)} for ${attendedClassesCount} attended class(es).`,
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

    const payments = await Payment.find(filter)
      .populate('student', 'studentName studentId martialArtsStyle batch phoneNumber profilePhoto')
      .populate('collectedBy', 'name')
      .sort({ paymentDate: -1, createdAt: -1 })
      .lean();

    const totalAmount = payments.reduce((sum, p) => sum + (p.amount || 0), 0);

    res.json({
      success: true,
      count: payments.length,
      totalAmount,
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
      if (s.feePaymentType !== 'Attendance Count Package') {
        const isDue =
          s.feeStatus === 'Pending' ||
          s.feeStatus === 'Expired' ||
          (s.nextDueDate && new Date(s.nextDueDate) < todayStart);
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
            statusLabel: s.feeStatus === 'Expired' ? 'Expired' : 'Pending',
            nextDueDate: s.nextDueDate,
            lastPaymentDate: s.lastPaymentDate,
            unbilledClassesCount: 0,
            pendingAmount: s.monthlyFee || 0,
          });
        }
      } else {
        const info = unbilledMap.get(String(s._id));
        const count = info?.count || 0;
        if (count > 0) {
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
            statusLabel: `${count} Unbilled Class${count > 1 ? 'es' : ''}`,
            nextDueDate: null,
            lastPaymentDate: s.lastPaymentDate,
            unbilledClassesCount: count,
            pricePerClass: rate,
            pendingAmount: count * rate,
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
