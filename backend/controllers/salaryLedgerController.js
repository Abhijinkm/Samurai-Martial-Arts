import StaffSalary from '../models/StaffSalary.js';
import AccountEntry from '../models/AccountEntry.js';
import { getMonthBoundaries, normalizeDateKey } from '../utils/helpers.js';

/**
 * GET /api/reports/staff-salary?month=YYYY-MM
 */
export const getStaffSalarySheet = async (req, res, next) => {
  try {
    const { month } = req.query;
    const { monthKey } = getMonthBoundaries(month);

    const records = await StaffSalary.find({ month: monthKey })
      .sort({ createdAt: 1 })
      .lean();

    const totalMonthlySalary = records.reduce((s, r) => s + Number(r.monthlySalary || 0), 0);
    const totalAdvances = records.reduce((s, r) => s + Number(r.advances || 0), 0);
    const totalPaid = records.reduce((s, r) => s + Number(r.paidAmount || 0), 0);
    const totalPendingSalary = records.reduce((s, r) => s + Number(r.pendingSalary || 0), 0);

    res.json({
      success: true,
      month: monthKey,
      summary: {
        staffCount: records.length,
        paidStaffCount: records.filter((r) => r.status === 'Paid').length,
        pendingStaffCount: records.filter((r) => r.status !== 'Paid').length,
        totalMonthlySalary,
        totalAdvances,
        totalPaid,
        totalPendingSalary,
      },
      records,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/reports/staff-salary
 */
export const createStaffSalaryRow = async (req, res, next) => {
  try {
    const {
      month,
      staffName,
      role,
      monthlySalary,
      advances,
      paidAmount,
      paymentMethod,
      paymentDate,
      notes,
    } = req.body;
    const { monthKey } = getMonthBoundaries(month);

    const row = await StaffSalary.create({
      month: monthKey,
      staffName,
      role: role || 'Coach / Instructor',
      monthlySalary: Number(monthlySalary || 0),
      advances: Number(advances || 0),
      paidAmount: Number(paidAmount || 0),
      paymentMethod: paymentMethod || 'Cash',
      paymentDate: paymentDate || '',
      notes: notes || '',
    });

    res.status(201).json({
      success: true,
      message: `Added ${row.staffName} to ${monthKey} salary sheet.`,
      record: row,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * PUT /api/reports/staff-salary/:id
 */
export const updateStaffSalaryRow = async (req, res, next) => {
  try {
    const row = await StaffSalary.findById(req.params.id);
    if (!row) {
      return res.status(404).json({ success: false, message: 'Salary row not found.' });
    }

    const fields = [
      'staffName',
      'role',
      'monthlySalary',
      'advances',
      'paidAmount',
      'paymentMethod',
      'paymentDate',
      'notes',
    ];
    fields.forEach((f) => {
      if (req.body[f] !== undefined) {
        if (f === 'monthlySalary' || f === 'advances' || f === 'paidAmount') {
          row[f] = Number(req.body[f] || 0);
        } else {
          row[f] = req.body[f];
        }
      }
    });

    await row.save();

    res.json({
      success: true,
      message: `Updated salary row for ${row.staffName}.`,
      record: row,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * DELETE /api/reports/staff-salary/:id
 */
export const deleteStaffSalaryRow = async (req, res, next) => {
  try {
    const row = await StaffSalary.findByIdAndDelete(req.params.id);
    if (!row) {
      return res.status(404).json({ success: false, message: 'Salary row not found.' });
    }
    res.json({ success: true, message: `Deleted ${row.staffName} from salary sheet.` });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/reports/staff-salary/copy-previous
 * Copies staff names and base monthly salaries from the previous month into target month.
 */
export const copyPreviousMonthSalaries = async (req, res, next) => {
  try {
    const { month } = req.body;
    const { year, month: mNum, monthKey } = getMonthBoundaries(month);

    const existingCount = await StaffSalary.countDocuments({ month: monthKey });
    if (existingCount > 0) {
      return res.status(400).json({
        success: false,
        message: `Month ${monthKey} already has ${existingCount} staff row(s).`,
      });
    }

    const prevDate = new Date(Date.UTC(year, mNum - 2, 1));
    const prevKey = `${prevDate.getUTCFullYear()}-${String(prevDate.getUTCMonth() + 1).padStart(
      2,
      '0'
    )}`;

    const prevRows = await StaffSalary.find({ month: prevKey }).lean();
    if (prevRows.length === 0) {
      return res.status(404).json({
        success: false,
        message: `No salary records found for previous month (${prevKey}).`,
      });
    }

    const created = await StaffSalary.create(
      prevRows.map((r) => ({
        month: monthKey,
        staffName: r.staffName,
        role: r.role,
        monthlySalary: r.monthlySalary,
        advances: 0,
        paidAmount: 0,
        paymentMethod: r.paymentMethod || 'Cash',
        notes: '',
      }))
    );

    res.status(201).json({
      success: true,
      message: `Copied ${created.length} staff row(s) from ${prevKey} to ${monthKey}.`,
      count: created.length,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/reports/ledger?entryType=Expense|Petty Cash&month=YYYY-MM
 */
export const getAccountLedger = async (req, res, next) => {
  try {
    const { entryType, month } = req.query;
    const filter = {};
    if (entryType) filter.entryType = entryType;
    if (month && /^\d{4}-\d{2}$/.test(month)) filter.month = month;

    const records = await AccountEntry.find(filter)
      .sort({ dateKey: 1, createdAt: 1 })
      .lean();

    // Compute running balance for Petty Cash (or overall cash flow)
    let runningBalance = 0;
    const enriched = records.map((r) => {
      if (r.entryType === 'Petty Cash') {
        runningBalance += Number(r.cashIn || 0) - Number(r.amount || 0);
      }
      return {
        ...r,
        runningBalance: r.entryType === 'Petty Cash' ? runningBalance : null,
      };
    });

    const totalCashIn = records.reduce((s, r) => s + Number(r.cashIn || 0), 0);
    const totalOut = records.reduce((s, r) => s + Number(r.amount || 0), 0);
    const cleaningTotal = records
      .filter((r) => r.category.toLowerCase().includes('cleaning'))
      .reduce((s, r) => s + Number(r.amount || 0), 0);
    const maintenanceTotal = records
      .filter((r) => r.category.toLowerCase().includes('maintenance'))
      .reduce((s, r) => s + Number(r.amount || 0), 0);

    res.json({
      success: true,
      summary: {
        entryCount: records.length,
        totalCashIn,
        totalOut,
        netBalance: totalCashIn - totalOut,
        cleaningTotal,
        maintenanceTotal,
      },
      records: enriched,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * POST /api/reports/ledger
 */
export const createAccountEntry = async (req, res, next) => {
  try {
    const { entryType, dateKey, voucherNo, category, partyName, description, cashIn, amount, paymentSource } =
      req.body;
    const normalized = normalizeDateKey(dateKey);

    const entry = await AccountEntry.create({
      entryType: entryType || 'Expense',
      dateKey: normalized.dateKey,
      month: normalized.dateKey.slice(0, 7),
      voucherNo: voucherNo || '',
      category,
      partyName: partyName || '',
      description: description || '',
      cashIn: Number(cashIn || 0),
      amount: Number(amount || 0),
      paymentSource: paymentSource || (entryType === 'Petty Cash' ? 'Petty Cash' : 'Main Cash'),
    });

    res.status(201).json({
      success: true,
      message: `${entry.entryType} entry recorded.`,
      record: entry,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * PUT /api/reports/ledger/:id
 */
export const updateAccountEntry = async (req, res, next) => {
  try {
    const entry = await AccountEntry.findById(req.params.id);
    if (!entry) {
      return res.status(404).json({ success: false, message: 'Entry not found.' });
    }

    const fields = ['dateKey', 'voucherNo', 'category', 'partyName', 'description', 'cashIn', 'amount', 'paymentSource'];
    fields.forEach((f) => {
      if (req.body[f] !== undefined) {
        if (f === 'cashIn' || f === 'amount') {
          entry[f] = Number(req.body[f] || 0);
        } else if (f === 'dateKey') {
          const norm = normalizeDateKey(req.body.dateKey);
          entry.dateKey = norm.dateKey;
          entry.month = norm.dateKey.slice(0, 7);
        } else {
          entry[f] = req.body[f];
        }
      }
    });

    await entry.save();
    res.json({ success: true, message: 'Entry updated.', record: entry });
  } catch (error) {
    next(error);
  }
};

/**
 * DELETE /api/reports/ledger/:id
 */
export const deleteAccountEntry = async (req, res, next) => {
  try {
    const entry = await AccountEntry.findByIdAndDelete(req.params.id);
    if (!entry) {
      return res.status(404).json({ success: false, message: 'Entry not found.' });
    }
    res.json({ success: true, message: 'Entry deleted.' });
  } catch (error) {
    next(error);
  }
};
