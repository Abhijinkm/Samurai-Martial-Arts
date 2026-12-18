import StaffSalary from '../models/StaffSalary.js';
import AccountEntry from '../models/AccountEntry.js';
import Payment from '../models/Payment.js';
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
 * GET /api/reports/ledger?entryType=Expense|Petty Cash|Income|Cleaning & Maintenance&month=YYYY-MM
 */
export const getAccountLedger = async (req, res, next) => {
  try {
    const { entryType, month } = req.query;
    const { monthKey } = getMonthBoundaries(month);
    const filter = {};
    if (entryType) filter.entryType = entryType;
    if (month && /^\d{4}-\d{2}$/.test(month)) filter.month = month;

    const [records, openingDoc] = await Promise.all([
      AccountEntry.find(filter).sort({ dateKey: 1, createdAt: 1 }).lean(),
      entryType === 'Petty Cash'
        ? AccountEntry.findOne({ entryType: 'Petty Cash Opening', month: monthKey }).lean()
        : Promise.resolve(null),
    ]);

    const openingBalance = Number(openingDoc?.cashIn || 0);
    let runningBalance = openingBalance;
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
      .filter(
        (r) =>
          r.subType === 'Cleaning' ||
          (r.category || '').toLowerCase().includes('cleaning')
      )
      .reduce((s, r) => s + Number(r.amount || 0), 0);
    const maintenanceTotal = records
      .filter(
        (r) =>
          r.subType === 'Maintenance' ||
          (r.category || '').toLowerCase().includes('maintenance')
      )
      .reduce((s, r) => s + Number(r.amount || 0), 0);

    res.json({
      success: true,
      summary: {
        entryCount: records.length,
        openingBalance,
        totalCashIn,
        totalOut,
        netBalance:
          entryType === 'Petty Cash'
            ? openingBalance + totalCashIn - totalOut
            : totalCashIn - totalOut,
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
 * POST /api/reports/ledger/petty-opening
 */
export const upsertPettyCashOpening = async (req, res, next) => {
  try {
    const { month, openingBalance } = req.body;
    const { monthKey } = getMonthBoundaries(month);
    const val = Math.max(0, Number(openingBalance || 0));

    const doc = await AccountEntry.findOneAndUpdate(
      { entryType: 'Petty Cash Opening', month: monthKey },
      {
        $set: {
          entryType: 'Petty Cash Opening',
          dateKey: `${monthKey}-01`,
          month: monthKey,
          category: 'Opening Balance',
          cashIn: val,
          amount: 0,
        },
      },
      { new: true, upsert: true }
    );

    res.json({
      success: true,
      message: `Opening Petty Cash balance for ${monthKey} set to AED ${val.toFixed(2)}.`,
      openingBalance: doc.cashIn,
    });
  } catch (error) {
    next(error);
  }
};

/**
 * GET /api/reports/workbook?month=YYYY-MM
 * Returns all 6 accounting sheets matching the Samurai Excel Workbook format.
 */
export const getAccountsWorkbookData = async (req, res, next) => {
  try {
    const { month } = req.query;
    const { monthKey, start, end } = getMonthBoundaries(month);

    const [payments, manualEntries, staffSalaries, pettyOpeningDoc] = await Promise.all([
      Payment.find({ paymentDate: { $gte: start, $lte: end }, status: { $ne: 'Unpaid' } })
        .populate('student', 'martialArtsStyle')
        .sort({ paymentDate: 1 })
        .lean(),
      AccountEntry.find({ month: monthKey }).sort({ dateKey: 1, createdAt: 1 }).lean(),
      StaffSalary.find({ month: monthKey }).sort({ createdAt: 1 }).lean(),
      AccountEntry.findOne({ entryType: 'Petty Cash Opening', month: monthKey }).lean(),
    ]);

    // 1. Daily Income (Student fee receipts + manual extra income rows)
    const feeIncomeRows = payments.map((p) => ({
      _id: p._id,
      source: 'fee-payment',
      dateKey: new Date(p.paymentDate).toISOString().slice(0, 10),
      voucherNo: p.receiptNumber,
      partyName: p.studentName,
      category: `${p.feePaymentType}${p.student?.martialArtsStyle ? ` - ${p.student.martialArtsStyle}` : ''}`,
      paymentSource: p.paymentMethod || 'Cash',
      description:
        p.feePaymentType === 'Attendance Count Package'
          ? `${p.attendedClassesCount || 0} class(es)`
          : p.notes || `${p.feePaymentType} Fee`,
      amount: Number(p.amount || 0),
    }));

    const manualIncomeRows = manualEntries
      .filter((e) => e.entryType === 'Income')
      .map((e) => ({ ...e, source: 'manual' }));

    const dailyIncome = [...feeIncomeRows, ...manualIncomeRows].sort((a, b) =>
      a.dateKey.localeCompare(b.dateKey)
    );

    // 2. Daily Expenses
    const dailyExpenses = manualEntries.filter((e) => e.entryType === 'Expense');

    // 3. Cleaning & Maintenance
    const cleaningMaintenance = manualEntries.filter(
      (e) => e.entryType === 'Cleaning & Maintenance'
    );

    // 4. Petty Cash Account (Separate)
    const openingBalance = Number(pettyOpeningDoc?.cashIn || 0);
    let pcRunning = openingBalance;
    const pettyCash = manualEntries
      .filter((e) => e.entryType === 'Petty Cash')
      .map((r) => {
        pcRunning += Number(r.cashIn || 0) - Number(r.amount || 0);
        return { ...r, runningBalance: pcRunning };
      });

    // Summary Totals
    const totalDailyIncome = dailyIncome.reduce((s, r) => s + Number(r.amount || 0), 0);
    const totalCoachSalaries = staffSalaries.reduce(
      (s, r) => s + Number(r.monthlySalary || 0),
      0
    );
    const coachSalariesPaid = staffSalaries.reduce((s, r) => s + Number(r.paidAmount || 0) + Number(r.advances || 0), 0);
    const coachSalariesPending = staffSalaries.reduce((s, r) => s + Number(r.pendingSalary || 0), 0);

    const generalDailyExpenses = dailyExpenses.reduce((s, r) => s + Number(r.amount || 0), 0);
    const cmCleaningTotal = cleaningMaintenance
      .filter((r) => (r.subType || r.category || '').toLowerCase().includes('cleaning'))
      .reduce((s, r) => s + Number(r.amount || 0), 0);
    const cmMaintenanceTotal = cleaningMaintenance
      .filter((r) => (r.subType || r.category || '').toLowerCase().includes('maintenance'))
      .reduce((s, r) => s + Number(r.amount || 0), 0);

    const dailyExpCleaning = dailyExpenses
      .filter((r) => (r.category || '').toLowerCase() === 'cleaning')
      .reduce((s, r) => s + Number(r.amount || 0), 0);
    const dailyExpMaintenance = dailyExpenses
      .filter((r) => (r.category || '').toLowerCase() === 'maintenance')
      .reduce((s, r) => s + Number(r.amount || 0), 0);

    const totalCleaning = cmCleaningTotal + dailyExpCleaning;
    const totalMaintenance = cmMaintenanceTotal + dailyExpMaintenance;
    const totalCM = cleaningMaintenance.reduce((s, r) => s + Number(r.amount || 0), 0);
    const totalOperatingOutflows = totalCoachSalaries + generalDailyExpenses + totalCM;
    const netProfit = totalDailyIncome - totalOperatingOutflows;

    const pettyCashIn = pettyCash.reduce((s, r) => s + Number(r.cashIn || 0), 0);
    const pettyCashOut = pettyCash.reduce((s, r) => s + Number(r.amount || 0), 0);
    const pettyClosingBalance = openingBalance + pettyCashIn - pettyCashOut;

    const incomeByMethod = ['Cash', 'Card', 'Bank Transfer', 'Online Transfer'].map((method) => ({
      method,
      total: dailyIncome
        .filter((r) => r.paymentSource === method)
        .reduce((s, r) => s + Number(r.amount || 0), 0),
    }));

    const expenseByCategory = [
      'Rent & Facility',
      'Utilities (ADDC / Internet)',
      'Equipment & Gear',
      'Marketing',
      'Other',
    ].map((category) => ({
      category,
      total: dailyExpenses
        .filter((r) => r.category === category)
        .reduce((s, r) => s + Number(r.amount || 0), 0),
    }));

    res.json({
      success: true,
      month: monthKey,
      summary: {
        totalDailyIncome,
        totalCoachSalaries,
        coachSalariesPaid,
        coachSalariesPending,
        generalDailyExpenses,
        totalCleaning,
        totalMaintenance,
        totalCM,
        totalOperatingOutflows,
        netProfit,
        pettyOpeningBalance: openingBalance,
        pettyCashIn,
        pettyCashOut,
        pettyClosingBalance,
        incomeByMethod,
        expenseByCategory,
      },
      staffSalaries,
      dailyIncome,
      dailyExpenses,
      cleaningMaintenance,
      pettyCash,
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
    const {
      entryType,
      dateKey,
      voucherNo,
      category,
      subType,
      partyName,
      description,
      status,
      nextDueDate,
      cashIn,
      amount,
      paymentSource,
    } = req.body;
    const normalized = normalizeDateKey(dateKey);

    const entry = await AccountEntry.create({
      entryType: entryType || 'Expense',
      dateKey: normalized.dateKey,
      month: normalized.dateKey.slice(0, 7),
      voucherNo: voucherNo || '',
      category: category || subType || 'General',
      subType: subType || '',
      partyName: partyName || '',
      description: description || '',
      status: status || 'Completed',
      nextDueDate: nextDueDate || '',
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

    const fields = [
      'dateKey',
      'voucherNo',
      'category',
      'subType',
      'partyName',
      'description',
      'status',
      'nextDueDate',
      'cashIn',
      'amount',
      'paymentSource',
    ];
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
