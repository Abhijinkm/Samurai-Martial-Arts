import Student from '../models/Student.js';
import Attendance from '../models/Attendance.js';
import Payment from '../models/Payment.js';
import { getMonthBoundaries, normalizeDateKey, syncExpiredMonthlyFees } from '../utils/helpers.js';
import { computeFeeReminders } from '../utils/reminderHelper.js';

/**
 * GET /api/dashboard
 * Returns real-time statistics aggregated directly from MongoDB.
 */
export const getDashboardStats = async (req, res, next) => {
  try {
    await syncExpiredMonthlyFees();

    const { dateKey: todayKey, dateObj: todayStart } = normalizeDateKey();
    const { start: monthStart, end: monthEnd, monthKey } = getMonthBoundaries();

    const [
      totalStudents,
      activeStudents,
      todayPresent,
      todayAbsent,
      monthlyPaymentsAgg,
      recentPayments,
      recentAdmissions,
      styleDistribution,
      activeMonthlyPending,
      attendanceCountStudents,
    ] = await Promise.all([
      Student.countDocuments(),
      Student.countDocuments({ status: 'Active' }),
      Attendance.countDocuments({ dateKey: todayKey, status: 'Present' }),
      Attendance.countDocuments({ dateKey: todayKey, status: 'Absent' }),
      Payment.aggregate([
        { $match: { paymentDate: { $gte: monthStart, $lte: monthEnd }, status: { $ne: 'Unpaid' } } },
        { $group: { _id: null, total: { $sum: '$amount' }, count: { $sum: 1 } } },
      ]),
      Payment.find({ status: { $ne: 'Unpaid' } })
        .populate('student', 'studentName studentId profilePhoto batch')
        .sort({ paymentDate: -1, createdAt: -1 })
        .limit(6)
        .lean(),
      Student.find()
        .sort({ createdAt: -1 })
        .limit(6)
        .select('studentId studentName profilePhoto martialArtsStyle batch joiningDate feePaymentType monthlyFee status')
        .lean(),
      Student.aggregate([
        { $match: { status: 'Active' } },
        { $group: { _id: '$martialArtsStyle', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
      ]),
      Student.find({
        status: 'Active',
        feePaymentType: { $ne: 'Attendance Count Package' },
        $or: [
          { feeStatus: { $in: ['Pending', 'Expired'] } },
          { nextDueDate: { $lt: todayStart } },
        ],
      })
        .select('monthlyFee')
        .lean(),
      Student.find({
        status: 'Active',
        feePaymentType: 'Attendance Count Package',
      })
        .select('_id pricePerClass monthlyFee')
        .lean(),
    ]);

    // Calculate unbilled attendance fees for Attendance Count Package students
    let attendancePendingCount = 0;
    let attendancePendingAmount = 0;
    if (attendanceCountStudents.length > 0) {
      const studentMap = new Map(
        attendanceCountStudents.map((s) => [
          String(s._id),
          s.pricePerClass || s.monthlyFee || 0,
        ])
      );
      const unbilledAgg = await Attendance.aggregate([
        {
          $match: {
            student: { $in: attendanceCountStudents.map((s) => s._id) },
            status: 'Present',
            billed: false,
          },
        },
        { $group: { _id: '$student', count: { $sum: 1 } } },
      ]);
      for (const row of unbilledAgg) {
        if (row.count > 0) {
          attendancePendingCount += 1;
          attendancePendingAmount += row.count * (studentMap.get(String(row._id)) || 0);
        }
      }
    }

    const monthlyPendingAmount = activeMonthlyPending.reduce(
      (sum, s) => sum + (s.monthlyFee || 0),
      0
    );

    const pendingFeesCount = activeMonthlyPending.length + attendancePendingCount;
    const pendingFeesAmount = monthlyPendingAmount + attendancePendingAmount;
    const monthlyFeeCollection = monthlyPaymentsAgg[0]?.total || 0;

    // Build 6-month revenue trend from real Payment records
    const sixMonthsAgo = new Date(Date.UTC(monthStart.getUTCFullYear(), monthStart.getUTCMonth() - 5, 1));
    const trendAgg = await Payment.aggregate([
      { $match: { paymentDate: { $gte: sixMonthsAgo, $lte: monthEnd }, status: { $ne: 'Unpaid' } } },
      {
        $group: {
          _id: {
            year: { $year: '$paymentDate' },
            month: { $month: '$paymentDate' },
          },
          total: { $sum: '$amount' },
          count: { $sum: 1 },
        },
      },
      { $sort: { '_id.year': 1, '_id.month': 1 } },
    ]);

    const trendMap = new Map(
      trendAgg.map((t) => [
        `${t._id.year}-${String(t._id.month).padStart(2, '0')}`,
        t.total,
      ])
    );

    const revenueTrend = [];
    for (let i = 5; i >= 0; i--) {
      const dt = new Date(Date.UTC(monthStart.getUTCFullYear(), monthStart.getUTCMonth() - i, 1));
      const key = `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}`;
      const label = dt.toLocaleString('en-US', { month: 'short', timeZone: 'UTC' });
      revenueTrend.push({
        month: key,
        label,
        total: trendMap.get(key) || 0,
      });
    }

    const reminderResult = await computeFeeReminders();

    res.json({
      success: true,
      todayKey,
      currentMonth: monthKey,
      stats: {
        totalStudents,
        activeStudents,
        todayPresent,
        todayAbsent,
        monthlyFeeCollection,
        pendingFeesCount,
        pendingFeesAmount,
        dueRemindersCount: reminderResult.summary.total,
      },
      recentPayments,
      recentAdmissions,
      feeReminders: {
        summary: reminderResult.summary,
        items: reminderResult.reminders.slice(0, 6),
      },
      styleDistribution: styleDistribution.map((s) => ({
        style: s._id || 'Unspecified',
        count: s.count,
      })),
      revenueTrend,
    });
  } catch (error) {
    next(error);
  }
};
