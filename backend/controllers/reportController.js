import Student from '../models/Student.js';
import Attendance from '../models/Attendance.js';
import Payment from '../models/Payment.js';
import {
  getEffectiveDueDate,
  getMonthBoundaries,
  normalizeDateKey,
  syncExpiredMonthlyFees,
  toUtcDayStart,
} from '../utils/helpers.js';
import { getRevenueSummary } from '../utils/revenueHelper.js';

/**
 * GET /api/reports/attendance/daily?date=YYYY-MM-DD&batch=...
 */
export const getDailyAttendanceReport = async (req, res, next) => {
  try {
    const { date, batch } = req.query;
    const { dateKey } = normalizeDateKey(date);

    const filter = { dateKey };
    if (batch) filter.batch = batch;

    const records = await Attendance.find(filter)
      .populate('student', 'studentId studentName martialArtsStyle batch phoneNumber')
      .sort({ batch: 1, studentId: 1 })
      .lean();

    const presentCount = records.filter((r) => r.status === 'Present').length;
    const absentCount = records.filter((r) => r.status === 'Absent').length;

    res.json({
      success: true,
      dateKey,
      summary: {
        totalMarked: records.length,
        presentCount,
        absentCount,
        attendanceRate: records.length > 0 ? Math.round((presentCount / records.length) * 100) : 0,
      },
      records: records.map((r) => ({
        _id: r._id,
        dateKey: r.dateKey,
        studentId: r.student?.studentId || r.studentId,
        studentName: r.student?.studentName || 'Unknown',
        martialArtsStyle: r.student?.martialArtsStyle || '-',
        batch: r.batch,
        status: r.status,
        billed: r.billed,
        remarks: r.remarks || '',
      })),
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/reports/attendance/monthly?month=YYYY-MM&batch=...
 */
export const getMonthlyAttendanceReport = async (req, res, next) => {
  try {
    const { month, batch } = req.query;
    const { monthKey, start, end } = getMonthBoundaries(month);

    const studentFilter = {};
    if (batch) studentFilter.batch = batch;

    const students = await Student.find(studentFilter).sort({ studentName: 1 }).lean();
    const attendanceRecords = await Attendance.find({
      student: { $in: students.map((s) => s._id) },
      date: { $gte: start, $lte: end },
    }).lean();

    const grouped = new Map();
    for (const r of attendanceRecords) {
      const k = String(r.student);
      if (!grouped.has(k)) grouped.set(k, { present: 0, absent: 0 });
      if (r.status === 'Present') grouped.get(k).present += 1;
      else grouped.get(k).absent += 1;
    }

    const rows = students.map((s) => {
      const stats = grouped.get(String(s._id)) || { present: 0, absent: 0 };
      const total = stats.present + stats.absent;
      return {
        _id: s._id,
        studentId: s.studentId,
        studentName: s.studentName,
        martialArtsStyle: s.martialArtsStyle,
        batch: s.batch,
        status: s.status,
        presentDays: stats.present,
        absentDays: stats.absent,
        totalMarkedDays: total,
        attendanceRate: total > 0 ? Math.round((stats.present / total) * 100) : 0,
      };
    });

    const totalPresent = rows.reduce((sum, r) => sum + r.presentDays, 0);
    const totalAbsent = rows.reduce((sum, r) => sum + r.absentDays, 0);

    res.json({
      success: true,
      month: monthKey,
      summary: {
        totalStudents: rows.length,
        totalPresent,
        totalAbsent,
        overallRate:
          totalPresent + totalAbsent > 0
            ? Math.round((totalPresent / (totalPresent + totalAbsent)) * 100)
            : 0,
      },
      records: rows,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/reports/fees/monthly?month=YYYY-MM&feePaymentType=...
 */
export const getMonthlyFeeCollectionReport = async (req, res, next) => {
  try {
    const { month, feePaymentType } = req.query;
    const { monthKey, start, end } = getMonthBoundaries(month);

    const filter = {
      paymentDate: { $gte: start, $lte: end },
    };
    if (feePaymentType) filter.feePaymentType = feePaymentType;

    const [payments, revSummary] = await Promise.all([
      Payment.find(filter)
        .populate('student', 'martialArtsStyle batch')
        .sort({ paymentDate: -1 })
        .lean(),
      getRevenueSummary(monthKey),
    ]);

    const totalCollected = payments.reduce((sum, p) => sum + (p.amount || 0), 0);
    const monthlyPackageTotal = payments
      .filter((p) => p.feePaymentType !== 'Attendance Count Package')
      .reduce((sum, p) => sum + (p.amount || 0), 0);
    const attendancePackageTotal = payments
      .filter((p) => p.feePaymentType === 'Attendance Count Package')
      .reduce((sum, p) => sum + (p.amount || 0), 0);

    res.json({
      success: true,
      month: monthKey,
      summary: {
        totalTransactions: payments.length,
        totalCollected,
        monthlyPackageTotal,
        attendancePackageTotal,
        monthlyManualIncome: revSummary.monthlyManualIncome,
        totalMonthlyRevenue: revSummary.totalMonthlyRevenue,
        totalCollectedAllTime: revSummary.totalCollectedFees,
        totalReceiptsAllTime: revSummary.totalCollectedCount,
      },
      records: payments.map((p) => ({
        _id: p._id,
        receiptNumber: p.receiptNumber,
        studentId: p.studentId,
        studentName: p.studentName,
        batch: p.student?.batch || '-',
        martialArtsStyle: p.student?.martialArtsStyle || '-',
        feePaymentType: p.feePaymentType,
        paymentMethod: p.paymentMethod,
        paymentDate: p.paymentDate,
        attendedClassesCount: p.attendedClassesCount || 0,
        amount: p.amount,
      })),
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/reports/fees/pending?batch=...
 */
export const getPendingPaymentReport = async (req, res, next) => {
  try {
    await syncExpiredMonthlyFees();

    const { batch } = req.query;
    const filter = { status: 'Active' };
    if (batch) filter.batch = batch;

    const students = await Student.find(filter).sort({ studentName: 1 }).lean();
    const { dateObj: todayStart } = normalizeDateKey();

    const attendanceCountIds = students
      .filter((s) => s.feePaymentType === 'Attendance Count Package')
      .map((s) => s._id);

    const unbilledAgg =
      attendanceCountIds.length > 0
        ? await Attendance.aggregate([
            {
              $match: {
                student: { $in: attendanceCountIds },
                status: 'Present',
                billed: false,
              },
            },
            { $group: { _id: '$student', count: { $sum: 1 } } },
          ])
        : [];
    const unbilledMap = new Map(unbilledAgg.map((r) => [String(r._id), r.count]));

    const records = [];
    for (const s of students) {
      if (s.feePaymentType !== 'Attendance Count Package') {
        const effectiveDue = getEffectiveDueDate(s);
        const dueStart = toUtcDayStart(effectiveDue);
        const dateDue = Boolean(dueStart && dueStart <= todayStart);
        const isPending = s.feeStatus === 'Pending' || s.feeStatus === 'Expired' || dateDue;
        if (isPending) {
          records.push({
            _id: s._id,
            studentId: s.studentId,
            studentName: s.studentName,
            phoneNumber: s.phoneNumber,
            parentContactNumber: s.parentContactNumber,
            batch: s.batch,
            martialArtsStyle: s.martialArtsStyle,
            feePaymentType: s.feePaymentType,
            dueStatus:
              s.feeStatus === 'Expired' || (s.feeStatus === 'Paid' && dateDue)
                ? 'Expired'
                : 'Pending',
            nextDueDate: effectiveDue,
            unbilledClasses: 0,
            pendingAmount: s.monthlyFee || 0,
          });
        }
      } else {
        const count = unbilledMap.get(String(s._id)) || 0;
        const threshold = Number(s.reminderClassCount) > 0 ? Number(s.reminderClassCount) : 8;
        const effectiveDue = getEffectiveDueDate(s);
        const dueStart = toUtcDayStart(effectiveDue);
        const monthDue = Boolean(dueStart && dueStart <= todayStart);
        if (count > 0 || monthDue) {
          const rate = s.pricePerClass || s.monthlyFee || 0;
          records.push({
            _id: s._id,
            studentId: s.studentId,
            studentName: s.studentName,
            phoneNumber: s.phoneNumber,
            parentContactNumber: s.parentContactNumber,
            batch: s.batch,
            martialArtsStyle: s.martialArtsStyle,
            feePaymentType: s.feePaymentType,
            dueStatus: monthDue
              ? `1 Month Passed (${count}/${threshold} classes)`
              : `${count} Unbilled Class(es)`,
            nextDueDate: effectiveDue,
            unbilledClasses: count,
            pendingAmount: count > 0 ? count * rate : s.monthlyFee || 0,
          });
        }
      }
    }

    const totalPendingAmount = records.reduce((sum, r) => sum + r.pendingAmount, 0);

    res.json({
      success: true,
      summary: {
        totalPendingStudents: records.length,
        totalPendingAmount,
      },
      records,
    });
  } catch (error) {
    next(error);
  }
};
