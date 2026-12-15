import Student from '../models/Student.js';
import Attendance from '../models/Attendance.js';
import Payment from '../models/Payment.js';
import AccountEntry from '../models/AccountEntry.js';
import {
  getEffectiveDueDate,
  getMonthBoundaries,
  normalizeDateKey,
  syncExpiredMonthlyFees,
  toUtcDayStart,
} from '../utils/helpers.js';
import { computeFeeReminders } from '../utils/reminderHelper.js';
import { getRevenueSummary } from '../utils/revenueHelper.js';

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
      revenueSummary,
      recentPayments,
      recentAdmissions,
      styleDistribution,
      activeStudentsList,
    ] = await Promise.all([
      Student.countDocuments(),
      Student.countDocuments({ status: 'Active' }),
      Attendance.countDocuments({ dateKey: todayKey, status: 'Present' }),
      Attendance.countDocuments({ dateKey: todayKey, status: 'Absent' }),
      getRevenueSummary(monthKey),
      Payment.find()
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
      Student.find({ status: 'Active' })
        .select(
          '_id feePaymentType feeStatus monthlyFee pricePerClass nextDueDate lastPaymentDate joiningDate reminderMode reminderClassCount'
        )
        .lean(),
    ]);

    const activeIds = activeStudentsList.map((s) => s._id);
    const unbilledAgg =
      activeIds.length > 0
        ? await Attendance.aggregate([
            {
              $match: {
                student: { $in: activeIds },
                status: 'Present',
                billed: false,
              },
            },
            { $group: { _id: '$student', count: { $sum: 1 } } },
          ])
        : [];
    const unbilledMap = new Map(unbilledAgg.map((row) => [String(row._id), row.count]));

    let pendingFeesCount = 0;
    let pendingFeesAmount = 0;
    for (const s of activeStudentsList) {
      const count = unbilledMap.get(String(s._id)) || 0;
      const threshold = Number(s.reminderClassCount) > 0 ? Number(s.reminderClassCount) : 8;
      const mode = s.reminderMode || 'both';
      const effectiveDue = getEffectiveDueDate(s);
      const dueStart = toUtcDayStart(effectiveDue);
      const dateDue = Boolean(dueStart && dueStart <= todayStart);

      if (s.feePaymentType !== 'Attendance Count Package') {
        const countDue = mode !== 'date' && count >= threshold;
        const isDue =
          s.feeStatus === 'Pending' || s.feeStatus === 'Expired' || dateDue || countDue;
        if (isDue) {
          pendingFeesCount += 1;
          pendingFeesAmount += Number(s.monthlyFee || 0);
        }
      } else if (count > 0 || dateDue) {
        const rate = s.pricePerClass || s.monthlyFee || 0;
        pendingFeesCount += 1;
        pendingFeesAmount += count > 0 ? count * rate : Number(s.monthlyFee || 0);
      }
    }

    const {
      monthlyFeeCollection,
      monthlyFeeCount,
      totalCollectedFees,
      totalCollectedCount,
      monthlyManualIncome,
      totalMonthlyRevenue,
    } = revenueSummary;

    // Build 6-month revenue trend from real Payment + manual Income records
    const sixMonthsAgo = new Date(
      Date.UTC(monthStart.getUTCFullYear(), monthStart.getUTCMonth() - 5, 1)
    );
    const sixMonthKeys = [];
    for (let i = 5; i >= 0; i--) {
      const dt = new Date(
        Date.UTC(monthStart.getUTCFullYear(), monthStart.getUTCMonth() - i, 1)
      );
      sixMonthKeys.push(
        `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}`
      );
    }

    const [trendAgg, manualTrendAgg] = await Promise.all([
      Payment.aggregate([
        { $match: { paymentDate: { $gte: sixMonthsAgo, $lte: monthEnd } } },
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
      ]),
      AccountEntry.aggregate([
        { $match: { entryType: 'Income', month: { $in: sixMonthKeys } } },
        { $group: { _id: '$month', total: { $sum: '$amount' } } },
      ]),
    ]);

    const trendMap = new Map(
      trendAgg.map((t) => [
        `${t._id.year}-${String(t._id.month).padStart(2, '0')}`,
        t.total,
      ])
    );
    for (const m of manualTrendAgg) {
      trendMap.set(m._id, (trendMap.get(m._id) || 0) + Number(m.total || 0));
    }

    const revenueTrend = [];
    for (let i = 5; i >= 0; i--) {
      const dt = new Date(
        Date.UTC(monthStart.getUTCFullYear(), monthStart.getUTCMonth() - i, 1)
      );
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
        monthlyFeeCount,
        monthlyManualIncome,
        totalMonthlyRevenue,
        totalCollectedFees,
        totalCollectedCount,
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
