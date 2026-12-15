import Payment from '../models/Payment.js';
import AccountEntry from '../models/AccountEntry.js';
import { getMonthBoundaries } from './helpers.js';

/**
 * Returns authoritative monthly revenue and all-time fee collection totals.
 * Total Monthly Revenue = Selected Month Fee Receipts + Manual Daily Income entries.
 */
export const getRevenueSummary = async (monthStr) => {
  const { start: monthStart, end: monthEnd, monthKey } = getMonthBoundaries(monthStr);

  const [monthlyPaymentsAgg, allTimePaymentsAgg, monthlyManualIncomeAgg] = await Promise.all([
    Payment.aggregate([
      { $match: { paymentDate: { $gte: monthStart, $lte: monthEnd } } },
      { $group: { _id: null, total: { $sum: '$amount' }, count: { $sum: 1 } } },
    ]),
    Payment.aggregate([
      { $group: { _id: null, total: { $sum: '$amount' }, count: { $sum: 1 } } },
    ]),
    AccountEntry.aggregate([
      { $match: { entryType: 'Income', month: monthKey } },
      { $group: { _id: null, total: { $sum: '$amount' }, count: { $sum: 1 } } },
    ]),
  ]);

  const monthlyFeeCollection = Number(monthlyPaymentsAgg[0]?.total || 0);
  const monthlyFeeCount = Number(monthlyPaymentsAgg[0]?.count || 0);
  const totalCollectedFees = Number(allTimePaymentsAgg[0]?.total || 0);
  const totalCollectedCount = Number(allTimePaymentsAgg[0]?.count || 0);
  const monthlyManualIncome = Number(monthlyManualIncomeAgg[0]?.total || 0);
  const totalMonthlyRevenue = monthlyFeeCollection + monthlyManualIncome;

  return {
    monthKey,
    monthlyFeeCollection,
    monthlyFeeCount,
    monthlyManualIncome,
    totalMonthlyRevenue,
    totalCollectedFees,
    totalCollectedCount,
  };
};
