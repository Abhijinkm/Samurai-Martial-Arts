import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { FileDown, FileSpreadsheet, FileBarChart2 } from 'lucide-react';
import toast from 'react-hot-toast';
import api from '../api/client';
import {
  SUBSCRIPTION_PACKAGES,
  formatAED,
  formatDate,
  getCurrentMonthKey,
  getTodayDateKey,
} from '../utils/formatters';
import { exportReportToExcel, exportReportToPDF } from '../utils/exportReports';
import StaffSalarySheet from '../components/StaffSalarySheet';
import ExpensePettyCashSheet from '../components/ExpensePettyCashSheet';

const REPORT_TABS = [
  { id: 'daily-attendance', label: 'Daily Attendance' },
  { id: 'monthly-attendance', label: 'Monthly Attendance' },
  { id: 'monthly-fees', label: 'Monthly Fee Collection' },
  { id: 'pending-fees', label: 'Pending Payments' },
  { id: 'staff-salary', label: 'Staff Salary Sheet' },
  { id: 'ledger', label: 'Expenses & Petty Cash' },
];

export default function ReportsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [activeTab, setActiveTab] = useState(searchParams.get('tab') || 'daily-attendance');

  const [date, setDate] = useState(getTodayDateKey());
  const [month, setMonth] = useState(getCurrentMonthKey());
  const [feeType, setFeeType] = useState('');
  const [ledgerType, setLedgerType] = useState('Expense');

  const [reportData, setReportData] = useState({ summary: {}, records: [] });
  const [loading, setLoading] = useState(true);

  const switchTab = (tabId) => {
    setActiveTab(tabId);
    setSearchParams(tabId === 'daily-attendance' ? {} : { tab: tabId });
  };

  useEffect(() => {
    const paramTab = searchParams.get('tab') || 'daily-attendance';
    if (paramTab !== activeTab) {
      setActiveTab(paramTab);
    }
  }, [searchParams]);

  const fetchReport = useCallback(async () => {
    setLoading(true);
    try {
      let res;
      if (activeTab === 'daily-attendance') {
        res = await api.get('/reports/attendance/daily', { params: { date } });
      } else if (activeTab === 'monthly-attendance') {
        res = await api.get('/reports/attendance/monthly', { params: { month } });
      } else if (activeTab === 'monthly-fees') {
        res = await api.get('/reports/fees/monthly', {
          params: { month, feePaymentType: feeType || undefined },
        });
      } else if (activeTab === 'pending-fees') {
        res = await api.get('/reports/fees/pending');
      } else if (activeTab === 'staff-salary') {
        res = await api.get('/reports/staff-salary', { params: { month } });
      } else {
        res = await api.get('/reports/ledger', {
          params: { entryType: ledgerType, month },
        });
      }
      setReportData(res.data);
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to generate report.');
    } finally {
      setLoading(false);
    }
  }, [activeTab, date, month, feeType, ledgerType]);

  useEffect(() => {
    fetchReport();
  }, [fetchReport]);

  const records = reportData.records || [];
  const summary = reportData.summary || {};

  const handleExportPDF = () => {
    if (records.length === 0) {
      toast.error('No records available to export.');
      return;
    }

    if (activeTab === 'daily-attendance') {
      exportReportToPDF({
        title: 'Daily Attendance Report',
        subtitle: `Date: ${date} | Present: ${summary.presentCount || 0} | Absent: ${summary.absentCount || 0}`,
        columns: ['Date', 'Student ID', 'Student Name', 'Style', 'Status'],
        rows: records.map((r) => [
          r.dateKey,
          r.studentId,
          r.studentName,
          r.martialArtsStyle,
          r.status,
        ]),
        filename: `daily-attendance-${date}`,
      });
    } else if (activeTab === 'monthly-attendance') {
      exportReportToPDF({
        title: 'Monthly Attendance Report',
        subtitle: `Month: ${month} | Overall Rate: ${summary.overallRate || 0}%`,
        columns: ['Student ID', 'Student Name', 'Style', 'Present', 'Absent', 'Rate %'],
        rows: records.map((r) => [
          r.studentId,
          r.studentName,
          r.martialArtsStyle,
          r.presentDays,
          r.absentDays,
          `${r.attendanceRate}%`,
        ]),
        filename: `monthly-attendance-${month}`,
      });
    } else if (activeTab === 'monthly-fees') {
      exportReportToPDF({
        title: 'Monthly Fee Collection Report',
        subtitle: `Month: ${month} | Total Collected: ${formatAED(summary.totalCollected)}`,
        columns: ['Receipt #', 'Date', 'Student ID', 'Student Name', 'Package', 'Method', 'Amount'],
        rows: records.map((r) => [
          r.receiptNumber,
          formatDate(r.paymentDate),
          r.studentId,
          r.studentName,
          r.feePaymentType,
          r.paymentMethod,
          formatAED(r.amount),
        ]),
        filename: `monthly-fee-collection-${month}`,
      });
    } else if (activeTab === 'pending-fees') {
      exportReportToPDF({
        title: 'Pending Payments Report',
        subtitle: `Pending Students: ${summary.totalPendingStudents || 0} | Total Due: ${formatAED(
          summary.totalPendingAmount
        )}`,
        columns: ['Student ID', 'Student Name', 'Phone', 'Package', 'Due Status', 'Pending AED'],
        rows: records.map((r) => [
          r.studentId,
          r.studentName,
          r.phoneNumber,
          r.feePaymentType,
          r.dueStatus,
          formatAED(r.pendingAmount),
        ]),
        filename: `pending-payments-${getTodayDateKey()}`,
      });
    } else if (activeTab === 'staff-salary') {
      exportReportToPDF({
        title: 'Staff Salary Sheet',
        subtitle: `Month: ${month} | Staff Count: ${summary.staffCount || 0} | Monthly: ${formatAED(
          summary.totalMonthlySalary
        )} | Advances: ${formatAED(summary.totalAdvances)} | Pending: ${formatAED(
          summary.totalPendingSalary
        )}`,
        columns: ['#', 'Staff Name', 'Monthly Salary', 'Advances', 'Paid', 'Pending', 'Status'],
        rows: records.map((r, i) => [
          i + 1,
          r.staffName,
          formatAED(r.monthlySalary),
          formatAED(r.advances),
          formatAED(r.paidAmount),
          formatAED(r.pendingSalary),
          r.status,
        ]),
        filename: `staff-salary-sheet-${month}`,
      });
    } else {
      const isPetty = ledgerType === 'Petty Cash';
      exportReportToPDF({
        title: isPetty ? 'Petty Cash Account Ledger' : 'Academy Expenses Ledger',
        subtitle: `Month: ${month} | Entries: ${summary.entryCount || 0} | Total Out: ${formatAED(
          summary.totalOut
        )}`,
        columns: isPetty
          ? ['#', 'Date', 'Voucher', 'Category', 'Party', 'Cash In', 'Cash Out', 'Balance']
          : ['#', 'Date', 'Voucher', 'Category', 'Vendor', 'Description', 'Amount'],
        rows: records.map((r, i) =>
          isPetty
            ? [
                i + 1,
                r.dateKey,
                r.voucherNo || '-',
                r.category,
                r.partyName || '-',
                formatAED(r.cashIn || 0),
                formatAED(r.amount || 0),
                formatAED(r.runningBalance || 0),
              ]
            : [
                i + 1,
                r.dateKey,
                r.voucherNo || '-',
                r.category,
                r.partyName || '-',
                r.description || '-',
                formatAED(r.amount || 0),
              ]
        ),
        filename: `${isPetty ? 'petty-cash' : 'expenses'}-${month}`,
      });
    }
    toast.success('PDF report downloaded.');
  };

  const handleExportExcel = () => {
    if (records.length === 0) {
      toast.error('No records available to export.');
      return;
    }

    if (activeTab === 'daily-attendance') {
      exportReportToExcel({
        sheetName: 'Daily Attendance',
        data: records.map((r) => ({
          Date: r.dateKey,
          StudentID: r.studentId,
          StudentName: r.studentName,
          Style: r.martialArtsStyle,
          Status: r.status,
        })),
        filename: `daily-attendance-${date}`,
      });
    } else if (activeTab === 'monthly-attendance') {
      exportReportToExcel({
        sheetName: 'Monthly Attendance',
        data: records.map((r) => ({
          StudentID: r.studentId,
          StudentName: r.studentName,
          Style: r.martialArtsStyle,
          PresentDays: r.presentDays,
          AbsentDays: r.absentDays,
          AttendanceRate: `${r.attendanceRate}%`,
        })),
        filename: `monthly-attendance-${month}`,
      });
    } else if (activeTab === 'monthly-fees') {
      exportReportToExcel({
        sheetName: 'Fee Collection',
        data: records.map((r) => ({
          ReceiptNumber: r.receiptNumber,
          PaymentDate: formatDate(r.paymentDate),
          StudentID: r.studentId,
          StudentName: r.studentName,
          Package: r.feePaymentType,
          Method: r.paymentMethod,
          ClassesCount: r.attendedClassesCount,
          AmountAED: r.amount,
        })),
        filename: `monthly-fee-collection-${month}`,
      });
    } else if (activeTab === 'pending-fees') {
      exportReportToExcel({
        sheetName: 'Pending Payments',
        data: records.map((r) => ({
          StudentID: r.studentId,
          StudentName: r.studentName,
          Phone: r.phoneNumber,
          ParentContact: r.parentContactNumber,
          Package: r.feePaymentType,
          DueStatus: r.dueStatus,
          PendingAED: r.pendingAmount,
        })),
        filename: `pending-payments-${getTodayDateKey()}`,
      });
    } else if (activeTab === 'staff-salary') {
      exportReportToExcel({
        sheetName: 'Staff Salary Sheet',
        data: records.map((r, i) => ({
          Row: i + 1,
          StaffName: r.staffName,
          Month: r.month,
          MonthlySalaryAED: r.monthlySalary,
          AdvancesAED: r.advances,
          PaidSalaryAED: r.paidAmount,
          PendingSalaryAED: r.pendingSalary,
          PaymentMethod: r.paymentMethod,
          PaymentDate: r.paymentDate || '',
          Status: r.status,
        })),
        filename: `staff-salary-sheet-${month}`,
      });
    } else {
      const isPetty = ledgerType === 'Petty Cash';
      exportReportToExcel({
        sheetName: isPetty ? 'Petty Cash Account' : 'Expenses',
        data: records.map((r, i) =>
          isPetty
            ? {
                Row: i + 1,
                Date: r.dateKey,
                VoucherNo: r.voucherNo,
                Category: r.category,
                PaidToOrSource: r.partyName,
                Description: r.description,
                CashInAED: r.cashIn || 0,
                CashOutAED: r.amount || 0,
                RunningBalanceAED: r.runningBalance || 0,
              }
            : {
                Row: i + 1,
                Date: r.dateKey,
                VoucherNo: r.voucherNo,
                Category: r.category,
                Vendor: r.partyName,
                Description: r.description,
                Source: r.paymentSource,
                AmountAED: r.amount || 0,
              }
        ),
        filename: `${isPetty ? 'petty-cash' : 'expenses'}-${month}`,
      });
    }
    toast.success('Excel spreadsheet downloaded.');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-wide text-gold-400">
            Reports & Export
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            Generate real-time attendance, fee, staff salary, and petty cash sheets in PDF or Excel.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button onClick={handleExportPDF} className="samurai-btn-primary py-2 text-xs">
            <FileDown className="h-4 w-4" />
            Export PDF
          </button>
          <button onClick={handleExportExcel} className="samurai-btn-secondary py-2 text-xs">
            <FileSpreadsheet className="h-4 w-4 text-emerald-400" />
            Export Excel
          </button>
        </div>
      </div>

      {/* Report Tabs */}
      <div className="flex flex-wrap gap-2">
        {REPORT_TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => switchTab(t.id)}
            className={`rounded-xl border px-4 py-2.5 text-xs font-semibold transition ${
              activeTab === t.id
                ? 'border-gold-500/40 bg-gold-500/15 text-gold-300 shadow-gold-sm'
                : 'border-zinc-800 bg-obsidian-900 text-zinc-400 hover:text-zinc-100'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Filters */}
      <div className="samurai-card p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {activeTab === 'daily-attendance' && (
            <div>
              <label className="samurai-label">Date</label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="samurai-input"
              />
            </div>
          )}

          {(activeTab === 'monthly-attendance' ||
            activeTab === 'monthly-fees' ||
            activeTab === 'staff-salary' ||
            activeTab === 'ledger') && (
            <div>
              <label className="samurai-label">Month</label>
              <input
                type="month"
                value={month}
                onChange={(e) => setMonth(e.target.value)}
                className="samurai-input"
              />
            </div>
          )}

          {activeTab === 'monthly-fees' && (
            <div>
              <label className="samurai-label">Fee Package</label>
              <select
                value={feeType}
                onChange={(e) => setFeeType(e.target.value)}
                className="samurai-input"
              >
                <option value="">All Packages</option>
                {SUBSCRIPTION_PACKAGES.map((pkg) => (
                  <option key={pkg.name} value={pkg.name}>
                    {pkg.name}
                  </option>
                ))}
                <option value="Attendance Count Package">Attendance Count Package</option>
              </select>
            </div>
          )}

          {/* Summary Box */}
          <div className="flex items-center gap-3 rounded-xl border border-gold-500/25 bg-gold-500/5 px-4 py-3">
            <FileBarChart2 className="h-5 w-5 text-gold-400" />
            <div className="text-xs">
              {activeTab === 'daily-attendance' && (
                <>
                  <p className="text-zinc-400">Marked: {summary.totalMarked || 0}</p>
                  <p className="font-semibold text-zinc-100">
                    Present {summary.presentCount || 0} / Absent {summary.absentCount || 0} (
                    {summary.attendanceRate || 0}%)
                  </p>
                </>
              )}
              {activeTab === 'monthly-attendance' && (
                <>
                  <p className="text-zinc-400">Students: {summary.totalStudents || 0}</p>
                  <p className="font-semibold text-zinc-100">
                    Overall Rate: {summary.overallRate || 0}%
                  </p>
                </>
              )}
              {activeTab === 'monthly-fees' && (
                <>
                  <p className="text-zinc-400">Transactions: {summary.totalTransactions || 0}</p>
                  <p className="font-mono font-bold text-gold-300">
                    Total: {formatAED(summary.totalCollected || 0)}
                  </p>
                </>
              )}
              {activeTab === 'pending-fees' && (
                <>
                  <p className="text-zinc-400">
                    Pending Students: {summary.totalPendingStudents || 0}
                  </p>
                  <p className="font-mono font-bold text-amber-300">
                    Due: {formatAED(summary.totalPendingAmount || 0)}
                  </p>
                </>
              )}
              {activeTab === 'staff-salary' && (
                <>
                  <p className="text-zinc-400">
                    Staff Count: {summary.staffCount || 0} | Monthly: {formatAED(summary.totalMonthlySalary || 0)}
                  </p>
                  <p className="font-mono font-bold text-amber-300">
                    Pending: {formatAED(summary.totalPendingSalary || 0)}
                  </p>
                </>
              )}
              {activeTab === 'ledger' && (
                <>
                  <p className="text-zinc-400">
                    Entries: {summary.entryCount || 0} ({ledgerType})
                  </p>
                  <p className="font-mono font-bold text-gold-300">
                    {ledgerType === 'Petty Cash'
                      ? `Balance: ${formatAED(summary.netBalance || 0)}`
                      : `Total: ${formatAED(summary.totalOut || 0)}`}
                  </p>
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Specialized Excel-Sheet Model Views */}
      {activeTab === 'staff-salary' ? (
        <StaffSalarySheet
          month={month}
          records={records}
          summary={summary}
          loading={loading}
          onReload={fetchReport}
        />
      ) : activeTab === 'ledger' ? (
        <ExpensePettyCashSheet
          entryType={ledgerType}
          onChangeEntryType={setLedgerType}
          month={month}
          records={records}
          summary={summary}
          loading={loading}
          onReload={fetchReport}
        />
      ) : (
        /* Standard Report Table */
        <div className="samurai-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-zinc-800 bg-obsidian-950/60 text-xs uppercase tracking-wider text-zinc-400">
                {activeTab === 'daily-attendance' && (
                  <tr>
                    <th className="px-5 py-3.5">Date</th>
                    <th className="px-4 py-3.5">Student ID</th>
                    <th className="px-4 py-3.5">Name</th>
                    <th className="px-4 py-3.5">Style</th>
                    <th className="px-5 py-3.5 text-right">Status</th>
                  </tr>
                )}
                {activeTab === 'monthly-attendance' && (
                  <tr>
                    <th className="px-5 py-3.5">Student ID</th>
                    <th className="px-4 py-3.5">Name</th>
                    <th className="px-4 py-3.5">Style</th>
                    <th className="px-4 py-3.5 text-center">Present</th>
                    <th className="px-4 py-3.5 text-center">Absent</th>
                    <th className="px-5 py-3.5 text-right">Rate</th>
                  </tr>
                )}
                {activeTab === 'monthly-fees' && (
                  <tr>
                    <th className="px-5 py-3.5">Receipt #</th>
                    <th className="px-4 py-3.5">Date</th>
                    <th className="px-4 py-3.5">Student</th>
                    <th className="px-4 py-3.5">Package</th>
                    <th className="px-4 py-3.5">Method</th>
                    <th className="px-5 py-3.5 text-right">Amount</th>
                  </tr>
                )}
                {activeTab === 'pending-fees' && (
                  <tr>
                    <th className="px-5 py-3.5">Student ID</th>
                    <th className="px-4 py-3.5">Name</th>
                    <th className="px-4 py-3.5">Phone</th>
                    <th className="px-4 py-3.5">Package</th>
                    <th className="px-4 py-3.5">Due Status</th>
                    <th className="px-5 py-3.5 text-right">Pending AED</th>
                  </tr>
                )}
              </thead>
              <tbody className="divide-y divide-zinc-800/70">
                {loading ? (
                  <tr>
                    <td colSpan="6" className="px-5 py-10 text-center text-xs text-zinc-500">
                      Generating report...
                    </td>
                  </tr>
                ) : records.length === 0 ? (
                  <tr>
                    <td colSpan="6" className="px-5 py-12 text-center text-sm text-zinc-500">
                      No records found for this report criteria.
                    </td>
                  </tr>
                ) : (
                  records.map((r, i) => (
                    <tr key={r._id || i} className="hover:bg-obsidian-800/40">
                      {activeTab === 'daily-attendance' && (
                        <>
                          <td className="px-5 py-3 font-mono text-xs text-zinc-300">{r.dateKey}</td>
                          <td className="px-4 py-3 font-mono text-xs text-gold-400">{r.studentId}</td>
                          <td className="px-4 py-3 font-medium text-zinc-100">{r.studentName}</td>
                          <td className="px-4 py-3 text-xs text-zinc-300">{r.martialArtsStyle}</td>
                          <td className="px-5 py-3 text-right">
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                                r.status === 'Present'
                                  ? 'bg-emerald-500/15 text-emerald-400'
                                  : 'bg-rose-500/15 text-rose-400'
                              }`}
                            >
                              {r.status}
                            </span>
                          </td>
                        </>
                      )}
                      {activeTab === 'monthly-attendance' && (
                        <>
                          <td className="px-5 py-3 font-mono text-xs text-gold-400">{r.studentId}</td>
                          <td className="px-4 py-3 font-medium text-zinc-100">{r.studentName}</td>
                          <td className="px-4 py-3 text-xs text-zinc-400">{r.martialArtsStyle}</td>
                          <td className="px-4 py-3 text-center font-mono text-emerald-400">
                            {r.presentDays}
                          </td>
                          <td className="px-4 py-3 text-center font-mono text-rose-400">
                            {r.absentDays}
                          </td>
                          <td className="px-5 py-3 text-right font-mono font-bold text-sky-400">
                            {r.attendanceRate}%
                          </td>
                        </>
                      )}
                      {activeTab === 'monthly-fees' && (
                        <>
                          <td className="px-5 py-3 font-mono text-xs font-bold text-gold-300">
                            {r.receiptNumber}
                          </td>
                          <td className="px-4 py-3 text-xs text-zinc-300">
                            {formatDate(r.paymentDate)}
                          </td>
                          <td className="px-4 py-3">
                            <span className="font-medium text-zinc-100">{r.studentName}</span>{' '}
                            <span className="font-mono text-xs text-zinc-500">({r.studentId})</span>
                          </td>
                          <td className="px-4 py-3 text-xs text-zinc-300">{r.feePaymentType}</td>
                          <td className="px-4 py-3 text-xs text-zinc-400">{r.paymentMethod}</td>
                          <td className="px-5 py-3 text-right font-mono font-bold text-emerald-400">
                            {formatAED(r.amount)}
                          </td>
                        </>
                      )}
                      {activeTab === 'pending-fees' && (
                        <>
                          <td className="px-5 py-3 font-mono text-xs text-gold-400">{r.studentId}</td>
                          <td className="px-4 py-3 font-medium text-zinc-100">{r.studentName}</td>
                          <td className="px-4 py-3 text-xs text-zinc-300">{r.phoneNumber}</td>
                          <td className="px-4 py-3 text-xs text-zinc-300">{r.feePaymentType}</td>
                          <td className="px-4 py-3 text-xs">
                            <span className="rounded-full bg-amber-500/15 px-2.5 py-0.5 font-semibold text-amber-300">
                              {r.dueStatus}
                            </span>
                          </td>
                          <td className="px-5 py-3 text-right font-mono font-bold text-amber-300">
                            {formatAED(r.pendingAmount)}
                          </td>
                        </>
                      )}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
